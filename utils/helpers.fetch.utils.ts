import { ApiError, ResponseType } from '../fetch.types';

// Helper function to build query strings
export function buildQueryString(
    params: string | Record<string, string>
): string {
    if (typeof params === 'string') return params;
    return new URLSearchParams(params).toString();
}

// Helper function to create ApiError
export function createApiError(
    message: string,
    status?: number,
    code?: string,
    details?: any,
    operation?: string,
    url?: string
): ApiError {
    return {
        message,
        status,
        code,
        details,
        timestamp: new Date().toISOString(),
        operation: operation || 'Unknown operation',
        url: url || 'Unknown URL',
    };
}

// Helper function to handle response parsing
export async function parseResponse<T>(
    response: Response,
    responseType: ResponseType,
    operation: string,
    url: string
): Promise<{ data: T | null; error: ApiError | null }> {
    try {
        let data: T;

        switch (responseType) {
            case 'blob':
                data = (await response.blob()) as T;
                break;
            case 'arrayBuffer':
                data = (await response.arrayBuffer()) as T;
                break;
            case 'text':
                data = (await response.text()) as T;
                break;
            default:
                data = (await response.json()) as T;
                break;
        }

        return { data, error: null };
    } catch (parseError: any) {
        return {
            data: null,
            error: createApiError(
                `${operation} failed: Unable to parse response as ${responseType}`,
                response.status,
                'PARSE_ERROR',
                parseError.message,
                operation,
                url
            ),
        };
    }
}

// Helper function to handle fetch errors
export function handleFetchError(
    error: any,
    operation: string,
    url: string,
    timeout?: number
): ApiError {
    if (error.name === 'AbortError') {
        return createApiError(
            `${operation} failed: Request timeout after ${timeout}ms`,
            0,
            'TIMEOUT',
            { timeout },
            operation,
            url
        );
    }

    if (
        error.name === 'TypeError' &&
        error.message.includes('Failed to fetch')
    ) {
        return createApiError(
            `${operation} failed: Network error - check internet connection`,
            0,
            'NETWORK_ERROR',
            error.message,
            operation,
            url
        );
    }

    return createApiError(
        `${operation} failed: ${error.message || 'Unknown error'}`,
        0,
        'UNKNOWN_ERROR',
        {
            name: error.name,
            message: error.message,
            stack: error.stack,
        },
        operation,
        url
    );
}
