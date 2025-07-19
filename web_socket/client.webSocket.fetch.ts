import {
    ConnectionStatus,
    EventHandler,
    EventHandlers,
    EventType,
    QueuedMessage,
    WebSocketClientOptions,
    WSMessageEvent,
} from './types/types.webSocket';

/**
 *  -- WebSocketClient class for managing WebSocket connections --
 *
 * This class provides methods for connecting, sending messages, handling events, and managing reconnections.
 * It supports automatic reconnection, message queuing, and heartbeat functionality.
 */
export default class WebSocketClient {
    private url: string;
    private protocols?: string | string[];
    private reconnectAttempts: number;
    private reconnectDelay: number;
    private timeout: number;
    private heartbeatInterval: number;
    private debug: boolean;

    // State
    private ws: WebSocket | null = null;
    private isConnected: boolean = false;
    private isConnecting: boolean = false;
    private currentAttempt: number = 0;
    private messageQueue: QueuedMessage[] = [];
    private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    // Event handlers - properly typed arrays
    private eventHandlers: EventHandlers = {
        connect: [],
        disconnect: [],
        message: [],
        error: [],
        reconnect: [],
        queuedMessage: [],
    };

    constructor(options: WebSocketClientOptions = {}) {
        this.url = options.url || '';
        this.protocols = options.protocols;
        this.reconnectAttempts = options.reconnectAttempts || 3;
        this.reconnectDelay = options.reconnectDelay || 1000;
        this.timeout = options.timeout || 30000;
        this.heartbeatInterval = options.heartbeatInterval || 30000;
        this.debug = options.debug || false;

        // Auto-connect if URL provided
        if (this.url) {
            this.connect();
        }
    }

    /**
     * Connect to WebSocket server
     */
    async connect(url?: string): Promise<boolean> {
        if (url) this.url = url;
        if (!this.url) {
            this.log('Error: No URL provided');
            return false;
        }

        if (this.isConnected || this.isConnecting) {
            this.log('Already connected or connecting');
            return true;
        }

        this.isConnecting = true;
        this.currentAttempt++;

        try {
            this.log(
                `Connecting to ${this.url} (attempt ${this.currentAttempt})`
            );

            this.ws = new WebSocket(this.url, this.protocols);

            // Set up event handlers
            this.ws.onopen = this.handleOpen.bind(this);
            this.ws.onmessage = this.handleMessage.bind(this);
            this.ws.onclose = this.handleClose.bind(this);
            this.ws.onerror = this.handleError.bind(this);

            // Wait for connection or timeout
            return new Promise<boolean>((resolve, reject) => {
                const timeoutId = setTimeout(() => {
                    this.ws?.close();
                    reject(
                        new Error(`Connection timeout after ${this.timeout}ms`)
                    );
                }, this.timeout);

                this.ws!.onopen = (event: Event) => {
                    clearTimeout(timeoutId);
                    this.handleOpen(event);
                    resolve(true);
                };

                this.ws!.onerror = (event: Event) => {
                    clearTimeout(timeoutId);
                    this.handleError(event);
                    reject(new Error('WebSocket connection failed'));
                };
            });
        } catch (error) {
            this.isConnecting = false;
            this.log('Connection error:', error);
            this.emit(
                'error',
                error instanceof Error ? error : new Error(String(error))
            );
            return false;
        }
    }

    /**
     * Send message (with queuing if disconnected)
     */
    send(data: any, options: Partial<QueuedMessage> = {}): boolean {
        const message: QueuedMessage = {
            data: data,
            timestamp: Date.now(),
            id: this.generateId(),
            ...options,
        };

        if (this.isConnected && this.ws?.readyState === WebSocket.OPEN) {
            try {
                this.ws.send(
                    typeof data === 'object' ? JSON.stringify(data) : data
                );
                this.log('Sent:', data);
                return true;
            } catch (error) {
                this.log('Send error:', error);
                this.emit(
                    'error',
                    error instanceof Error ? error : new Error(String(error))
                );
                return false;
            }
        } else {
            // Queue message if not connected
            this.messageQueue.push(message);
            this.log('Message queued:', data);
            this.emit('queuedMessage', message);
            return false;
        }
    }

    /**
     * Send JSON message
     */
    sendJSON(obj: object): boolean {
        return this.send(JSON.stringify(obj));
    }

    /**
     * Disconnect from WebSocket
     */
    disconnect(
        code: number = 1000,
        reason: string = 'Client disconnected'
    ): void {
        this.clearTimers();
        this.currentAttempt = 0;

        if (this.ws) {
            this.ws.close(code, reason);
            this.ws = null;
        }

        this.isConnected = false;
        this.isConnecting = false;
        this.log('Disconnected');
    }

    /**
     * Reconnect to WebSocket
     */
    async reconnect(): Promise<boolean> {
        if (this.currentAttempt >= this.reconnectAttempts) {
            this.log('Max reconnection attempts reached');
            this.emit('error', new Error('Max reconnection attempts reached'));
            return false;
        }

        this.disconnect();

        const delay =
            this.reconnectDelay * Math.pow(2, this.currentAttempt - 1);
        this.log(`Reconnecting in ${delay}ms...`);

        this.reconnectTimer = setTimeout(async () => {
            const success = await this.connect();
            if (success) {
                this.emit('reconnect', this.currentAttempt);
            }
        }, delay);

        return true;
    }

    /**
     * Event handler registration - using function overloads for type safety
     */
    on(event: 'connect', handler: EventHandler<Event>): this;
    on(event: 'disconnect', handler: EventHandler<CloseEvent>): this;
    on(event: 'message', handler: EventHandler<WSMessageEvent>): this;
    on(event: 'error', handler: EventHandler<Event | Error>): this;
    on(event: 'reconnect', handler: EventHandler<number>): this;
    on(event: 'queuedMessage', handler: EventHandler<QueuedMessage>): this;
    on(event: EventType, handler: EventHandler<any>): this {
        (this.eventHandlers[event] as EventHandler<any>[]).push(handler);
        return this;
    }

    /**
     * Remove event handler - using function overloads for type safety
     */
    off(event: 'connect', handler: EventHandler<Event>): this;
    off(event: 'disconnect', handler: EventHandler<CloseEvent>): this;
    off(event: 'message', handler: EventHandler<WSMessageEvent>): this;
    off(event: 'error', handler: EventHandler<Event | Error>): this;
    off(event: 'reconnect', handler: EventHandler<number>): this;
    off(event: 'queuedMessage', handler: EventHandler<QueuedMessage>): this;
    off(event: EventType, handler: EventHandler<any>): this {
        const handlers = this.eventHandlers[event] as EventHandler<any>[];
        const index = handlers.indexOf(handler);
        if (index > -1) {
            handlers.splice(index, 1);
        }
        return this;
    }

    /**
     * Emit event to all handlers - using function overloads for type safety
     */
    private emit(event: 'connect', data: Event): void;
    private emit(event: 'disconnect', data: CloseEvent): void;
    private emit(event: 'message', data: WSMessageEvent): void;
    private emit(event: 'error', data: Event | Error): void;
    private emit(event: 'reconnect', data: number): void;
    private emit(event: 'queuedMessage', data: QueuedMessage): void;
    private emit(event: EventType, data: any): void {
        const handlers = this.eventHandlers[event] as EventHandler<any>[];
        handlers.forEach((handler) => {
            try {
                handler(data, this);
            } catch (error) {
                this.log('Event handler error:', error);
            }
        });
    }

    /**
     * Get connection status
     */
    getStatus(): ConnectionStatus {
        return {
            isConnected: this.isConnected,
            isConnecting: this.isConnecting,
            currentAttempt: this.currentAttempt,
            queuedMessages: this.messageQueue.length,
            readyState: this.ws?.readyState || WebSocket.CLOSED,
        };
    }

    /**
     * Clear message queue
     */
    clearQueue(): void {
        this.messageQueue = [];
        this.log('Message queue cleared');
    }

    /**
     * Get queued messages
     */
    getQueue(): QueuedMessage[] {
        return [...this.messageQueue];
    }

    // === PRIVATE METHODS ===

    private handleOpen(event: Event): void {
        this.isConnected = true;
        this.isConnecting = false;
        this.currentAttempt = 0;

        this.log('Connected successfully');
        this.emit('connect', event);

        // Send queued messages
        this.flushMessageQueue();

        // Start heartbeat
        this.startHeartbeat();
    }

    private handleMessage(event: MessageEvent): void {
        this.log('Received:', event.data);

        let parsedData: any;
        try {
            parsedData = JSON.parse(event.data);
        } catch (e) {
            parsedData = event.data;
        }

        this.emit('message', {
            data: parsedData,
            raw: event.data,
            timestamp: Date.now(),
        });
    }

    private handleClose(event: CloseEvent): void {
        this.isConnected = false;
        this.isConnecting = false;
        this.clearTimers();

        this.log(`Connection closed: ${event.code} - ${event.reason}`);
        this.emit('disconnect', event);

        // Auto-reconnect if connection was unexpected
        if (
            event.code !== 1000 &&
            this.currentAttempt < this.reconnectAttempts
        ) {
            this.reconnect();
        }
    }

    private handleError(event: Event): void {
        this.log('WebSocket error:', event);
        this.emit('error', event);
    }

    private flushMessageQueue(): void {
        while (this.messageQueue.length > 0 && this.isConnected) {
            const message = this.messageQueue.shift();
            if (message) {
                this.send(message.data);
            }
        }
    }

    private startHeartbeat(): void {
        if (this.heartbeatInterval > 0) {
            this.heartbeatTimer = setInterval(() => {
                if (this.isConnected) {
                    this.send(
                        JSON.stringify({
                            type: 'heartbeat',
                            timestamp: Date.now(),
                        })
                    );
                }
            }, this.heartbeatInterval);
        }
    }

    private clearTimers(): void {
        if (this.heartbeatTimer) {
            clearInterval(this.heartbeatTimer);
            this.heartbeatTimer = null;
        }
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
    }

    private generateId(): string {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    private log(...args: any[]): void {
        if (this.debug) {
            console.log('[WebSocketClient]', ...args);
        }
    }
}
