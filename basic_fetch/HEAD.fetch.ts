import {
    buildQueryString,
    createApiError,
    handleFetchError,
    parseResponse,
} from '../utils/helpers.fetch.utils';
import { ApiHeadOptions, ApiHeadResult } from './types/types.basic.fetch';

/**
 * -- HEAD Request Function --
 *
 * Performs a HEAD request to the specified URL with optional query parameters and headers.
 * Returns a promise that resolves to an ApiHeadResult containing the response headers or error.
 */
export async function apiHead({
    url,
    urlQueryParams,
    requestHeaders,
    cache = 'default',
    operation = 'HEAD request',
    timeout = 30000,
}: ApiHeadOptions): Promise<ApiHeadResult> {
    const startTime = Date.now();
    const fullUrl = `${url}${
        urlQueryParams ? '?' + buildQueryString(urlQueryParams) : ''
    }`;

    const result: ApiHeadResult = {
        data: null,
        isFetching: true,
        error: null,
        errors: [],
        success: false,
        headers: {},
        status: 0,
        statusText: '',
        metadata: {
            operation,
            url: fullUrl,
            duration: 0,
            timestamp: new Date().toISOString(),
            method: 'HEAD',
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
            method: 'HEAD',
            headers,
            cache,
            signal: controller.signal,
        });

        clearTimeout(timeoutId);
        result.isFetching = false;
        result.metadata.duration = Date.now() - startTime;
        result.status = response.status;
        result.statusText = response.statusText;
        result.headers = Object.fromEntries(response.headers.entries());

        if (!response.ok) {
            const apiError = createApiError(
                `${operation} failed: HTTP ${response.status}: ${response.statusText}`,
                response.status,
                response.status.toString(),
                { headers: result.headers },
                operation,
                fullUrl
            );

            result.error = apiError;
            result.errors.push(apiError);
            return result;
        }

        result.success = true;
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
