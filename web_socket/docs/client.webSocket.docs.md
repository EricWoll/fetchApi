# WebSocket Client Documentation

A comprehensive TypeScript WebSocket client with automatic reconnection, message queuing, heartbeat support, and event-driven architecture.

## Table of Contents

-   [Overview](#overview)
-   [Installation & Usage](#installation--usage)
-   [Configuration](#configuration)
-   [Interfaces & Types](#interfaces--types)
    -   [WebSocketClientOptions](#websocketclientoptions)
    -   [QueuedMessage](#queuedmessage)
    -   [WSMessageEvent](#wsmessageevent)
    -   [ConnectionStatus](#connectionstatus)
    -   [Event Types](#event-types)
-   [Class: WebSocketClient](#class-websocketclient)
    -   [Constructor](#constructor)
    -   [Connection Methods](#connection-methods)
    -   [Messaging Methods](#messaging-methods)
    -   [Event System](#event-system)
    -   [Status & Queue Management](#status--queue-management)
-   [Event Reference](#event-reference)
-   [Error Handling](#error-handling)
-   [Best Practices](#best-practices)
-   [Examples](#examples)

## Overview

The WebSocketClient class provides a robust WebSocket implementation with enterprise-grade features:

-   **Automatic Reconnection**: Configurable retry attempts with exponential backoff
-   **Message Queuing**: Messages sent while disconnected are queued and sent upon reconnection
-   **Heartbeat Support**: Keep connections alive with periodic ping messages
-   **Type Safety**: Full TypeScript support with proper type definitions
-   **Event-Driven**: Clean event system for handling connection lifecycle
-   **Debug Support**: Optional logging for development and troubleshooting

## Installation & Usage

```typescript
import WebSocketClient from './WebSocketClient';

// Basic usage
const client = new WebSocketClient({
    url: 'ws://localhost:8080',
    debug: true,
});

// Advanced configuration
const client = new WebSocketClient({
    url: 'wss://api.example.com/ws',
    protocols: ['chat', 'notifications'],
    reconnectAttempts: 5,
    reconnectDelay: 2000,
    timeout: 10000,
    heartbeatInterval: 30000,
    debug: false,
});
```

## Configuration

### WebSocketClientOptions

Configure the WebSocket client behavior through the options object:

| Option              | Type                 | Default     | Description                           |
| ------------------- | -------------------- | ----------- | ------------------------------------- |
| `url`               | `string`             | `''`        | WebSocket server URL                  |
| `protocols`         | `string \| string[]` | `undefined` | WebSocket subprotocols                |
| `reconnectAttempts` | `number`             | `3`         | Maximum reconnection attempts         |
| `reconnectDelay`    | `number`             | `1000`      | Base delay between reconnections (ms) |
| `timeout`           | `number`             | `30000`     | Connection timeout (ms)               |
| `heartbeatInterval` | `number`             | `30000`     | Heartbeat interval (ms), 0 to disable |
| `debug`             | `boolean`            | `false`     | Enable debug logging                  |

## Interfaces & Types

### WebSocketClientOptions

```typescript
export interface WebSocketClientOptions {
    url?: string;
    protocols?: string | string[];
    reconnectAttempts?: number;
    reconnectDelay?: number;
    timeout?: number;
    heartbeatInterval?: number;
    debug?: boolean;
}
```

### QueuedMessage

Represents a message in the send queue:

```typescript
export interface QueuedMessage {
    data: any;
    timestamp: number;
    id: string;
    [key: string]: any;
}
```

-   `data`: The message payload
-   `timestamp`: When the message was queued
-   `id`: Unique message identifier
-   Additional properties can be added as needed

### WSMessageEvent

Enhanced message event with parsed data:

```typescript
export interface WSMessageEvent {
    data: any;
    raw: string;
    timestamp: number;
}
```

-   `data`: Parsed message data (JSON parsed if possible, otherwise raw)
-   `raw`: Original message string
-   `timestamp`: When the message was received

### ConnectionStatus

Current connection state information:

```typescript
export interface ConnectionStatus {
    isConnected: boolean;
    isConnecting: boolean;
    currentAttempt: number;
    queuedMessages: number;
    readyState: number;
}
```

### Event Types

```typescript
export type EventType =
    | 'connect'
    | 'disconnect'
    | 'message'
    | 'error'
    | 'reconnect'
    | 'queuedMessage';
```

## Class: WebSocketClient

### Constructor

```typescript
constructor(options: WebSocketClientOptions = {})
```

Creates a new WebSocket client instance. If a URL is provided in options, automatically attempts to connect.

**Parameters:**

-   `options`: Configuration object (optional)

**Example:**

```typescript
const client = new WebSocketClient({
    url: 'ws://localhost:8080',
    reconnectAttempts: 5,
    debug: true,
});
```

### Connection Methods

#### connect(url?: string): Promise<boolean>

Establishes a WebSocket connection.

**Parameters:**

-   `url` (optional): WebSocket server URL. If not provided, uses the URL from constructor options.

**Returns:** Promise that resolves to `true` if connection succeeds, `false` otherwise.

**Example:**

```typescript
try {
    const success = await client.connect('ws://localhost:8080');
    if (success) {
        console.log('Connected successfully');
    }
} catch (error) {
    console.error('Connection failed:', error);
}
```

#### disconnect(code?: number, reason?: string): void

Closes the WebSocket connection.

**Parameters:**

-   `code` (optional): Close code (default: 1000)
-   `reason` (optional): Close reason (default: 'Client disconnected')

**Example:**

```typescript
client.disconnect(1000, 'User logged out');
```

#### reconnect(): Promise<boolean>

Manually triggers a reconnection attempt.

**Returns:** Promise that resolves to `true` if reconnection will be attempted, `false` if max attempts reached.

**Example:**

```typescript
const willReconnect = await client.reconnect();
if (!willReconnect) {
    console.log('Max reconnection attempts reached');
}
```

### Messaging Methods

#### send(data: any, options?: Partial<QueuedMessage>): boolean

Sends a message through the WebSocket connection. If disconnected, queues the message for later delivery.

**Parameters:**

-   `data`: Message data (any type)
-   `options` (optional): Additional message properties

**Returns:** `true` if sent immediately, `false` if queued

**Example:**

```typescript
// Send simple message
client.send('Hello Server');

// Send JSON data
client.send({ type: 'chat', message: 'Hello' });

// Send with custom options
client.send('Important message', { priority: 'high' });
```

#### sendJSON(obj: object): boolean

Convenience method to send JSON data.

**Parameters:**

-   `obj`: Object to stringify and send

**Returns:** `true` if sent immediately, `false` if queued

**Example:**

```typescript
client.sendJSON({
    action: 'subscribe',
    channel: 'notifications',
});
```

### Event System

The client uses a type-safe event system for handling connection lifecycle events.

#### on(event: EventType, handler: EventHandler): this

Registers an event handler.

**Parameters:**

-   `event`: Event type to listen for
-   `handler`: Function to call when event occurs

**Returns:** The client instance (for method chaining)

**Example:**

```typescript
client
    .on('connect', (event) => {
        console.log('Connected to server');
    })
    .on('message', (messageEvent) => {
        console.log('Received:', messageEvent.data);
    })
    .on('disconnect', (closeEvent) => {
        console.log('Disconnected:', closeEvent.reason);
    });
```

#### off(event: EventType, handler: EventHandler): this

Removes an event handler.

**Parameters:**

-   `event`: Event type
-   `handler`: Handler function to remove

**Returns:** The client instance

**Example:**

```typescript
const messageHandler = (msg) => console.log(msg);
client.on('message', messageHandler);
// Later...
client.off('message', messageHandler);
```

### Status & Queue Management

#### getStatus(): ConnectionStatus

Returns current connection status information.

**Example:**

```typescript
const status = client.getStatus();
console.log('Connected:', status.isConnected);
console.log('Queued messages:', status.queuedMessages);
console.log('WebSocket state:', status.readyState);
```

#### clearQueue(): void

Clears all queued messages.

**Example:**

```typescript
client.clearQueue();
```

#### getQueue(): QueuedMessage[]

Returns a copy of the current message queue.

**Example:**

```typescript
const queue = client.getQueue();
console.log(`${queue.length} messages queued`);
```

## Event Reference

### connect

Fired when WebSocket connection is established.

**Handler signature:** `(event: Event, client: WebSocketClient) => void`

### disconnect

Fired when WebSocket connection is closed.

**Handler signature:** `(closeEvent: CloseEvent, client: WebSocketClient) => void`

### message

Fired when a message is received from the server.

**Handler signature:** `(messageEvent: WSMessageEvent, client: WebSocketClient) => void`

### error

Fired when an error occurs.

**Handler signature:** `(error: Event | Error, client: WebSocketClient) => void`

### reconnect

Fired when a reconnection attempt succeeds.

**Handler signature:** `(attemptNumber: number, client: WebSocketClient) => void`

### queuedMessage

Fired when a message is queued (sent while disconnected).

**Handler signature:** `(queuedMessage: QueuedMessage, client: WebSocketClient) => void`

## Error Handling

The client handles various error scenarios:

1. **Connection Timeouts**: Configurable timeout for initial connections
2. **Send Failures**: Automatic queuing when send fails
3. **Unexpected Disconnections**: Automatic reconnection with exponential backoff
4. **Event Handler Errors**: Isolated error handling prevents one bad handler from affecting others

**Example error handling:**

```typescript
client.on('error', (error) => {
    console.error('WebSocket error:', error);
    // Handle error appropriately
});

client.on('disconnect', (closeEvent) => {
    if (closeEvent.code !== 1000) {
        console.warn('Unexpected disconnection:', closeEvent.reason);
    }
});
```

## Best Practices

### Connection Management

```typescript
// Wait for connection before sending critical messages
await client.connect();
client.send({ type: 'authenticate', token: userToken });
```

### Event Handler Management

```typescript
// Use arrow functions to maintain context
client.on('message', (msg) => {
  this.handleMessage(msg.data);
});

// Clean up handlers when component unmounts
componentWillUnmount() {
  client.off('message', this.handleMessage);
}
```

### Message Queuing

```typescript
// Check if message was queued
const wasSent = client.send(importantMessage);
if (!wasSent) {
    // Message was queued, inform user
    showNotification('Message will be sent when reconnected');
}
```

### Heartbeat Configuration

```typescript
// Adjust heartbeat based on your server requirements
const client = new WebSocketClient({
    url: 'ws://localhost:8080',
    heartbeatInterval: 30000, // 30 seconds
});
```

## Examples

### Basic Chat Client

```typescript
const chatClient = new WebSocketClient({
    url: 'wss://chat.example.com/ws',
    debug: true,
});

chatClient
    .on('connect', () => {
        console.log('Connected to chat server');
        // Send authentication
        chatClient.sendJSON({
            type: 'auth',
            token: localStorage.getItem('authToken'),
        });
    })
    .on('message', (messageEvent) => {
        const message = messageEvent.data;
        if (message.type === 'chat') {
            displayMessage(message.user, message.text);
        }
    })
    .on('disconnect', () => {
        console.log('Disconnected from chat server');
    });

// Send a chat message
function sendMessage(text) {
    chatClient.sendJSON({
        type: 'chat',
        text: text,
        timestamp: Date.now(),
    });
}
```

### Real-time Data Monitoring

```typescript
const dataClient = new WebSocketClient({
    url: 'wss://api.example.com/data-stream',
    reconnectAttempts: 10,
    reconnectDelay: 5000,
    heartbeatInterval: 60000,
});

dataClient
    .on('connect', () => {
        // Subscribe to data streams
        dataClient.sendJSON({
            action: 'subscribe',
            streams: ['metrics', 'alerts'],
        });
    })
    .on('message', (messageEvent) => {
        const data = messageEvent.data;
        switch (data.stream) {
            case 'metrics':
                updateMetricsDashboard(data.payload);
                break;
            case 'alerts':
                showAlert(data.payload);
                break;
        }
    })
    .on('reconnect', (attemptNumber) => {
        console.log(`Reconnected after ${attemptNumber} attempts`);
    });
```

### File Transfer with Progress

```typescript
const fileClient = new WebSocketClient({
    url: 'ws://localhost:8080/upload',
});

fileClient.on('message', (messageEvent) => {
    const response = messageEvent.data;
    if (response.type === 'upload_progress') {
        updateProgressBar(response.percent);
    } else if (response.type === 'upload_complete') {
        console.log('File uploaded successfully');
    }
});

// Upload file in chunks
function uploadFile(file) {
    const chunkSize = 64 * 1024; // 64KB chunks
    let offset = 0;

    function sendNextChunk() {
        const chunk = file.slice(offset, offset + chunkSize);
        const reader = new FileReader();

        reader.onload = (e) => {
            fileClient.sendJSON({
                type: 'file_chunk',
                data: e.target.result,
                offset: offset,
                total: file.size,
                filename: file.name,
            });

            offset += chunkSize;
            if (offset < file.size) {
                sendNextChunk();
            }
        };

        reader.readAsDataURL(chunk);
    }

    sendNextChunk();
}
```
