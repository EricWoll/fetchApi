import {
    buildQueryString,
    createApiError,
    handleFetchError,
    parseResponse,
} from '../utils/helpers.fetch.utils';
import { ApiOptionsOptions, ApiOptionsResult } from './types/types.basic.fetch';

/**
 * -- OPTIONS Request Function --
 *
 * Performs an OPTIONS request to the specified URL with optional query parameters and headers.
 * Returns a promise that resolves to an ApiOptionsResult containing the response headers or error.
 */
export async function apiOptions({
    url,
    urlQueryParams,
    requestHeaders,
    operation = 'OPTIONS request',
    timeout = 30000,
}: ApiOptionsOptions): Promise<ApiOptionsResult> {
    const startTime = Date.now();
    const fullUrl = `${url}${
        urlQueryParams ? '?' + buildQueryString(urlQueryParams) : ''
    }`;

    const result: ApiOptionsResult = {
        data: null,
        isFetching: true,
        error: null,
        errors: [],
        success: false,
        headers: {},
        status: 0,
        statusText: '',
        allowedMethods: [],
        metadata: {
            operation,
            url: fullUrl,
            duration: 0,
            timestamp: new Date().toISOString(),
            method: 'OPTIONS',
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
            method: 'OPTIONS',
            headers,
            signal: controller.signal,
        });

        clearTimeout(timeoutId);
        result.isFetching = false;
        result.metadata.duration = Date.now() - startTime;
        result.status = response.status;
        result.statusText = response.statusText;
        result.headers = Object.fromEntries(response.headers.entries());

        // Parse allowed methods from Allow header
        const allowHeader = response.headers.get('Allow');
        if (allowHeader) {
            result.allowedMethods = allowHeader
                .split(',')
                .map((method) => method.trim());
        }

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
