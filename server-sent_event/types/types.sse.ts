import { ApiError, ApiMetadata } from '../../fetch.types';

export interface SSEOptions {
    url: string;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    operation?: string;
    timeout?: number;
    withCredentials?: boolean;
}

export interface SSEResult {
    eventSource: EventSource | null;
    isConnected: boolean;
    isConnecting: boolean;
    error: ApiError | null;
    errors: ApiError[];
    metadata: ApiMetadata;
    addEventListener: (type: string, listener: EventListener) => void;
    removeEventListener: (type: string, listener: EventListener) => void;
    close: () => void;
}
