import type { ApiError, ErrorCode, Query } from './types.js';

const SENSITIVE =
    /([?&#;][^=&#;]*(?:token|key|secret|passw|pwd|auth|signature|sig|session|credential|code)[^=&#;]*=)[^&#;]*/gi;

/** Masks credentials in a URL before it is stored in an error or metadata object. */
export function redactUrl(url: string): string {
    return url.replace(/^([a-z][a-z\d+.-]*:\/\/)[^/?#@]*@/i, '$1[REDACTED]@').replace(SENSITIVE, '$1[REDACTED]');
}

export function apiError(
    code: ErrorCode,
    message: string,
    operation: string,
    url: string,
    status = 0,
    details?: unknown
): ApiError {
    return { code, message: `${operation} failed: ${message}`, status, details, operation, url: redactUrl(url) };
}

export function messageOf(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

export function buildQueryString(params: Query): string {
    if (typeof params === 'string') return params.replace(/^[?&]/, '');
    if (params instanceof URLSearchParams) return params.toString();
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        for (const item of Array.isArray(value) ? value : [value]) {
            if (item !== undefined && item !== null) search.append(key, String(item));
        }
    }
    return search.toString();
}

/** Appends a query, respecting an existing `?` or `#fragment`. Works with relative URLs. */
export function buildUrl(url: string, params?: Query): string {
    const query = params === undefined ? '' : buildQueryString(params);
    if (!query) return url;
    const hashAt = url.indexOf('#');
    const base = hashAt === -1 ? url : url.slice(0, hashAt);
    const hash = hashAt === -1 ? '' : url.slice(hashAt);
    const separator = !base.includes('?') ? '?' : /[?&]$/.test(base) ? '' : '&';
    return base + separator + query + hash;
}

export function joinUrl(base: string | undefined, url: string): string {
    if (!base || /^([a-z][a-z\d+.-]*:|\/\/)/i.test(url)) return url;
    if (!url) return base;
    return `${base.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`;
}

/** Resolves after `ms`, or early if the signal aborts. Leaves no timer or listener behind. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        if (signal?.aborted) return resolve();
        const done = () => {
            clearTimeout(timer);
            signal?.removeEventListener('abort', done);
            resolve();
        };
        const timer = setTimeout(done, ms);
        signal?.addEventListener('abort', done, { once: true });
    });
}
