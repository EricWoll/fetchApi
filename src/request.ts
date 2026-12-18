import { apiError, messageOf, redactUrl, sleep } from './internal.js';
import { buildInit, createExchange, httpError, readLimited, SizeLimitError } from './transport.js';
import type {
    ApiError,
    ApiResult,
    HttpMethod,
    RequestOptions,
    ResponseType,
    RetryConfig,
} from './types.js';

const DEFAULT_TIMEOUT = 30_000;
const MAX_RETRY_AFTER = 30_000;
const IDEMPOTENT = new Set<HttpMethod>(['GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE']);
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

function shouldRetry(error: ApiError, method: HttpMethod, retry: RetryConfig): boolean {
    if (error.code === 'ABORTED' || error.code === 'INVALID_REQUEST') return false;
    if (retry.retryCondition) return retry.retryCondition(error, method);
    if (!IDEMPOTENT.has(method)) return false;
    return (
        error.code === 'NETWORK_ERROR' ||
        error.code === 'TIMEOUT' ||
        (error.code === 'HTTP_ERROR' && RETRYABLE_STATUS.has(error.status))
    );
}

function retryDelay(attempt: number, retry: RetryConfig, headers: Headers): number {
    const after = headers.get('retry-after');
    if (after) {
        const seconds = Number(after);
        const ms = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(after) - Date.now();
        if (ms >= 0) return Math.min(ms, MAX_RETRY_AFTER);
    }
    return (retry.retryDelay ?? 300) * (retry.backoffMultiplier ?? 2) ** attempt;
}

async function parseBody(response: Response, type: ResponseType, max = 0): Promise<unknown> {
    if (type === 'none' || response.status === 204 || response.status === 205) {
        await response.body?.cancel();
        return null;
    }
    if (max > 0) {
        const bytes = await readLimited(response, max);
        if (type === 'blob') return new Blob([bytes as BlobPart], { type: response.headers.get('content-type') ?? '' });
        if (type === 'arrayBuffer') return bytes.buffer;
        const text = new TextDecoder().decode(bytes);
        if (type === 'text') return text;
        return text ? JSON.parse(text) : null;
    }
    if (type === 'blob') return response.blob();
    if (type === 'arrayBuffer') return response.arrayBuffer();
    const text = await response.text();
    if (type === 'text') return text;
    return text ? JSON.parse(text) : null;
}

async function attempt<T>(
    options: RequestOptions,
    method: HttpMethod,
    operation: string
): Promise<ApiResult<T>> {
    const exchange = createExchange(options, operation);
    const { url } = exchange;
    let status = 0;
    let statusText = '';
    let headers: Headers | undefined;

    const finish = (data: T | null, error: ApiError | null): ApiResult<T> => {
        const base = {
            status,
            statusText,
            headers: headers ?? new Headers(),
            metadata: { operation, method, url: redactUrl(url), duration: 0, retryCount: 0, fromCache: false },
        };
        return error
            ? { ...base, success: false, data, error }
            : { ...base, success: true, data, error: null };
    };

    try {
        let init: RequestInit;
        try {
            init = buildInit(options, exchange.signal);
        } catch (error) {
            return finish(null, apiError('INVALID_REQUEST', messageOf(error), operation, url, 0, error));
        }

        // The deadline covers the whole exchange, including the body.
        exchange.arm(options.timeout ?? DEFAULT_TIMEOUT);
        const response = await (options.fetch ?? fetch)(url, init);
        ({ status, statusText, headers } = response);

        if (!response.ok) {
            const error = await httpError(response, operation, url);
            // an abort while reading the error body must still be reported as such
            return finish(null, exchange.signal.aborted ? exchange.toError(error) : error);
        }

        const type = method === 'HEAD' ? 'none' : options.responseType ?? 'json';
        try {
            return finish((await parseBody(response, type, options.maxResponseSize)) as T | null, null);
        } catch (error) {
            if (error instanceof SizeLimitError) {
                return finish(null, apiError('RESPONSE_TOO_LARGE', error.message, operation, url, status));
            }
            if (exchange.signal.aborted || !(error instanceof SyntaxError)) throw error;
            return finish(
                null,
                apiError('PARSE_ERROR', `response is not valid ${type}`, operation, url, status, error.message)
            );
        }
    } catch (error) {
        return finish(null, exchange.toError(error));
    } finally {
        exchange.release();
    }
}

/** The core of the library. Never rejects: failures are returned as `success: false`. */
export async function request<T = unknown>(options: RequestOptions): Promise<ApiResult<T>> {
    const started = Date.now();
    const method = options.method ?? 'GET';
    const operation = options.operation ?? `${method} request`;
    const { retry } = options;
    // a stream body can only be sent once
    const replayable = !(typeof ReadableStream !== 'undefined' && options.body instanceof ReadableStream);

    let retries = 0;
    for (;;) {
        const result = await attempt<T>(options, method, operation);
        try {
            if (
                !result.success &&
                retry &&
                replayable &&
                retries < retry.maxRetries &&
                shouldRetry(result.error, method, retry)
            ) {
                const delay = retryDelay(retries, retry, result.headers);
                retry.onRetry?.(retries + 1, result.error);
                await sleep(delay, options.signal);
                if (!options.signal?.aborted) {
                    retries++;
                    continue;
                }
                const aborted = apiError('ABORTED', 'request was aborted', operation, result.error.url);
                result.metadata.duration = Date.now() - started;
                result.metadata.retryCount = retries;
                return { ...result, success: false, error: aborted };
            }
        } catch (error) {
            // a retry callback threw: report the request's own failure
            console.error('Retry callback failed:', error);
        }
        result.metadata.duration = Date.now() - started;
        result.metadata.retryCount = retries;
        return result;
    }
}
