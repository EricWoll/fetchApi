import { ApiStreamOptions, ApiStreamResult } from './types/types.stream';
import {
    buildQueryString,
    createApiError,
    handleFetchError,
} from '../utils/helpers.fetch.utils';

/**
 * -- Stream Request Function --
 *
 * Performs a GET request to the specified URL with optional query parameters and headers,
 * returning a ReadableStream for processing the response data in chunks.
 */
export async function apiStream({
    url,
    urlQueryParams,
    requestHeaders,
    operation = 'Stream request',
    timeout = 30000,
    onData,
    onComplete,
}: ApiStreamOptions): Promise<ApiStreamResult> {
    const startTime = Date.now();
    const fullUrl = `${url}${
        urlQueryParams ? '?' + buildQueryString(urlQueryParams) : ''
    }`;

    const result: ApiStreamResult = {
        data: null,
        isFetching: true,
        error: null,
        errors: [],
        success: false,
        stream: null,
        reader: null,
        metadata: {
            operation,
            url: fullUrl,
            duration: 0,
            timestamp: new Date().toISOString(),
            method: 'GET',
        },
    };

    let headers: Record<string, string> = {};
    if (requestHeaders) {
        headers = { ...headers, ...requestHeaders };
    }

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const response = await fetch(fullUrl, {
            method: 'GET',
            headers,
            signal: controller.signal,
        });

        clearTimeout(timeoutId);
        result.isFetching = false;
        result.metadata.duration = Date.now() - startTime;

        if (!response.ok) {
            const apiError = createApiError(
                `${operation} failed: HTTP ${response.status}: ${response.statusText}`,
                response.status,
                response.status.toString(),
                null,
                operation,
                fullUrl
            );

            result.error = apiError;
            result.errors.push(apiError);
            return result;
        }

        if (!response.body) {
            const apiError = createApiError(
                `${operation} failed: Response body is null`,
                response.status,
                'NO_BODY',
                null,
                operation,
                fullUrl
            );

            result.error = apiError;
            result.errors.push(apiError);
            return result;
        }

        result.stream = response.body;
        result.reader = response.body.getReader();
        result.success = true;

        // Start reading stream if callbacks are provided
        if (onData || onComplete) {
            (async () => {
                try {
                    while (true) {
                        const { done, value } = await result.reader!.read();

                        if (done) {
                            onComplete?.();
                            break;
                        }

                        if (value && onData) {
                            onData(value);
                        }
                    }
                } catch (streamError: any) {
                    const apiError = createApiError(
                        `${operation} stream error: ${streamError.message}`,
                        0,
                        'STREAM_ERROR',
                        streamError,
                        operation,
                        fullUrl
                    );
                    result.errors.push(apiError);
                }
            })();
        }

        return result;
    } catch (error: any) {
        result.isFetching = false;
        result.metadata.duration = Date.now() - startTime;

        const apiError = handleFetchError(error, operation, fullUrl, timeout);
        result.error = apiError;
        result.errors.push(apiError);

        return result;
    }
}
