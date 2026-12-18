import { apiError, messageOf, sleep } from './internal.js';
import { apiStream, iterateStream } from './stream.js';
import type { TransportOptions } from './transport.js';
import type { ApiError } from './types.js';

export interface SSEMessage {
    event: string;
    data: string;
    id: string;
}

export type SSEOptions = TransportOptions & {
    /** Same as `credentials: 'include'`. */
    withCredentials?: boolean;
    idleTimeout?: number;
    /** Consecutive failed reconnects allowed. Default 3 for GET, 0 otherwise. */
    reconnectAttempts?: number;
    /** Default 1000 ms. A server `retry:` field overrides it. */
    reconnectDelay?: number;
    /** Guards against a server that never ends an event. Default 1 MiB of characters. */
    maxEventSize?: number;
    onOpen?: () => void;
    onMessage?: (message: SSEMessage) => void;
    onError?: (error: ApiError) => void;
};

export type SSEListener = (message: SSEMessage) => void;

export interface SSEConnection {
    readonly isConnected: boolean;
    readonly lastEventId: string;
    /** `message` is the default event name. */
    addEventListener(type: string, listener: SSEListener): void;
    removeEventListener(type: string, listener: SSEListener): void;
    close(): void;
    /** Resolves when the connection is over for good. */
    done: Promise<ApiError | null>;
}

/** Feed it text; it calls `dispatch` for each complete event. */
export function createSSEParser(
    dispatch: (message: SSEMessage) => void,
    onRetry: (ms: number) => void = () => {},
    maxEventSize = 1024 * 1024
) {
    let buffer = '';
    let data: string[] = [];
    let size = 0;
    let event = '';
    let lastId = '';
    let first = true;

    function line(text: string) {
        if (!text) {
            if (data.length) dispatch({ event: event || 'message', data: data.join('\n'), id: lastId });
            data = [];
            size = 0;
            event = '';
            return;
        }
        const colon = text.indexOf(':');
        if (colon === 0) return; // comment
        const field = colon === -1 ? text : text.slice(0, colon);
        let value = colon === -1 ? '' : text.slice(colon + 1);
        if (value.startsWith(' ')) value = value.slice(1);
        if (field === 'data') {
            data.push(value);
            size += value.length + 1;
        } else if (field === 'event') event = value;
        else if (field === 'id' && !value.includes('\0')) lastId = value;
        else if (field === 'retry' && /^\d+$/.test(value)) onRetry(Number(value));
    }

    return {
        push(chunk: string) {
            if (first) {
                first = false;
                if (chunk.charCodeAt(0) === 0xfeff) chunk = chunk.slice(1);
            }
            // only the new text needs scanning (plus a trailing '\r' held back last time)
            const scanFrom = buffer.endsWith('\r') ? buffer.length - 1 : buffer.length;
            buffer += chunk;
            const newline = /\r\n|\r|\n/g;
            newline.lastIndex = scanFrom;
            let start = 0;
            let match: RegExpExecArray | null;
            while ((match = newline.exec(buffer))) {
                // a final '\r' may be the first half of '\r\n'
                if (match[0] === '\r' && newline.lastIndex === buffer.length) break;
                line(buffer.slice(start, match.index));
                start = newline.lastIndex;
            }
            if (start) buffer = buffer.slice(start);
            if (buffer.length + size > maxEventSize) {
                buffer = '';
                data = [];
                size = 0;
                throw new Error(`event exceeds ${maxEventSize} characters`);
            }
        },
    };
}

/**
 * Server-Sent Events over fetch, so it supports headers and POST and runs in Node.
 * Returns immediately; attach listeners right away.
 */
export function apiSSE(options: SSEOptions): SSEConnection {
    const operation = options.operation ?? 'Server-Sent Events';
    const method = options.method ?? 'GET';
    const attempts = options.reconnectAttempts ?? (method === 'GET' ? 3 : 0);
    const listeners = new Map<string, Set<SSEListener>>();
    const controller = new AbortController();
    const external = options.signal;
    let connected = false;
    let lastEventId = '';
    let delay = options.reconnectDelay ?? 1000;

    const close = () => {
        connected = false;
        external?.removeEventListener('abort', close);
        listeners.clear();
        controller.abort();
    };
    if (external?.aborted) controller.abort();
    else external?.addEventListener('abort', close, { once: true });

    const safely = (call: () => void) => {
        try {
            call();
        } catch (error) {
            console.error('SSE handler failed:', error);
        }
    };

    const dispatch = (message: SSEMessage) => {
        if (controller.signal.aborted) return;
        if (message.id) lastEventId = message.id;
        safely(() => options.onMessage?.(message));
        listeners.get(message.event)?.forEach((listener) => safely(() => listener(message)));
    };

    async function run(): Promise<ApiError | null> {
        let failures = 0;
        while (!controller.signal.aborted) {
            const headers = new Headers(options.requestHeaders);
            if (!headers.has('accept')) headers.set('accept', 'text/event-stream');
            if (lastEventId) headers.set('last-event-id', lastEventId);

            const response = await apiStream({
                url: options.url,
                urlQueryParams: options.urlQueryParams,
                method,
                body: options.body,
                contentType: options.contentType,
                requestHeaders: headers,
                operation,
                timeout: options.timeout,
                idleTimeout: options.idleTimeout,
                signal: controller.signal,
                credentials: options.withCredentials ? 'include' : options.credentials,
                mode: options.mode,
                cache: options.cache ?? 'no-store',
                fetch: options.fetch,
            });

            let error = response.error;
            let fatal = false;
            const openedAt = Date.now();
            let received = false;

            if (response.success && response.status === 204) {
                response.cancel();
                return null; // the server asked us to stop
            }
            if (response.stream) {
                connected = true;
                safely(() => options.onOpen?.());
                const parser = createSSEParser(
                    (message) => {
                        received = true;
                        dispatch(message);
                    },
                    (ms) => (delay = Math.max(ms, 100)),
                    options.maxEventSize
                );
                const decoder = new TextDecoder();
                try {
                    for await (const chunk of iterateStream(response.stream)) {
                        parser.push(decoder.decode(chunk, { stream: true }));
                    }
                    error = await response.done;
                } catch (cause) {
                    error = await Promise.race([response.done, Promise.resolve(null)]);
                    if (!error) {
                        fatal = true;
                        error = apiError('STREAM_ERROR', messageOf(cause), operation, options.url, response.status, cause);
                        response.cancel();
                    }
                }
                connected = false;
            } else if (error) {
                const s = error.status;
                fatal = error.code === 'INVALID_REQUEST' || (s >= 400 && s < 500 && s !== 408 && s !== 429);
            }

            if (controller.signal.aborted) break;
            if (error) safely(() => options.onError?.(error));
            // a connection that did useful work earns a fresh set of attempts
            if (received || (response.success && Date.now() - openedAt > 5000)) failures = 0;
            if (fatal || failures >= attempts) return error;
            failures++;
            await sleep(delay * 2 ** (failures - 1), controller.signal);
        }
        return null;
    }

    return {
        get isConnected() {
            return connected;
        },
        get lastEventId() {
            return lastEventId;
        },
        addEventListener(type, listener) {
            if (controller.signal.aborted) return;
            let set = listeners.get(type);
            if (!set) listeners.set(type, (set = new Set()));
            set.add(listener);
        },
        removeEventListener(type, listener) {
            const set = listeners.get(type);
            set?.delete(listener);
            if (set && !set.size) listeners.delete(type);
        },
        close,
        // start on a microtask so callers can attach listeners first
        done: Promise.resolve()
            .then(run)
            .finally(close),
    };
}
