import { joinUrl } from './internal.js';
import { request } from './request.js';
import type { ApiError, ApiResult, HttpMethod, ResponseType, RetryConfig } from './types.js';

export interface ApiBatchRequestItem {
    id: string;
    method: HttpMethod;
    url: string;
    body?: unknown;
    headers?: HeadersInit;
    responseType?: ResponseType;
    operation?: string;
}

export interface ApiBatchOptions {
    requests: ApiBatchRequestItem[];
    baseUrl?: string;
    /** Per request. */
    timeout?: number;
    retry?: RetryConfig;
    signal?: AbortSignal;
    maxConcurrency?: number;
    fetch?: typeof fetch;
}

export type ApiBatchResultItem<T = unknown> = ApiResult<T> & { id: string };

export interface ApiBatchResult<T = unknown> {
    success: boolean;
    /** Same order as `requests`. */
    results: ApiBatchResultItem<T>[];
    errors: ApiError[];
    successCount: number;
    failureCount: number;
    totalDuration: number;
}

/** Keeps `maxConcurrency` requests in flight; a slow one does not hold up the rest. */
export async function apiBatch<T = unknown>({
    requests,
    baseUrl,
    maxConcurrency = 5,
    ...shared
}: ApiBatchOptions): Promise<ApiBatchResult<T>> {
    const started = Date.now();
    const results = new Array<ApiBatchResultItem<T>>(requests.length);
    let next = 0;

    const worker = async () => {
        while (next < requests.length) {
            const index = next++;
            const item = requests[index]!;
            const result = await request<T>({
                ...shared,
                method: item.method,
                url: joinUrl(baseUrl, item.url),
                body: item.body,
                requestHeaders: item.headers,
                responseType: item.responseType,
                operation: item.operation ?? `Batch item ${item.id}`,
            });
            results[index] = Object.assign(result, { id: item.id });
        }
    };

    const workers = Math.min(Math.max(1, Math.floor(maxConcurrency) || 1), requests.length);
    await Promise.all(Array.from({ length: workers }, worker));

    const errors = results.flatMap((r) => (r.success ? [] : [r.error]));
    return {
        success: errors.length === 0,
        results,
        errors,
        successCount: results.length - errors.length,
        failureCount: errors.length,
        totalDuration: Date.now() - started,
    };
}
