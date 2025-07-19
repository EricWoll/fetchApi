/**
 * Universal Stream Handler
 * A comprehensive TypeScript class for handling streaming data
 * Compatible with HTML, React, Vue, Angular, and other frameworks
 */

// Types and Interfaces
export interface StreamConfig {
    url: string;
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH';
    headers?: Record<string, string>;
    body?: any;
    reconnectAttempts?: number;
    reconnectDelay?: number;
    timeout?: number;
    credentials?: RequestCredentials;
}

export interface StreamChunk {
    data: string;
    timestamp: number;
    id?: string;
    event?: string;
}

export interface StreamStats {
    bytesReceived: number;
    chunksReceived: number;
    startTime: number;
    duration: number;
    reconnectCount: number;
}

export type StreamEventType =
    | 'open'
    | 'data'
    | 'error'
    | 'close'
    | 'reconnect'
    | 'timeout'
    | 'progress'
    | 'complete';

export type StreamEventHandler = (data: any) => void;

export class StreamHandler {
    private config: StreamConfig;
    private controller: AbortController | null = null;
    private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
    private eventSource: EventSource | null = null;
    private webSocket: WebSocket | null = null;
    private eventListeners: Map<StreamEventType, Set<StreamEventHandler>> =
        new Map();
    private reconnectTimeoutId: number | null = null;
    private stats: StreamStats = {
        bytesReceived: 0,
        chunksReceived: 0,
        startTime: 0,
        duration: 0,
        reconnectCount: 0,
    };
    private isActive = false;
    private streamType: 'fetch' | 'sse' | 'websocket' = 'fetch';
    private decoder = new TextDecoder();

    constructor(config: StreamConfig) {
        this.config = {
            method: 'POST',
            reconnectAttempts: 3,
            reconnectDelay: 1000,
            timeout: 30000,
            credentials: 'same-origin',
            ...config,
        };
        this.initializeEventListeners();
    }

    private initializeEventListeners(): void {
        const eventTypes: StreamEventType[] = [
            'open',
            'data',
            'error',
            'close',
            'reconnect',
            'timeout',
            'progress',
            'complete',
        ];
        eventTypes.forEach((type) => {
            this.eventListeners.set(type, new Set());
        });
    }

    // Event Management
    on(event: StreamEventType, handler: StreamEventHandler): void {
        const handlers = this.eventListeners.get(event);
        if (handlers) {
            handlers.add(handler);
        }
    }

    off(event: StreamEventType, handler: StreamEventHandler): void {
        const handlers = this.eventListeners.get(event);
        if (handlers) {
            handlers.delete(handler);
        }
    }

    private emit(event: StreamEventType, data: any = null): void {
        const handlers = this.eventListeners.get(event);
        if (handlers) {
            handlers.forEach((handler) => {
                try {
                    handler(data);
                } catch (error) {
                    console.error(`Error in ${event} handler:`, error);
                }
            });
        }
    }

    // Stream Type Detection
    private determineStreamType(): 'fetch' | 'sse' | 'websocket' {
        const url = this.config.url.toLowerCase();
        if (url.startsWith('ws://') || url.startsWith('wss://')) {
            return 'websocket';
        }
        if (this.config.method === 'GET' && !this.config.body) {
            return 'sse';
        }
        return 'fetch';
    }

    // Fetch Stream Implementation
    private async startFetchStream(): Promise<void> {
        this.controller = new AbortController();

        const timeoutId = setTimeout(() => {
            this.controller?.abort();
            this.emit('timeout');
        }, this.config.timeout);

        try {
            const response = await fetch(this.config.url, {
                method: this.config.method,
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'text/event-stream, application/json, text/plain',
                    ...this.config.headers,
                },
                body: this.config.body
                    ? JSON.stringify(this.config.body)
                    : undefined,
                credentials: this.config.credentials,
                signal: this.controller.signal,
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(
                    `HTTP ${response.status}: ${response.statusText}`
                );
            }

            if (!response.body) {
                throw new Error('No response body available');
            }

            this.reader = response.body.getReader();
            this.emit('open', {
                status: response.status,
                headers: response.headers,
            });

            await this.processFetchStream();
        } catch (error) {
            clearTimeout(timeoutId);
            if (!this.controller?.signal.aborted) {
                this.handleError(error);
            }
        }
    }

    private async processFetchStream(): Promise<void> {
        if (!this.reader) return;

        try {
            while (this.isActive) {
                const { done, value } = await this.reader.read();

                if (done) {
                    this.emit('complete');
                    break;
                }

                if (value) {
                    this.stats.bytesReceived += value.length;
                    this.stats.chunksReceived++;

                    const text = this.decoder.decode(value, { stream: true });
                    const chunk: StreamChunk = {
                        data: text,
                        timestamp: Date.now(),
                    };

                    this.emit('data', chunk);
                    this.emit('progress', {
                        ...this.stats,
                        duration: Date.now() - this.stats.startTime,
                    });
                }
            }
        } catch (error) {
            if (this.isActive) {
                this.handleError(error);
            }
        }
    }

    // Server-Sent Events Implementation
    private startSSEStream(): void {
        this.eventSource = new EventSource(this.config.url, {
            withCredentials: this.config.credentials === 'include',
        });

        this.eventSource.onopen = () => {
            this.emit('open');
        };

        this.eventSource.onmessage = (event) => {
            this.stats.chunksReceived++;
            this.stats.bytesReceived += event.data.length;

            const chunk: StreamChunk = {
                data: event.data,
                timestamp: Date.now(),
                id: event.lastEventId,
                event: event.type,
            };

            this.emit('data', chunk);
            this.emit('progress', {
                ...this.stats,
                duration: Date.now() - this.stats.startTime,
            });
        };

        this.eventSource.onerror = (error) => {
            this.handleError(error);
        };
    }

    // WebSocket Implementation
    private startWebSocketStream(): void {
        this.webSocket = new WebSocket(this.config.url);

        this.webSocket.onopen = () => {
            this.emit('open');

            // Send initial data if provided
            if (this.config.body) {
                this.webSocket?.send(JSON.stringify(this.config.body));
            }
        };

        this.webSocket.onmessage = (event) => {
            this.stats.chunksReceived++;
            this.stats.bytesReceived += event.data.length;

            const chunk: StreamChunk = {
                data: event.data,
                timestamp: Date.now(),
            };

            this.emit('data', chunk);
            this.emit('progress', {
                ...this.stats,
                duration: Date.now() - this.stats.startTime,
            });
        };

        this.webSocket.onerror = (error) => {
            this.handleError(error);
        };

        this.webSocket.onclose = (event) => {
            if (this.isActive && event.code !== 1000) {
                this.attemptReconnect();
            } else {
                this.emit('close', { code: event.code, reason: event.reason });
            }
        };
    }

    // Error Handling and Reconnection
    private handleError(error: any): void {
        console.error('Stream error:', error);
        this.emit('error', error);

        if (
            this.isActive &&
            this.stats.reconnectCount < (this.config.reconnectAttempts || 3)
        ) {
            this.attemptReconnect();
        } else {
            this.stop();
        }
    }

    private attemptReconnect(): void {
        if (!this.isActive) return;

        this.stats.reconnectCount++;
        this.emit('reconnect', { attempt: this.stats.reconnectCount });

        this.cleanup();

        this.reconnectTimeoutId = window.setTimeout(() => {
            if (this.isActive) {
                this.startStream();
            }
        }, this.config.reconnectDelay);
    }

    // Public Methods
    async start(): Promise<void> {
        if (this.isActive) return;

        this.isActive = true;
        this.stats = {
            bytesReceived: 0,
            chunksReceived: 0,
            startTime: Date.now(),
            duration: 0,
            reconnectCount: 0,
        };

        this.streamType = this.determineStreamType();
        await this.startStream();
    }

    private async startStream(): Promise<void> {
        switch (this.streamType) {
            case 'fetch':
                await this.startFetchStream();
                break;
            case 'sse':
                this.startSSEStream();
                break;
            case 'websocket':
                this.startWebSocketStream();
                break;
        }
    }

    stop(): void {
        this.isActive = false;
        this.cleanup();
        this.emit('close');
    }

    private cleanup(): void {
        if (this.controller) {
            this.controller.abort();
            this.controller = null;
        }

        if (this.reader) {
            this.reader.cancel();
            this.reader = null;
        }

        if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
        }

        if (this.webSocket) {
            this.webSocket.close(1000, 'Stream stopped');
            this.webSocket = null;
        }

        if (this.reconnectTimeoutId) {
            clearTimeout(this.reconnectTimeoutId);
            this.reconnectTimeoutId = null;
        }
    }

    // WebSocket specific methods
    send(data: any): void {
        if (this.webSocket && this.webSocket.readyState === WebSocket.OPEN) {
            this.webSocket.send(
                typeof data === 'string' ? data : JSON.stringify(data)
            );
        } else {
            throw new Error('WebSocket is not connected');
        }
    }

    // Utility Methods
    getStats(): StreamStats {
        return {
            ...this.stats,
            duration: this.isActive
                ? Date.now() - this.stats.startTime
                : this.stats.duration,
        };
    }

    isConnected(): boolean {
        return this.isActive;
    }

    getStreamType(): 'fetch' | 'sse' | 'websocket' {
        return this.streamType;
    }

    // Promise-based convenience method
    async collect(): Promise<StreamChunk[]> {
        return new Promise((resolve, reject) => {
            const chunks: StreamChunk[] = [];

            this.on('data', (chunk: StreamChunk) => {
                chunks.push(chunk);
            });

            this.on('complete', () => {
                resolve(chunks);
            });

            this.on('error', (error) => {
                reject(error);
            });

            this.start().catch(reject);
        });
    }

    // Async iterator support
    async *[Symbol.asyncIterator](): AsyncIterator<StreamChunk> {
        const chunks: StreamChunk[] = [];
        let resolve: ((value: StreamChunk | null) => void) | null = null;
        let isComplete = false;

        this.on('data', (chunk: StreamChunk) => {
            if (resolve) {
                resolve(chunk);
                resolve = null;
            } else {
                chunks.push(chunk);
            }
        });

        this.on('complete', () => {
            isComplete = true;
            if (resolve) {
                resolve(null);
                resolve = null;
            }
        });

        this.on('error', () => {
            isComplete = true;
            if (resolve) {
                resolve(null);
                resolve = null;
            }
        });

        await this.start();

        while (!isComplete) {
            if (chunks.length > 0) {
                yield chunks.shift()!;
            } else {
                const chunk = await new Promise<StreamChunk | null>((r) => {
                    resolve = r;
                });
                if (chunk === null) break;
                yield chunk;
            }
        }
    }

    // Cleanup on destruction
    destroy(): void {
        this.stop();
        this.eventListeners.clear();
    }
}

// Convenience factory functions
export function createFetchStream(
    url: string,
    config?: Partial<StreamConfig>
): StreamHandler {
    return new StreamHandler({ url, ...config });
}

export function createSSEStream(
    url: string,
    config?: Partial<StreamConfig>
): StreamHandler {
    return new StreamHandler({ url, method: 'GET', ...config });
}

export function createWebSocketStream(
    url: string,
    config?: Partial<StreamConfig>
): StreamHandler {
    return new StreamHandler({ url, ...config });
}

// Default export
export default StreamHandler;
