import { ApiResult } from '../../fetch.types';

// Streaming Interfaces
export interface ApiStreamOptions {
    url: string;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    operation?: string;
    timeout?: number;
    onData?: (chunk: Uint8Array) => void;
    onComplete?: () => void;
}

export interface ApiStreamResult extends Omit<ApiResult<never>, 'data'> {
    data: null;
    stream: ReadableStream<Uint8Array> | null;
    reader: ReadableStreamDefaultReader<Uint8Array> | null;
}
