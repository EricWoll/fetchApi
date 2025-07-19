import {
    buildQueryString,
    createApiError,
    handleFetchError,
    parseResponse,
} from '../utils/helpers.fetch.utils';
import { ApiPostOptions, ApiPostResult } from './types/types.basic.fetch';

/**
 * -- POST Request Function --
 *
 * Performs a POST request to the specified URL with optional body, query parameters, and headers.
 * Returns a promise that resolves to an ApiPostResult containing the response data or error.
 */
export async function apiPost<T, TBody = any>({
    url,
    body,
    urlQueryParams,
    requestHeaders,
    responseType = 'json',
    operation = 'POST request',
    timeout = 30000,
    contentType = 'application/json',
}: ApiPostOptions<TBody>): Promise<ApiPostResult<T>> {
    const startTime = Date.now();
    const fullUrl = `${url}${
        urlQueryParams ? '?' + buildQueryString(urlQueryParams) : ''
    }`;

    const result: ApiPostResult<T> = {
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
            method: 'POST',
        },
    };

    let headers: Record<string, string> = { 'Content-Type': contentType };
    if (requestHeaders) {
        headers = { ...headers, ...requestHeaders };
    }

    let processedBody: string | FormData | URLSearchParams | undefined;

    if (body !== undefined) {
        if (contentType === 'application/json') {
            processedBody = JSON.stringify(body);
        } else if (contentType === 'application/x-www-form-urlencoded') {
            processedBody = new URLSearchParams(body as Record<string, string>);
        } else if (contentType === 'multipart/form-data') {
            // Don't set Content-Type for FormData, let browser set it with boundary
            delete headers['Content-Type'];
            processedBody = body as FormData;
        } else {
            processedBody = body as string;
        }
    }

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const response = await fetch(fullUrl, {
            method: 'POST',
            headers,
            body: processedBody,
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
