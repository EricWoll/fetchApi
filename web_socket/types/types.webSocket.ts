import { ApiError, ApiMetadata } from '../../fetch.types';
import WebSocketClient from '../client.webSocket.fetch';

export interface WebSocketClientOptions {
    url?: string;
    protocols?: string | string[];
    reconnectAttempts?: number;
    reconnectDelay?: number;
    timeout?: number;
    heartbeatInterval?: number;
    debug?: boolean;
}

export interface QueuedMessage {
    data: any;
    timestamp: number;
    id: string;
    [key: string]: any;
}

// Renamed to avoid conflict with DOM MessageEvent
export interface WSMessageEvent {
    data: any;
    raw: string;
    timestamp: number;
}

export interface ConnectionStatus {
    isConnected: boolean;
    isConnecting: boolean;
    currentAttempt: number;
    queuedMessages: number;
    readyState: number;
}

export type EventHandler<T = any> = (data: T, client: WebSocketClient) => void;

// Event handlers interface - each event type has an array of handlers
export interface EventHandlers {
    connect: EventHandler<Event>[];
    disconnect: EventHandler<CloseEvent>[];
    message: EventHandler<WSMessageEvent>[];
    error: EventHandler<Event | Error>[];
    reconnect: EventHandler<number>[];
    queuedMessage: EventHandler<QueuedMessage>[];
}

export type EventType = keyof EventHandlers;

// WebSocket interfaces
export interface WebSocketOptions {
    url: string;
    protocols?: string | string[];
    operation?: string;
    timeout?: number;
    reconnectAttempts?: number;
    reconnectDelay?: number;
}

export interface WebSocketResult {
    connection: WebSocket | null;
    isConnected: boolean;
    isConnecting: boolean;
    error: ApiError | null;
    errors: ApiError[];
    metadata: ApiMetadata;
    send: (data: string | ArrayBuffer | Blob | ArrayBufferView) => void;
    close: (code?: number, reason?: string) => void;
}
