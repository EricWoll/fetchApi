import { ApiOptionsResult } from '../basic_fetch/types/types.basic.fetch';
import { createApiError, handleFetchError } from '../utils/helpers.fetch.utils';
import { GraphQLOptions } from './types/types.graphQL';

export async function apiOptionsGraphQL({
    url,
    requestHeaders,
    operation = 'GraphQL OPTIONS request',
    timeout = 30000,
}: Omit<
    GraphQLOptions,
    'query' | 'variables' | 'operationName'
>): Promise<ApiOptionsResult> {
    const startTime = Date.now();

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
            url,
            duration: 0,
            timestamp: new Date().toISOString(),
            method: 'OPTIONS',
        },
    };

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const response = await fetch(url, {
            method: 'OPTIONS',
            headers: requestHeaders || {},
            signal: controller.signal,
        });

        clearTimeout(timeoutId);
        result.isFetching = false;
        result.metadata.duration = Date.now() - startTime;
        result.status = response.status;
        result.statusText = response.statusText;

        // Extract headers
        response.headers.forEach((value, key) => {
            result.headers[key] = value;
        });

        // Extract allowed methods from Allow header
        const allowHeader = result.headers['allow'] || result.headers['Allow'];
        if (allowHeader) {
            result.allowedMethods = allowHeader
                .split(',')
                .map((method) => method.trim());
        }

        result.success = response.ok;

        if (!response.ok) {
            const apiError = createApiError(
                `${operation} failed: HTTP ${response.status}: ${response.statusText}`,
                response.status,
                response.status.toString(),
                {
                    headers: result.headers,
                    allowedMethods: result.allowedMethods,
                },
                operation,
                url
            );

            result.error = apiError;
            result.errors.push(apiError);
        }

        return result;
    } catch (error: any) {
        result.isFetching = false;
        result.metadata.duration = Date.now() - startTime;

        const apiError = handleFetchError(error, operation, url, timeout);
        result.error = apiError;
        result.errors.push(apiError);

        return result;
    }
}
