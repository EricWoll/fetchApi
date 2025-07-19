import {
    GraphQLError,
    GraphQLOptions,
    GraphQLResult,
} from './types/types.graphQL';
import { createApiError, handleFetchError } from '../utils/helpers.fetch.utils';

/**
 * -- GraphQL POST Request Function --
 *
 * Performs a POST request to a GraphQL endpoint with the specified query and variables.
 * Returns a promise that resolves to a GraphQLResult containing the response data or error.
 */
export async function apiPostGraphQL<T>({
    url,
    query,
    variables,
    operationName,
    requestHeaders,
    operation = 'GraphQL request',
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
            method: 'POST',
        },
    };

    const body = {
        query,
        variables: variables || {},
        operationName,
    };

    let headers: Record<string, string> = {
        'Content-Type': 'application/json',
    };
    if (requestHeaders) {
        headers = { ...headers, ...requestHeaders };
    }

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        const response = await fetch(url, {
            method: 'POST',
            headers,
            body: JSON.stringify(body),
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
                url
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
                        url
                    )
            );

            result.errors.push(...graphqlErrors);
            result.error = graphqlErrors[0]; // Set first GraphQL error as main error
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
