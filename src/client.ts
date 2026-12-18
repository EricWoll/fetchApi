import { apiError, buildUrl, joinUrl, messageOf, redactUrl } from './internal.js';
import { request } from './request.js';
import type { ApiResult, HttpMethod, RequestOptions, RetryConfig } from './types.js';

export interface RequestInterceptor {
    onRequest?: (options: RequestOptions) => RequestOptions | Promise<RequestOptions>;
    onResponse?: <T>(
        result: ApiResult<T>,
        options: RequestOptions
    ) => ApiResult<T> | Promise<ApiResult<T>>;
}

export interface CacheConfig {
    /** How long a GET result stays fresh, in ms. */
    ttl: number;
    /** Oldest-used entries are evicted beyond this. Default 100. */
    maxEntries?: number;
}

export interface ClientConfig {
    baseUrl?: string;
    /**
     * Default headers (e.g. Authorization) are only sent to the origin of `baseUrl`
     * plus these. Requests to any other origin fail with INVALID_REQUEST.
     */
    allowedOrigins?: string[];
    headers?: HeadersInit;
    timeout?: number;
    retry?: RetryConfig;
    credentials?: RequestCredentials;
    fetch?: typeof fetch;
    cache?: CacheConfig;
    interceptors?: RequestInterceptor[];
}

export type ClientRequest = RequestOptions & { skipCache?: boolean };
type Rest = Omit<ClientRequest, 'url' | 'method'>;

function originOf(url: string, relativeTo?: string): string | null {
    try {
        return new URL(url, relativeTo).origin;
    } catch {
        return null;
    }
}

/** Shared responses must not hold per-user or no-store data. */
function cacheable(result: ApiResult<unknown>): boolean {
    const control = (result.headers.get('cache-control') ?? '').toLowerCase();
    return !/\b(no-store|private)\b/.test(control) && !result.headers.has('set-cookie') && result.headers.get('vary') !== '*';
}

function copy<T>(value: T): T {
    if (value === null || typeof value !== 'object') return value;
    try {
        return structuredClone(value);
    } catch {
        return value; // not cloneable: share it
    }
}

export function createClient(config: ClientConfig = {}) {
    const entries = new Map<string, { expires: number; result: ApiResult<unknown> }>();
    const maxEntries = config.cache?.maxEntries ?? 100;
    // bumped on every clear, so a slow GET cannot store data from before it
    let generation = 0;

    const clearCache = () => {
        generation++;
        entries.clear();
    };

    async function send<T>(input: ClientRequest): Promise<ApiResult<T>> {
        const { skipCache, ...given } = input;
        // an explicit `undefined` must not erase a client default
        const own = Object.fromEntries(Object.entries(given).filter(([, v]) => v !== undefined)) as unknown as RequestOptions;
        const headers = new Headers(config.headers);
        new Headers(own.requestHeaders).forEach((value, key) => headers.set(key, value));

        let options: RequestOptions = {
            timeout: config.timeout,
            retry: config.retry,
            credentials: config.credentials,
            fetch: config.fetch,
            ...own,
            url: joinUrl(config.baseUrl, own.url),
            requestHeaders: headers,
        };

        try {
            for (const interceptor of config.interceptors ?? []) {
                if (interceptor.onRequest) options = await interceptor.onRequest(options);
            }

            if (config.baseUrl || config.allowedOrigins) {
                const here = (globalThis as { location?: { href: string } }).location?.href;
                const baseOrigin = config.baseUrl ? originOf(config.baseUrl, here) : null;
                const allowed = new Set([baseOrigin ?? originOf(here ?? ''), ...(config.allowedOrigins ?? []).map((o) => originOf(o))]);
                const target = originOf(options.url, config.baseUrl ?? here);
                if (!target || !allowed.has(target)) {
                    throw new Error(`origin ${target ?? 'unknown'} is not allowed; add it to allowedOrigins`);
                }
            }

            const method: HttpMethod = options.method ?? 'GET';
            let key: string | undefined;
            let result: ApiResult<T> | undefined;

            if (config.cache && method === 'GET' && !skipCache) {
                key = JSON.stringify([
                    buildUrl(options.url, options.urlQueryParams),
                    options.responseType ?? 'json',
                    options.credentials,
                    [...new Headers(options.requestHeaders)],
                ]);
                const hit = entries.get(key);
                if (hit) {
                    entries.delete(key);
                    if (hit.expires > Date.now()) {
                        entries.set(key, hit); // most recently used goes last
                        result = {
                            ...(hit.result as ApiResult<T>),
                            data: copy(hit.result.data) as T | null,
                            metadata: { ...hit.result.metadata, duration: 0, fromCache: true },
                        };
                    }
                }
            }

            if (!result) {
                const startedIn = generation;
                result = await request<T>(options);
                if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
                    clearCache(); // the server may have changed, even if the call failed
                } else if (key && result.success && startedIn === generation && cacheable(result)) {
                    entries.set(key, { expires: Date.now() + config.cache!.ttl, result: { ...result, data: copy(result.data) } });
                    if (entries.size > maxEntries) entries.delete(entries.keys().next().value!);
                }
            }

            for (const interceptor of config.interceptors ?? []) {
                if (interceptor.onResponse) result = await interceptor.onResponse(result, options);
            }
            return result;
        } catch (error) {
            const operation = options.operation ?? 'Client request';
            return {
                success: false,
                data: null,
                error: apiError('INVALID_REQUEST', `${messageOf(error)}`, operation, options.url, 0, error),
                status: 0,
                statusText: '',
                headers: new Headers(),
                metadata: {
                    operation,
                    method: options.method ?? 'GET',
                    url: redactUrl(options.url),
                    duration: 0,
                    retryCount: 0,
                    fromCache: false,
                },
            };
        }
    }

    const verb =
        (method: HttpMethod) =>
        <T = unknown>(url: string, options: Rest = {}) =>
            send<T>({ ...options, url, method });

    return {
        request: send,
        get: verb('GET'),
        post: verb('POST'),
        put: verb('PUT'),
        patch: verb('PATCH'),
        delete: verb('DELETE'),
        head: verb('HEAD'),
        options: verb('OPTIONS'),
        /** Call on logout: cookies are not part of the cache key. */
        clearCache,
    };
}
