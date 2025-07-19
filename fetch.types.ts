// Core shared interfaces
interface ApiError {
    message: string;
    status?: number;
    code?: string;
    details?: any;
    timestamp: string;
    operation: string;
    url: string;
}

interface ApiMetadata {
    operation: string;
    url: string;
    duration: number;
    timestamp: string;
    retryCount?: number;
    method?: string;
    requestSize?: number;
    responseSize?: number;
}

interface ApiResult<T> {
    data: T | null;
    isFetching: boolean;
    error: ApiError | null;
    errors: ApiError[];
    success: boolean;
    metadata: ApiMetadata;
}

// Retry Configuration Interfaces
interface RetryConfig {
    maxRetries: number;
    retryDelay: number;
    backoffMultiplier?: number;
    retryCondition?: (error: ApiError) => boolean;
    onRetry?: (attempt: number, error: ApiError) => void;
}

// Cache Configuration Interfaces
interface CacheConfig {
    enabled: boolean;
    ttl?: number; // Time to live in milliseconds
    key?: string; // Custom cache key
    storage?: 'memory' | 'localStorage' | 'sessionStorage';
    invalidateOn?: string[]; // Events that invalidate cache
}

// Request Interceptor Interfaces
interface RequestInterceptor {
    onRequest?: (options: any) => Promise<any> | any;
    onResponse?: (
        response: Response,
        options: any
    ) => Promise<Response> | Response;
    onError?: (error: ApiError, options: any) => Promise<ApiError> | ApiError;
}

// Advanced Options (can be mixed with any request type)
interface AdvancedRequestOptions {
    retryConfig?: RetryConfig;
    cacheConfig?: CacheConfig;
    interceptors?: RequestInterceptor[];
    abortSignal?: AbortSignal;
    credentials?: RequestCredentials;
    mode?: RequestMode;
    referrer?: string;
    referrerPolicy?: ReferrerPolicy;
    integrity?: string;
}

// Type guards and utility types
type HttpMethod =
    | 'GET'
    | 'POST'
    | 'PUT'
    | 'PATCH'
    | 'DELETE'
    | 'HEAD'
    | 'OPTIONS';
type ResponseType = 'json' | 'blob' | 'arrayBuffer' | 'text';
type ContentType =
    | 'application/json'
    | 'application/x-www-form-urlencoded'
    | 'multipart/form-data'
    | 'text/plain';

// Export all interfaces
export type {
    // Core interfaces
    ApiError,
    ApiMetadata,
    ApiResult,

    // Advanced features
    RetryConfig,
    CacheConfig,
    RequestInterceptor,
    AdvancedRequestOptions,

    // Utility types
    HttpMethod,
    ResponseType,
    ContentType,
};
