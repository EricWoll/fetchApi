import { ApiResult, ResponseType } from '../../fetch.types';

// GET Request Interfaces
export interface ApiGetOptions {
    url: string;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    cache?: RequestCache;
    responseType?: ResponseType;
    operation?: string;
    timeout?: number;
}

export interface ApiGetResult<T> extends ApiResult<T> {}

// POST Request Interfaces
export interface ApiPostOptions<TBody = any> {
    url: string;
    body?: TBody;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    responseType?: ResponseType;
    operation?: string;
    timeout?: number;
    contentType?:
        | 'application/json'
        | 'application/x-www-form-urlencoded'
        | 'multipart/form-data'
        | 'text/plain';
}

export interface ApiPostResult<T> extends ApiResult<T> {}

// PUT Request Interfaces
export interface ApiPutOptions<TBody = any> {
    url: string;
    body?: TBody;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    responseType?: ResponseType;
    operation?: string;
    timeout?: number;
    contentType?:
        | 'application/json'
        | 'application/x-www-form-urlencoded'
        | 'multipart/form-data'
        | 'text/plain';
}

export interface ApiPutResult<T> extends ApiResult<T> {}

// PATCH Request Interfaces
export interface ApiPatchOptions<TBody = any> {
    url: string;
    body?: TBody;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    responseType?: ResponseType;
    operation?: string;
    timeout?: number;
    contentType?:
        | 'application/json'
        | 'application/x-www-form-urlencoded'
        | 'multipart/form-data'
        | 'text/plain';
}

export interface ApiPatchResult<T> extends ApiResult<T> {}

// DELETE Request Interfaces
export interface ApiDeleteOptions {
    url: string;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    responseType?: ResponseType;
    operation?: string;
    timeout?: number;
}

export interface ApiDeleteResult<T> extends ApiResult<T> {}

// HEAD Request Interfaces
export interface ApiHeadOptions {
    url: string;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    cache?: RequestCache;
    operation?: string;
    timeout?: number;
}

export interface ApiHeadResult extends Omit<ApiResult<never>, 'data'> {
    data: null;
    headers: Record<string, string>;
    status: number;
    statusText: string;
}

// OPTIONS Request Interfaces
export interface ApiOptionsOptions {
    url: string;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    operation?: string;
    timeout?: number;
}

export interface ApiOptionsResult extends Omit<ApiResult<never>, 'data'> {
    data: null;
    headers: Record<string, string>;
    status: number;
    statusText: string;
    allowedMethods: string[];
}
