import { createApiError, handleFetchError } from '../utils/helpers.fetch.utils';
import {
    ApiBatchOptions,
    ApiBatchRequestItem,
    ApiBatchResult,
    ApiBatchResultItem,
} from './types/types.extended.fetch';

/**
 *  -- Batch Request Function --
 *
 * This function allows you to send multiple API requests in a single batch.
 * It supports concurrent requests with a maximum concurrency limit.
 * Each request can specify its own method, headers, and body.
 * Returns a promise that resolves to an ApiBatchResult containing the results of all requests.
 */
export async function apiBatch({
    requests,
    baseUrl = '',
    timeout = 30000,
    operation = 'Batch request',
    maxConcurrency = 5,
}: ApiBatchOptions): Promise<ApiBatchResult> {
    const startTime = Date.now();

    const result: ApiBatchResult = {
        results: [],
        isFetching: true,
        error: null,
        errors: [],
        success: false,
        metadata: {
            operation,
            url: baseUrl,
            duration: 0,
            timestamp: new Date().toISOString(),
            method: 'BATCH',
        },
        totalDuration: 0,
        successCount: 0,
        failureCount: 0,
    };

    try {
        // Process requests in batches with concurrency limit
        const batches: ApiBatchRequestItem[][] = [];
        for (let i = 0; i < requests.length; i += maxConcurrency) {
            batches.push(requests.slice(i, i + maxConcurrency));
        }

        const allResults: ApiBatchResultItem[] = [];

        for (const batch of batches) {
            const batchPromises = batch.map(
                async (request): Promise<ApiBatchResultItem> => {
                    const requestStartTime = Date.now();
                    const fullUrl = baseUrl
                        ? `${baseUrl}${request.url}`
                        : request.url;

                    try {
                        const controller = new AbortController();
                        const timeoutId = setTimeout(
                            () => controller.abort(),
                            timeout
                        );

                        const fetchOptions: RequestInit = {
                            method: request.method,
                            headers: request.headers,
                            signal: controller.signal,
                        };

                        if (
                            request.body &&
                            (request.method === 'POST' ||
                                request.method === 'PUT' ||
                                request.method === 'PATCH')
                        ) {
                            fetchOptions.body = JSON.stringify(request.body);
                            fetchOptions.headers = {
                                'Content-Type': 'application/json',
                                ...request.headers,
                            };
                        }

                        const response = await fetch(fullUrl, fetchOptions);
                        clearTimeout(timeoutId);

                        const duration = Date.now() - requestStartTime;

                        if (!response.ok) {
                            let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
                            let errorDetails: any = null;

                            try {
                                const errorText = await response.text();
                                errorDetails = errorText;
                                try {
                                    const errorJson = JSON.parse(errorText);
                                    errorDetails = errorJson;
                                    if (errorJson.message)
                                        errorMessage = errorJson.message;
                                } catch {}
                            } catch {}

                            const apiError = createApiError(
                                `${
                                    request.operation || 'Batch item'
                                } failed: ${errorMessage}`,
                                response.status,
                                response.status.toString(),
                                errorDetails,
                                request.operation || 'Batch item',
                                fullUrl
                            );

                            return {
                                id: request.id,
                                success: false,
                                data: null,
                                error: apiError,
                                status: response.status,
                                duration,
                            };
                        }

                        const data = await response.json();
                        return {
                            id: request.id,
                            success: true,
                            data,
                            error: null,
                            status: response.status,
                            duration,
                        };
                    } catch (error: any) {
                        const duration = Date.now() - requestStartTime;
                        const apiError = handleFetchError(
                            error,
                            request.operation || 'Batch item',
                            fullUrl,
                            timeout
                        );

                        return {
                            id: request.id,
                            success: false,
                            data: null,
                            error: apiError,
                            duration,
                        };
                    }
                }
            );

            const batchResults = await Promise.all(batchPromises);
            allResults.push(...batchResults);
        }

        result.results = allResults;
        result.isFetching = false;
        result.metadata.duration = Date.now() - startTime;
        result.totalDuration = result.metadata.duration;
        result.successCount = allResults.filter((r) => r.success).length;
        result.failureCount = allResults.filter((r) => !r.success).length;
        result.success = result.failureCount === 0;

        // Collect all errors
        allResults.forEach((item) => {
            if (item.error) {
                result.errors.push(item.error);
            }
        });

        if (result.errors.length > 0 && !result.success) {
            result.error = result.errors[0]; // Set the first error as the main error
        }

        return result;
    } catch (error: any) {
        result.isFetching = false;
        result.metadata.duration = Date.now() - startTime;

        const apiError = handleFetchError(error, operation, baseUrl, timeout);
        result.error = apiError;
        result.errors.push(apiError);

        return result;
    }
}
