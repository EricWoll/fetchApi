import {
    GraphQLError,
    GraphQLOptions,
    GraphQLResult,
} from './types/types.graphQL';
import { createApiError, handleFetchError } from '../utils/helpers.fetch.utils';

export async function apiGetGraphQL<T>({
    url,
    query,
    variables,
    operationName,
    requestHeaders,
    operation = 'GraphQL GET request',
    timeout = 30000,
}: GraphQLOptions): Promise<GraphQLResult<T>> {
    const startTime = Date.now();

    const result: GraphQLResult<T> = {
        data: null,
        isFetching: true,
        error: null,
        errors: [],
        success: false,
        extensions: null,
        metadata: {
            operation,
            url,
            duration: 0,
            timestamp: new Date().toISOString(),
            method: 'GET',
        },
    };

    try {
        // Build query parameters
        const params = new URLSearchParams();
        params.append('query', query);

        if (variables && Object.keys(variables).length > 0) {
            params.append('variables', JSON.stringify(variables));
        }

        if (operationName) {
            params.append('operationName', operationName);
        }

        const fullUrl = `${url}?${params.toString()}`;

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const response = await fetch(fullUrl, {
            method: 'GET',
            headers: requestHeaders || {},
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

        const responseData = await response.json();

        // Handle GraphQL errors
        if (responseData.errors && responseData.errors.length > 0) {
            const graphqlErrors = responseData.errors.map(
                (gqlError: GraphQLError) =>
                    createApiError(
                        `GraphQL error: ${gqlError.message}`,
                        response.status,
                        'GRAPHQL_ERROR',
                        gqlError,
                        operation,
                        fullUrl
                    )
            );

            result.errors.push(...graphqlErrors);
            result.error = graphqlErrors[0];
        }

        result.data = responseData.data;
        result.extensions = responseData.extensions;
        result.success =
            !responseData.errors || responseData.errors.length === 0;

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
