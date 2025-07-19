import {
    buildQueryString,
    createApiError,
    handleFetchError,
    parseResponse,
} from '../utils/helpers.fetch.utils';
import { ApiDeleteOptions, ApiDeleteResult } from './types/types.basic.fetch';

/** -- DELETE Request Function --
 *
 * Performs a DELETE request to the specified URL with optional query parameters and headers.
 * Returns a promise that resolves to an ApiDeleteResult containing the response data or error.
 */
export async function apiDelete<T>({
    url,
    urlQueryParams,
    requestHeaders,
    responseType = 'json',
    operation = 'DELETE request',
    timeout = 30000,
}: ApiDeleteOptions): Promise<ApiDeleteResult<T>> {
    const startTime = Date.now();
    const fullUrl = `${url}${
        urlQueryParams ? '?' + buildQueryString(urlQueryParams) : ''
    }`;

    const result: ApiDeleteResult<T> = {
        data: null,
        isFetching: true,
        error: null,
        errors: [],
        success: false,
        metadata: {
            operation,
            url: fullUrl,
            duration: 0,
            timestamp: new Date().toISOString(),
            method: 'DELETE',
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
            method: 'DELETE',
            headers,
            signal: controller.signal,
        });

        clearTimeout(timeoutId);
        result.isFetching = false;
        result.metadata.duration = Date.now() - startTime;

        if (!response.ok) {
            let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
            let errorDetails: any = null;

            try {
                const errorText = await response.text();
                errorDetails = errorText;
                try {
                    const errorJson = JSON.parse(errorText);
                    errorDetails = errorJson;
                    if (errorJson.message) errorMessage = errorJson.message;
                } catch {}
            } catch {}

            const apiError = createApiError(
                `${operation} failed: ${errorMessage}`,
                response.status,
                response.status.toString(),
                errorDetails,
                operation,
                fullUrl
            );

            result.error = apiError;
            result.errors.push(apiError);
            return result;
        }

        const { data, error } = await parseResponse<T>(
            response,
            responseType,
            operation,
            fullUrl
        );

        if (error) {
            result.error = error;
            result.errors.push(error);
        } else {
            result.data = data;
            result.success = true;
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
