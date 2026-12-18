import { apiError } from './internal.js';
import { withAllowedMethods, type ApiOptionsResult } from './methods.js';
import { request } from './request.js';
import type { ApiResult, HttpMethod, RequestOptions } from './types.js';

export interface GraphQLError {
    message: string;
    locations?: Array<{ line: number; column: number }>;
    path?: Array<string | number>;
    extensions?: unknown;
}

export type GraphQLOptions = Omit<
    RequestOptions,
    'method' | 'body' | 'contentType' | 'responseType'
> & {
    query: string;
    variables?: Record<string, unknown>;
    operationName?: string;
};

export type GraphQLTransportOptions = Omit<GraphQLOptions, 'query' | 'variables' | 'operationName'>;

export type GraphQLResult<T> = ApiResult<T> & {
    graphqlErrors: GraphQLError[];
    extensions: unknown;
};

interface Payload<T> {
    data?: T | null;
    errors?: GraphQLError[];
    extensions?: unknown;
}

async function execute<T>(
    method: HttpMethod,
    { query, variables, operationName, ...options }: GraphQLOptions
): Promise<GraphQLResult<T>> {
    const operation = options.operation ?? `GraphQL ${method} request`;
    const body = { query, variables, operationName };
    let transport: Partial<RequestOptions> = { body };

    if (method === 'GET') {
        const params = new URLSearchParams({ query });
        if (operationName) params.set('operationName', operationName);
        try {
            if (variables) params.set('variables', JSON.stringify(variables));
        } catch {
            // unserialisable variables: send them as a body so request() reports INVALID_REQUEST
            return execute<T>('POST', { ...options, query, variables, operationName });
        }
        // appended to the URL so any urlQueryParams from the caller are kept
        const separator = options.url.includes('?') ? '&' : '?';
        transport = { url: `${options.url}${separator}${params}` };
    }

    const raw = await request<Payload<T>>({ ...options, ...transport, method, operation });
    // servers may describe errors in the body of a non-2xx response too
    const payload = (raw.success ? raw.data : raw.error.details) as Payload<T> | null | undefined;
    const graphqlErrors = Array.isArray(payload?.errors) ? payload.errors : [];
    const extra = { graphqlErrors, extensions: payload?.extensions ?? null };

    if (!raw.success) return { ...raw, ...extra, data: payload?.data ?? null };
    if (graphqlErrors.length) {
        return {
            ...raw,
            ...extra,
            success: false,
            data: payload?.data ?? null,
            error: apiError(
                'GRAPHQL_ERROR',
                graphqlErrors[0]!.message,
                operation,
                raw.metadata.url,
                raw.status,
                graphqlErrors
            ),
        };
    }
    return { ...raw, ...extra, data: payload?.data ?? null };
}

export const apiPostGraphQL = <T = unknown>(options: GraphQLOptions) => execute<T>('POST', options);
export const apiGetGraphQL = <T = unknown>(options: GraphQLOptions) => execute<T>('GET', options);
export const apiPutGraphQL = <T = unknown>(options: GraphQLOptions) => execute<T>('PUT', options);
export const apiPatchGraphQL = <T = unknown>(options: GraphQLOptions) => execute<T>('PATCH', options);
export const apiDeleteGraphQL = <T = unknown>(options: GraphQLOptions) => execute<T>('DELETE', options);

export const apiHeadGraphQL = (options: GraphQLTransportOptions) =>
    request<never>({ operation: 'GraphQL HEAD request', ...options, method: 'HEAD' });

export const apiOptionsGraphQL = async (
    options: GraphQLTransportOptions
): Promise<ApiOptionsResult> =>
    withAllowedMethods(
        await request<never>({
            operation: 'GraphQL OPTIONS request',
            ...options,
            method: 'OPTIONS',
            responseType: 'none',
        })
    );
