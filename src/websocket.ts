import { apiError } from './internal.js';
import type { ApiError } from './types.js';

export type SocketData = string | ArrayBufferLike | Blob | ArrayBufferView;

export interface WebSocketClientOptions {
    url?: string;
    protocols?: string | string[];
    /** Consecutive failed reconnects allowed. Default 3. */
    reconnectAttempts?: number;
    /** First delay; doubles each time. Default 1000 ms. */
    reconnectDelay?: number;
    /** Default 30000 ms. */
    maxReconnectDelay?: number;
    /** Connection timeout. Default 30000 ms. */
    timeout?: number;
    /** Sends `{"type":"heartbeat"}` this often. Default 30000 ms; 0 disables. */
    heartbeatInterval?: number;
    /** Messages held while offline; the oldest is dropped when full. Default 100. */
    maxQueueSize?: number;
    debug?: boolean;
    /** For runtimes without a global WebSocket (Node < 22). */
    WebSocket?: typeof WebSocket;
}

export interface WSMessageEvent {
    /** Parsed JSON when possible, otherwise the raw payload. */
    data: unknown;
    raw: unknown;
}

export interface WebSocketEvents {
    connect: void;
    disconnect: { code: number; reason: string };
    message: WSMessageEvent;
    error: ApiError;
    reconnect: number;
}

export interface ConnectionStatus {
    isConnected: boolean;
    isConnecting: boolean;
    reconnectAttempt: number;
    queuedMessages: number;
}

type Handler<K extends keyof WebSocketEvents> = (event: WebSocketEvents[K]) => void;

export class WebSocketClient {
    private socket: WebSocket | null = null;
    private open = false;
    private attempt = 0;
    private url: string;
    private queue: SocketData[] = [];
    private handlers = new Map<keyof WebSocketEvents, Set<Handler<any>>>();
    private connectTimer?: ReturnType<typeof setTimeout>;
    private retryTimer?: ReturnType<typeof setTimeout>;
    private heartbeatTimer?: ReturnType<typeof setInterval>;
    private pending?: { promise: Promise<boolean>; resolve: (ok: boolean) => void };

    constructor(private readonly options: WebSocketClientOptions = {}) {
        this.url = options.url ?? '';
    }

    /** Resolves true once open, or false after all attempts fail. Never rejects. */
    connect(url?: string): Promise<boolean> {
        if (url && url !== this.url) {
            if (this.socket || this.pending) this.disconnect();
            this.url = url;
        }
        if (this.open) return Promise.resolve(true);
        if (this.pending) return this.pending.promise;

        let resolve!: (ok: boolean) => void;
        const promise = new Promise<boolean>((r) => (resolve = r));
        this.pending = { promise, resolve };
        this.attempt = 0;
        this.openSocket();
        return promise;
    }

    /** Stops reconnecting, drops queued messages and closes the socket. Listeners are kept. */
    disconnect(code = 1000, reason = 'Client disconnected'): void {
        const socket = this.detach();
        clearTimeout(this.retryTimer);
        this.retryTimer = undefined;
        this.queue = [];
        this.settle(false);
        if (socket) {
            try {
                socket.close(code, reason);
            } catch (error) {
                socket.close();
                this.report(`invalid close: ${String(error)}`);
            }
            this.emit('disconnect', { code, reason });
        }
    }

    /** `disconnect` plus removal of every listener. */
    destroy(): void {
        this.disconnect();
        this.handlers.clear();
    }

    /** Returns true if sent now, false if queued or rejected. */
    send(data: unknown): boolean {
        const payload =
            typeof data === 'string' ||
            data instanceof ArrayBuffer ||
            ArrayBuffer.isView(data) ||
            (typeof Blob !== 'undefined' && data instanceof Blob)
                ? (data as SocketData)
                : JSON.stringify(data);

        if (this.open && this.socket) {
            this.socket.send(payload as any);
            return true;
        }
        const max = this.options.maxQueueSize ?? 100;
        if (max > 0) {
            if (this.queue.length >= max) this.queue.shift();
            this.queue.push(payload);
        }
        return false;
    }

    sendJSON(value: unknown): boolean {
        return this.send(JSON.stringify(value));
    }

    on<K extends keyof WebSocketEvents>(event: K, handler: Handler<K>): this {
        let set = this.handlers.get(event);
        if (!set) this.handlers.set(event, (set = new Set()));
        set.add(handler);
        return this;
    }

    off<K extends keyof WebSocketEvents>(event: K, handler: Handler<K>): this {
        this.handlers.get(event)?.delete(handler);
        return this;
    }

    getStatus(): ConnectionStatus {
        return {
            isConnected: this.open,
            isConnecting: !this.open && !!this.pending,
            reconnectAttempt: this.attempt,
            queuedMessages: this.queue.length,
        };
    }

    private openSocket(): void {
        const Impl = this.options.WebSocket ?? globalThis.WebSocket;
        let socket: WebSocket;
        try {
            if (!this.url) throw new Error('no URL provided');
            socket = new Impl(this.url, this.options.protocols);
        } catch (error) {
            // bad URL or no implementation: retrying cannot help
            this.settle(false);
            this.report(error instanceof Error ? error.message : String(error));
            return;
        }
        this.socket = socket;
        this.connectTimer = setTimeout(
            () => this.lost(socket, 1006, 'connection timeout'),
            this.options.timeout ?? 30_000
        );

        socket.onopen = () => {
            if (socket !== this.socket) return;
            clearTimeout(this.connectTimer);
            const reconnected = this.attempt;
            this.open = true;
            this.attempt = 0;
            this.startHeartbeat();
            for (const payload of this.queue.splice(0)) socket.send(payload as any);
            this.settle(true);
            this.emit('connect', undefined);
            if (reconnected) this.emit('reconnect', reconnected);
        };
        socket.onmessage = ({ data: raw }) => {
            if (socket !== this.socket || !this.handlers.get('message')?.size) return;
            let data: unknown = raw;
            if (typeof raw === 'string') {
                try {
                    data = JSON.parse(raw);
                } catch {
                    // plain text
                }
            }
            this.emit('message', { data, raw });
        };
        socket.onclose = ({ code, reason }) => this.lost(socket, code, reason);
        socket.onerror = () => {
            if (socket !== this.socket) return;
            this.report('connection error');
            // some runtimes never follow a failed connect with `close`
            if (!this.open) this.lost(socket, 1006, 'connection failed');
        };
    }

    private detach(): WebSocket | null {
        const socket = this.socket;
        this.socket = null;
        this.open = false;
        clearTimeout(this.connectTimer);
        clearInterval(this.heartbeatTimer);
        if (socket) {
            socket.onopen = socket.onmessage = socket.onclose = null;
            // some implementations (the `ws` package) throw on close() during CONNECTING without a listener
            socket.onerror = () => {};
        }
        return socket;
    }

    private lost(socket: WebSocket, code: number, reason: string): void {
        if (socket !== this.socket) return;
        const wasOpen = this.open;
        this.detach();
        if (!wasOpen) socket.close();

        let resolve!: (ok: boolean) => void;
        this.pending ??= { promise: new Promise<boolean>((r) => (resolve = r)), resolve: (ok) => resolve(ok) };

        const retry = code !== 1000 && this.attempt < (this.options.reconnectAttempts ?? 3);
        if (retry) {
            const delay = Math.min(
                (this.options.reconnectDelay ?? 1000) * 2 ** this.attempt,
                this.options.maxReconnectDelay ?? 30_000
            );
            this.attempt++;
            this.retryTimer = setTimeout(() => this.openSocket(), delay);
        } else this.settle(false);

        this.emit('disconnect', { code, reason });
        if (!retry && code !== 1000) this.report('could not reconnect');
    }

    private settle(ok: boolean): void {
        const pending = this.pending;
        this.pending = undefined;
        pending?.resolve(ok);
    }

    private startHeartbeat(): void {
        const every = this.options.heartbeatInterval ?? 30_000;
        if (every > 0) {
            this.heartbeatTimer = setInterval(() => {
                if (this.open) this.socket?.send(JSON.stringify({ type: 'heartbeat', timestamp: Date.now() }));
            }, every);
        }
    }

    private report(message: string): void {
        this.emit('error', apiError('WEBSOCKET_ERROR', message, 'WebSocket', this.url));
    }

    private emit<K extends keyof WebSocketEvents>(event: K, value: WebSocketEvents[K]): void {
        if (this.options.debug) console.log('[WebSocketClient]', event);
        this.handlers.get(event)?.forEach((handler) => {
            try {
                handler(value);
            } catch (error) {
                console.error(`WebSocket ${event} handler failed:`, error);
            }
        });
    }
}

export default WebSocketClient;

export type WebSocketResult =
    | { success: true; connection: WebSocketClient; error: null }
    | { success: false; connection: null; error: ApiError };

/** Opens a connection and waits for it. Call `connection.destroy()` when finished. */
export async function apiWebSocket(
    options: WebSocketClientOptions & { url: string; operation?: string }
): Promise<WebSocketResult> {
    const client = new WebSocketClient({ heartbeatInterval: 0, ...options });
    if (await client.connect()) return { success: true, connection: client, error: null };
    client.destroy();
    return {
        success: false,
        connection: null,
        error: apiError('WEBSOCKET_ERROR', 'could not connect', options.operation ?? 'WebSocket connection', options.url),
    };
}
