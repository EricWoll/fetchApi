import { apiError, buildUrl, messageOf } from './internal.js';
import type { ApiError, CommonOptions, HttpMethod } from './types.js';

export interface TransportOptions extends CommonOptions {
    method?: HttpMethod;
    body?: unknown;
    contentType?: string;
}

/** One in-flight request. `release` must be called once the body is finished with. */
export interface Exchange {
    readonly url: string;
    readonly signal: AbortSignal;
    abort(): void;
    /** (Re)starts the deadline; 0 cancels it. */
    arm(ms: number): void;
    release(): void;
    toError(error: unknown): ApiError;
}

export function createExchange(options: TransportOptions, operation: string): Exchange {
    const url = buildUrl(options.url, options.urlQueryParams);
    const controller = new AbortController();
    const external = options.signal;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let expiredAfter = 0;

    const onAbort = () => controller.abort();
    if (external?.aborted) controller.abort();
    else external?.addEventListener('abort', onAbort, { once: true });

    const disarm = () => {
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
    };

    return {
        url,
        signal: controller.signal,
        abort: onAbort,
        arm(ms) {
            disarm();
            if (ms > 0) {
                timer = setTimeout(() => {
                    expiredAfter = ms;
                    controller.abort();
                }, ms);
            }
        },
        release() {
            disarm();
            external?.removeEventListener('abort', onAbort);
        },
        toError(error) {
            if (expiredAfter) {
                return apiError('TIMEOUT', `timed out after ${expiredAfter}ms`, operation, url);
            }
            if (controller.signal.aborted) {
                return apiError('ABORTED', 'request was aborted', operation, url);
            }
            const code = error instanceof TypeError ? 'NETWORK_ERROR' : 'UNKNOWN_ERROR';
            const cause = (error as { cause?: unknown } | null)?.cause;
            return apiError(code, messageOf(error), operation, url, 0, cause ?? error);
        },
    };
}

function isRawBody(body: unknown): body is BodyInit {
    return (
        typeof body === 'string' ||
        body instanceof ArrayBuffer ||
        ArrayBuffer.isView(body) ||
        (typeof Blob !== 'undefined' && body instanceof Blob) ||
        (typeof FormData !== 'undefined' && body instanceof FormData) ||
        (typeof ReadableStream !== 'undefined' && body instanceof ReadableStream) ||
        body instanceof URLSearchParams
    );
}

export function toFormData(fields: object, form = new FormData()): FormData {
    for (const [key, value] of Object.entries(fields)) {
        for (const item of Array.isArray(value) ? value : [value]) {
            if (item === undefined || item === null) continue;
            if (typeof Blob !== 'undefined' && item instanceof Blob) form.append(key, item);
            else form.append(key, String(item));
        }
    }
    return form;
}

/** Builds the fetch arguments. Throws if the body or headers cannot be encoded. */
export function buildInit(options: TransportOptions, signal: AbortSignal): RequestInit {
    const { method = 'GET', body, contentType } = options;
    const headers = new Headers(options.requestHeaders);
    const init: RequestInit & { duplex?: 'half' } = { method, headers, signal };

    if (body !== undefined && method !== 'GET' && method !== 'HEAD') {
        const setType = (type: string) => {
            if (!headers.has('content-type')) headers.set('content-type', type);
        };
        if (isRawBody(body)) {
            // fetch derives the type (and multipart boundary) for FormData, Blob and URLSearchParams
            init.body = body;
            if (contentType && typeof body === 'string') setType(contentType);
            if (typeof ReadableStream !== 'undefined' && body instanceof ReadableStream) {
                init.duplex = 'half';
            }
        } else if (contentType === 'multipart/form-data') {
            init.body = toFormData(body as object);
        } else if (contentType === 'application/x-www-form-urlencoded') {
            init.body = new URLSearchParams(body as Record<string, string>);
        } else {
            init.body = JSON.stringify(body);
            setType(contentType ?? 'application/json');
        }
    }

    for (const key of [
        'credentials',
        'mode',
        'cache',
        'redirect',
        'referrer',
        'referrerPolicy',
        'integrity',
        'keepalive',
    ] as const) {
        if (options[key] !== undefined) (init as Record<string, unknown>)[key] = options[key];
    }
    return init;
}

export class SizeLimitError extends Error {}

/** Reads a body, stopping (and cancelling the download) once `max` bytes are exceeded. */
export async function readLimited(response: Response, max: number): Promise<Uint8Array> {
    const declared = Number(response.headers.get('content-length'));
    if (max > 0 && declared > max) {
        await response.body?.cancel().catch(() => {});
        throw new SizeLimitError(`response is ${declared} bytes, limit is ${max}`);
    }
    if (!response.body) return new Uint8Array(0);
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            total += value.length;
            if (max > 0 && total > max) throw new SizeLimitError(`response exceeds the ${max} byte limit`);
            chunks.push(value);
        }
    } catch (error) {
        await reader.cancel().catch(() => {});
        throw error;
    }
    const bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
    }
    return bytes;
}

const ERROR_BODY_LIMIT = 64 * 1024;

/** Reads an error response, preferring its JSON `message`. */
export async function httpError(response: Response, operation: string, url: string): Promise<ApiError> {
    let details: unknown = null;
    let message = `HTTP ${response.status} ${response.statusText}`.trim();
    try {
        const bytes = await readLimited(response, ERROR_BODY_LIMIT).catch(async (error) => {
            if (!(error instanceof SizeLimitError)) throw error;
            return null;
        });
        if (!bytes) {
            details = `[error body larger than ${ERROR_BODY_LIMIT} bytes omitted]`;
            return apiError('HTTP_ERROR', message, operation, url, response.status, details);
        }
        const text = new TextDecoder().decode(bytes);
        details = text || null;
        const json = JSON.parse(text);
        details = json;
        if (typeof json?.message === 'string') message = json.message;
    } catch {
        // not JSON, or the body could not be read: keep what we have
    }
    return apiError('HTTP_ERROR', message, operation, url, response.status, details);
}
