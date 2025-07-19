import { GraphQLOptions } from './types/types.graphQL';
import { createApiError, handleFetchError } from '../utils/helpers.fetch.utils';
import { ApiHeadResult } from '../basic_fetch/types/types.basic.fetch';

export async function apiHeadGraphQL({
    url,
    requestHeaders,
    operation = 'GraphQL HEAD request',
    timeout = 30000,
}: Omit<
    GraphQLOptions,
    'query' | 'variables' | 'operationName'
>): Promise<ApiHeadResult> {
    const startTime = Date.now();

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
            url,
            duration: 0,
            timestamp: new Date().toISOString(),
            method: 'HEAD',
        },
    };

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const response = await fetch(url, {
            method: 'HEAD',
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

        result.success = response.ok;

        if (!response.ok) {
            const apiError = createApiError(
                `${operation} failed: HTTP ${response.status}: ${response.statusText}`,
                response.status,
                response.status.toString(),
                { headers: result.headers },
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
