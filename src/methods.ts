import { request } from './request.js';
import type { ApiResult, RequestOptions } from './types.js';

type Bodyless = Omit<RequestOptions, 'method' | 'body' | 'contentType'>;
type WithBody<TBody> = Omit<RequestOptions, 'method' | 'body'> & { body?: TBody };
type HeadersOnly = Omit<Bodyless, 'responseType'>;

export type ApiGetOptions = Bodyless;
export type ApiDeleteOptions = Omit<RequestOptions, 'method'>;
export type ApiPostOptions<TBody = unknown> = WithBody<TBody>;
export type ApiPutOptions<TBody = unknown> = WithBody<TBody>;
export type ApiPatchOptions<TBody = unknown> = WithBody<TBody>;
export type ApiHeadOptions = HeadersOnly;
export type ApiOptionsOptions = HeadersOnly;
export type ApiOptionsResult = ApiResult<never> & { allowedMethods: string[] };

export const apiGet = <T = unknown>(options: ApiGetOptions) =>
    request<T>({ operation: 'GET request', ...options, method: 'GET' });

export const apiPost = <T = unknown, TBody = unknown>(options: ApiPostOptions<TBody>) =>
    request<T>({ operation: 'POST request', ...options, method: 'POST' });

export const apiPut = <T = unknown, TBody = unknown>(options: ApiPutOptions<TBody>) =>
    request<T>({ operation: 'PUT request', ...options, method: 'PUT' });

export const apiPatch = <T = unknown, TBody = unknown>(options: ApiPatchOptions<TBody>) =>
    request<T>({ operation: 'PATCH request', ...options, method: 'PATCH' });

export const apiDelete = <T = unknown>(options: ApiDeleteOptions) =>
    request<T>({ operation: 'DELETE request', ...options, method: 'DELETE' });

export const apiHead = (options: ApiHeadOptions) =>
    request<never>({ operation: 'HEAD request', ...options, method: 'HEAD' });

export function withAllowedMethods(result: ApiResult<never>): ApiOptionsResult {
    const allow = result.headers.get('allow') ?? '';
    const allowedMethods = allow.split(',').map((m) => m.trim()).filter(Boolean);
    return Object.assign(result, { allowedMethods });
}

export const apiOptions = async (options: ApiOptionsOptions): Promise<ApiOptionsResult> =>
    withAllowedMethods(
        await request<never>({
            operation: 'OPTIONS request',
            ...options,
            method: 'OPTIONS',
            responseType: 'none',
        })
    );
