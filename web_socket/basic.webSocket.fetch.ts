import { WebSocketOptions, WebSocketResult } from './types/types.webSocket';
import { createApiError } from '../utils/helpers.fetch.utils';

/**
 * -- WebSocket Request Function --
 *
 * Establishes a WebSocket connection to the specified URL with optional protocols.
 * Returns a promise that resolves to a WebSocketResult containing the connection or error.
 */
async function apiWebSocket({
    url,
    protocols,
    operation = 'WebSocket connection',
    timeout = 30000,
    reconnectAttempts = 3,
    reconnectDelay = 1000,
}: WebSocketOptions): Promise<WebSocketResult> {
    const startTime = Date.now();

    const result: WebSocketResult = {
        connection: null,
        isConnected: false,
        isConnecting: true,
        error: null,
        errors: [],
        metadata: {
            operation,
            url,
            duration: 0,
            timestamp: new Date().toISOString(),
            method: 'WEBSOCKET',
        },
        send: () => {},
        close: () => {},
    };

    let attempts = 0;
    let ws: WebSocket | null = null;

    const connect = (): Promise<WebSocket> => {
        return new Promise((resolve, reject) => {
            attempts++;

            try {
                ws = new WebSocket(url, protocols);

                const timeoutId = setTimeout(() => {
                    ws?.close();
                    reject(
                        new Error(
                            `WebSocket connection timeout after ${timeout}ms`
                        )
                    );
                }, timeout);

                ws.onopen = () => {
                    clearTimeout(timeoutId);
                    result.isConnected = true;
                    result.isConnecting = false;
                    result.metadata.duration = Date.now() - startTime;
                    resolve(ws!);
                };

                ws.onerror = (event) => {
                    clearTimeout(timeoutId);
                    reject(new Error(`WebSocket connection error: ${event}`));
                };

                ws.onclose = (event) => {
                    clearTimeout(timeoutId);
                    result.isConnected = false;
                    result.isConnecting = false;

                    if (event.code !== 1000 && attempts < reconnectAttempts) {
                        setTimeout(() => {
                            connect().then(resolve).catch(reject);
                        }, reconnectDelay * attempts);
                    } else if (event.code !== 1000) {
                        reject(
                            new Error(
                                `WebSocket closed with code ${event.code}: ${event.reason}`
                            )
                        );
                    }
                };
            } catch (error) {
                reject(error);
            }
        });
    };

    try {
        ws = await connect();
        result.connection = ws;
        result.isConnecting = false;
        result.metadata.duration = Date.now() - startTime;

        // Set up helper methods
        result.send = (data: string | ArrayBuffer | Blob | ArrayBufferView) => {
            if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(data);
            } else {
                const apiError = createApiError(
                    'Cannot send message: WebSocket is not connected',
                    0,
                    'NOT_CONNECTED',
                    null,
                    operation,
                    url
                );
                result.errors.push(apiError);
            }
        };

        result.close = (code?: number, reason?: string) => {
            if (ws) {
                ws.close(code, reason);
            }
        };

        return result;
    } catch (error: any) {
        result.isConnecting = false;
        result.metadata.duration = Date.now() - startTime;

        const apiError = createApiError(
            `${operation} failed: ${error.message}`,
            0,
            'CONNECTION_ERROR',
            error,
            operation,
            url
        );

        result.error = apiError;
        result.errors.push(apiError);

        return result;
    }
}
