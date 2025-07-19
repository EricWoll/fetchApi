import { buildQueryString, createApiError } from '../utils/helpers.fetch.utils';
import { SSEOptions, SSEResult } from './types/types.sse';

/**
 * -- Server-Sent Events (SSE) Function --
 *
 * Establishes a connection to the specified URL for server-sent events.
 * Returns a promise that resolves to an SSEResult containing the EventSource and connection state.
 */
async function apiSSE({
    url,
    urlQueryParams,
    requestHeaders,
    operation = 'Server-Sent Events',
    timeout = 30000,
    withCredentials = false,
}: SSEOptions): Promise<SSEResult> {
    const startTime = Date.now();
    const fullUrl = `${url}${
        urlQueryParams ? '?' + buildQueryString(urlQueryParams) : ''
    }`;

    const result: SSEResult = {
        eventSource: null,
        isConnected: false,
        isConnecting: true,
        error: null,
        errors: [],
        metadata: {
            operation,
            url: fullUrl,
            duration: 0,
            timestamp: new Date().toISOString(),
            method: 'SSE',
        },
        addEventListener: () => {},
        removeEventListener: () => {},
        close: () => {},
    };

    try {
        const eventSource = new EventSource(fullUrl, {
            withCredentials,
        });

        result.eventSource = eventSource;
        result.isConnecting = false;

        // Set up connection state handlers
        eventSource.onopen = () => {
            result.isConnected = true;
            result.metadata.duration = Date.now() - startTime;
        };

        eventSource.onerror = (event) => {
            result.isConnected = false;

            const apiError = createApiError(
                `${operation} error: Connection failed`,
                0,
                'SSE_ERROR',
                event,
                operation,
                fullUrl
            );

            result.errors.push(apiError);
            if (!result.error) {
                result.error = apiError;
            }
        };

        // Set up helper methods
        result.addEventListener = (type: string, listener: EventListener) => {
            if (eventSource) {
                eventSource.addEventListener(type, listener);
            }
        };

        result.removeEventListener = (
            type: string,
            listener: EventListener
        ) => {
            if (eventSource) {
                eventSource.removeEventListener(type, listener);
            }
        };

        result.close = () => {
            if (eventSource) {
                eventSource.close();
                result.isConnected = false;
            }
        };

        // Set up timeout
        setTimeout(() => {
            if (result.isConnecting) {
                eventSource.close();
                const apiError = createApiError(
                    `${operation} timeout: Connection timeout after ${timeout}ms`,
                    0,
                    'TIMEOUT',
                    { timeout },
                    operation,
                    fullUrl
                );
                result.error = apiError;
                result.errors.push(apiError);
                result.isConnecting = false;
            }
        }, timeout);

        return result;
    } catch (error: any) {
        result.isConnecting = false;
        result.metadata.duration = Date.now() - startTime;

        const apiError = createApiError(
            `${operation} failed: ${error.message}`,
            0,
            'SSE_ERROR',
            error,
            operation,
            fullUrl
        );

        result.error = apiError;
        result.errors.push(apiError);

        return result;
    }
}
