import {
    ApiError,
    ApiMetadata,
    ApiResult,
    ResponseType,
} from '../../fetch.types';

// File Upload Interfaces
export interface ApiFileUploadOptions {
    url: string;
    files: File | File[] | FileList;
    formData?: Record<string, string | number | boolean>;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    responseType?: ResponseType;
    operation?: string;
    timeout?: number;
    onUploadProgress?: (progressEvent: ProgressEvent) => void;
}

export interface ApiFileUploadResult<T> extends ApiResult<T> {
    uploadProgress?: number;
}

// Form Data Interfaces
export interface ApiFormDataOptions {
    url: string;
    formData: FormData | Record<string, string | number | boolean | File>;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    responseType?: ResponseType;
    operation?: string;
    timeout?: number;
    method?: 'POST' | 'PUT' | 'PATCH';
}

export interface ApiFormDataResult<T> extends ApiResult<T> {}

// Batch Request Interfaces
export interface ApiBatchRequestItem {
    id: string;
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    url: string;
    body?: any;
    headers?: Record<string, string>;
    operation?: string;
}

export interface ApiBatchOptions {
    requests: ApiBatchRequestItem[];
    baseUrl?: string;
    timeout?: number;
    operation?: string;
    maxConcurrency?: number;
}

export interface ApiBatchResultItem<T = any> {
    id: string;
    success: boolean;
    data: T | null;
    error: ApiError | null;
    status?: number;
    duration: number;
}

export interface ApiBatchResult {
    results: ApiBatchResultItem[];
    isFetching: boolean;
    error: ApiError | null;
    errors: ApiError[];
    success: boolean;
    metadata: ApiMetadata;
    totalDuration: number;
    successCount: number;
    failureCount: number;
}
