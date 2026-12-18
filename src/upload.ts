import { apiError, messageOf, redactUrl } from './internal.js';
import { request } from './request.js';
import { toFormData } from './transport.js';
import type { ApiResult, RequestOptions } from './types.js';

export type UploadProgress = Pick<ProgressEvent, 'loaded' | 'total' | 'lengthComputable'>;

type Base = Omit<RequestOptions, 'body' | 'contentType' | 'method'> & {
    method?: 'POST' | 'PUT' | 'PATCH';
    /** Browser only: uses XMLHttpRequest, because fetch cannot report upload progress. */
    onUploadProgress?: (event: UploadProgress) => void;
};

export type ApiFormDataOptions = Base & {
    formData: FormData | Record<string, string | number | boolean | Blob>;
};

export type ApiFileUploadOptions = Base & {
    files: Blob | Blob[] | FileList;
    formData?: Record<string, string | number | boolean>;
};

/** A minimal fetch built on XHR, so uploads share all of `request`'s behaviour. */
function xhrFetch(onProgress: (event: UploadProgress) => void): typeof fetch {
    return (input, init = {}) =>
        new Promise<Response>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            const { signal } = init;
            const abort = () => xhr.abort();
            const fail = (error: unknown) => reject(error);

            xhr.open(init.method ?? 'POST', String(input));
            xhr.responseType = 'blob';
            xhr.withCredentials = init.credentials === 'include';
            new Headers(init.headers).forEach((value, key) => xhr.setRequestHeader(key, value));
            xhr.upload.onprogress = onProgress;
            xhr.onabort = () => fail(new DOMException('Aborted', 'AbortError'));
            xhr.onerror = () => fail(new TypeError('Network request failed'));
            xhr.onloadend = () => signal?.removeEventListener('abort', abort);
            xhr.onload = () => {
                const headers = new Headers();
                for (const line of xhr.getAllResponseHeaders().trim().split(/[\r\n]+/)) {
                    const at = line.indexOf(':');
                    if (at > 0) headers.append(line.slice(0, at), line.slice(at + 1).trim());
                }
                const empty = [204, 205, 304].includes(xhr.status);
                resolve(
                    new Response(empty ? null : (xhr.response as Blob), {
                        status: xhr.status,
                        statusText: xhr.statusText,
                        headers,
                    })
                );
            };

            if (signal?.aborted) return fail(new DOMException('Aborted', 'AbortError'));
            signal?.addEventListener('abort', abort, { once: true });
            xhr.send(init.body as XMLHttpRequestBodyInit);
        });
}

function upload<T>(options: Base, body: FormData): Promise<ApiResult<T>> {
    const { onUploadProgress, ...rest } = options;
    const useXhr = onUploadProgress && typeof XMLHttpRequest !== 'undefined';
    return request<T>({
        ...rest,
        method: options.method ?? 'POST',
        body,
        fetch: useXhr ? xhrFetch(onUploadProgress) : options.fetch,
    });
}

function invalid<T>(error: unknown, operation: string, url: string): ApiResult<T> {
    return {
        success: false,
        data: null,
        error: apiError('INVALID_REQUEST', messageOf(error), operation, url, 0, error),
        status: 0,
        statusText: '',
        headers: new Headers(),
        metadata: { operation, method: 'POST', url: redactUrl(url), duration: 0, retryCount: 0, fromCache: false },
    };
}

export async function apiFormData<T = unknown>({
    formData,
    ...options
}: ApiFormDataOptions): Promise<ApiResult<T>> {
    const operation = options.operation ?? 'Form data request';
    try {
        const body = formData instanceof FormData ? formData : toFormData(formData);
        return await upload<T>({ ...options, operation }, body);
    } catch (error) {
        return invalid<T>(error, operation, options.url);
    }
}

/** A single file is sent as `file`; several as `file0`, `file1`, ... */
export async function apiFileUpload<T = unknown>({
    files,
    formData,
    ...options
}: ApiFileUploadOptions): Promise<ApiResult<T>> {
    const operation = options.operation ?? 'File upload';
    try {
        const form = new FormData();
        if (files instanceof Blob) form.append('file', files);
        else Array.from(files as ArrayLike<Blob>).forEach((file, i) => form.append(`file${i}`, file));
        if (formData) toFormData(formData, form);
        return await upload<T>({ timeout: 60_000, ...options, operation }, form);
    } catch (error) {
        return invalid<T>(error, operation, options.url);
    }
}
