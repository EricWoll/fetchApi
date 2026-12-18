import { apiError, messageOf } from './internal.js';
import { buildInit, createExchange, httpError, type TransportOptions } from './transport.js';
import type { ApiError } from './types.js';

export type ApiStreamOptions = TransportOptions & {
    /** Max silence between chunks, in ms. Only counts while waiting on the server. Default 0 (off). */
    idleTimeout?: number;
    /** Awaited before the next chunk is read, so a slow consumer slows the download. */
    onData?: (chunk: Uint8Array) => void | Promise<void>;
    onComplete?: () => void;
    onError?: (error: ApiError) => void;
};

export interface ApiStreamResult {
    success: boolean;
    error: ApiError | null;
    status: number;
    statusText: string;
    headers: Headers;
    /** Null when callbacks were given. Read it to the end, or call `cancel()`. */
    stream: ReadableStream<Uint8Array> | null;
    /** Resolves when the stream ends; with an error if it failed or was aborted. */
    done: Promise<ApiError | null>;
    cancel(): void;
}

/**
 * Resolves as soon as response headers arrive. `timeout` covers connecting only;
 * `signal` and `cancel()` work for the whole life of the stream.
 */
export async function apiStream(options: ApiStreamOptions): Promise<ApiStreamResult> {
    const operation = options.operation ?? 'Stream request';
    const exchange = createExchange(options, operation);
    let status = 0;
    let statusText = '';
    let headers = new Headers();

    const failed = (error: ApiError): ApiStreamResult => {
        exchange.release();
        options.onError?.(error);
        return {
            success: false,
            error,
            status,
            statusText,
            headers,
            stream: null,
            done: Promise.resolve(error),
            cancel() {},
        };
    };

    let response: Response;
    try {
        const init = buildInit(options, exchange.signal);
        exchange.arm(options.timeout ?? 30_000);
        response = await (options.fetch ?? fetch)(exchange.url, init);
        ({ status, statusText, headers } = response);
        if (!response.ok) return failed(await httpError(response, operation, exchange.url));
        exchange.arm(0);
    } catch (error) {
        return failed(exchange.toError(error));
    }
    if (!response.body && (status === 204 || status === 205)) {
        exchange.release();
        options.onComplete?.();
        return {
            success: true,
            error: null,
            status,
            statusText,
            headers,
            stream: options.onData || options.onComplete ? null : new ReadableStream<Uint8Array>({ start: (c) => c.close() }),
            done: Promise.resolve(null),
            cancel() {},
        };
    }
    if (!response.body) {
        return failed(apiError('STREAM_ERROR', 'response has no body', operation, exchange.url, status));
    }

    const reader = response.body.getReader();
    let settle!: (error: ApiError | null) => void;
    const done = new Promise<ApiError | null>((resolve) => (settle = resolve));
    let settled = false;
    let controller!: ReadableStreamDefaultController<Uint8Array>;

    const finish = (error: ApiError | null) => {
        if (settled) return;
        settled = true;
        exchange.signal.removeEventListener('abort', onAbort);
        exchange.release();
        settle(error);
    };
    const fail = (error: unknown) => {
        if (settled) return;
        const failure = exchange.toError(error);
        finish(failure);
        controller.error(failure);
        void reader.cancel().catch(() => {});
    };
    // covers aborts that arrive while nothing is reading
    const onAbort = () => fail(new DOMException('Aborted', 'AbortError'));

    const body = new ReadableStream<Uint8Array>(
        {
            start(c) {
                controller = c;
            },
            async pull() {
                exchange.arm(options.idleTimeout ?? 0);
                try {
                    const chunk = await reader.read();
                    if (settled) return;
                    exchange.arm(0);
                    if (chunk.done) {
                        finish(null);
                        controller.close();
                    } else controller.enqueue(chunk.value);
                } catch (error) {
                    fail(error);
                }
            },
            cancel() {
                finish(null);
                return reader.cancel().catch(() => {});
            },
        },
        { highWaterMark: 0 } // read only on demand
    );
    exchange.signal.addEventListener('abort', onAbort, { once: true });
    if (exchange.signal.aborted) onAbort();

    const result: ApiStreamResult = {
        success: true,
        error: null,
        status,
        statusText,
        headers,
        stream: body,
        done,
        cancel: () => {
            finish(null);
            exchange.abort();
            void reader.cancel().catch(() => {});
            try {
                controller.close();
            } catch {
                // already closed or errored
            }
        },
    };

    const { onData, onComplete, onError } = options;
    if (onData || onComplete) {
        result.stream = null;
        void (async () => {
            try {
                for await (const chunk of iterateStream(body)) await onData?.(chunk);
                if (!(await done)) onComplete?.();
                else onError?.((await done)!);
            } catch (error) {
                const failure =
                    (await Promise.race([done, Promise.resolve(null)])) ??
                    apiError('STREAM_ERROR', messageOf(error), operation, exchange.url, status, error);
                finish(failure);
                onError?.(failure);
            }
        })();
    }
    return result;
}

/** `for await` over a stream. Breaking out of the loop cancels it. */
export async function* iterateStream<T>(stream: ReadableStream<T>): AsyncGenerator<T, void, undefined> {
    const reader = stream.getReader();
    let finished = false;
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            yield value;
        }
        finished = true;
    } finally {
        if (!finished) await reader.cancel().catch(() => {});
        reader.releaseLock();
    }
}
