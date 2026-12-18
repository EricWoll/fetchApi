export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

/** `none` discards the response body. */
export type ResponseType = 'json' | 'text' | 'blob' | 'arrayBuffer' | 'none';

export type QueryValue = string | number | boolean | null | undefined;
export type Query = string | URLSearchParams | Record<string, QueryValue | readonly QueryValue[]>;

export type ErrorCode =
    | 'HTTP_ERROR'
    | 'NETWORK_ERROR'
    | 'TIMEOUT'
    | 'ABORTED'
    | 'PARSE_ERROR'
    | 'RESPONSE_TOO_LARGE'
    | 'INVALID_REQUEST'
    | 'GRAPHQL_ERROR'
    | 'STREAM_ERROR'
    | 'WEBSOCKET_ERROR'
    | 'UNKNOWN_ERROR';

export interface ApiError {
    code: ErrorCode;
    message: string;
    /** HTTP status, or 0 when no response was received. */
    status: number;
    /** Parsed error body, or the underlying exception. */
    details?: unknown;
    operation: string;
    url: string;
}

export interface ApiMetadata {
    operation: string;
    method: string;
    url: string;
    /** Milliseconds, including retries and reading the body. */
    duration: number;
    retryCount: number;
    fromCache: boolean;
}

interface ResultBase {
    status: number;
    statusText: string;
    headers: Headers;
    metadata: ApiMetadata;
}

export interface ApiSuccess<T> extends ResultBase {
    success: true;
    /** `null` for empty responses such as 204. */
    data: T | null;
    error: null;
}

export interface ApiFailure<T> extends ResultBase {
    success: false;
    /** Only set for partial GraphQL results. */
    data: T | null;
    error: ApiError;
}

export type ApiResult<T> = ApiSuccess<T> | ApiFailure<T>;

export interface RetryConfig {
    maxRetries: number;
    /** Delay before the first retry, in ms. Default 300. */
    retryDelay?: number;
    /** Default 2. */
    backoffMultiplier?: number;
    /** Replaces the default rule, which only retries idempotent methods. */
    retryCondition?: (error: ApiError, method: HttpMethod) => boolean;
    onRetry?: (attempt: number, error: ApiError) => void;
}

/** Options shared by everything that sends an HTTP request. */
export interface CommonOptions {
    url: string;
    urlQueryParams?: Query;
    requestHeaders?: HeadersInit;
    operation?: string;
    /** Milliseconds. 0 disables. Default 30000. */
    timeout?: number;
    signal?: AbortSignal;
    credentials?: RequestCredentials;
    mode?: RequestMode;
    cache?: RequestCache;
    redirect?: RequestRedirect;
    referrer?: string;
    referrerPolicy?: ReferrerPolicy;
    integrity?: string;
    keepalive?: boolean;
    /** Reject responses larger than this many bytes (0 = no limit). Error bodies are always capped at 64 KiB. */
    maxResponseSize?: number;
    /** Replace the global fetch (testing, proxies, custom agents). */
    fetch?: typeof fetch;
}

export interface RequestOptions extends CommonOptions {
    method?: HttpMethod;
    body?: unknown;
    /** How to encode a plain `body`. Default `application/json`. */
    contentType?: string;
    responseType?: ResponseType;
    retry?: RetryConfig;
}
