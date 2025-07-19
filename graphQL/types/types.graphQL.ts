import { ApiResult } from '../../fetch.types';

// GraphQL specific interfaces
export interface GraphQLOptions {
    url: string;
    query: string;
    variables?: Record<string, any>;
    operationName?: string;
    requestHeaders?: Record<string, string>;
    operation?: string;
    timeout?: number;
}

export interface GraphQLResult<T> extends ApiResult<T> {
    extensions?: any;
}

export interface GraphQLError {
    message: string;
    locations?: Array<{
        line: number;
        column: number;
    }>;
    path?: Array<string | number>;
    extensions?: any;
}
