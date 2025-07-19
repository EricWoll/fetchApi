# StreamHandler Documentation

A comprehensive TypeScript streaming class that provides full functionality for handling streaming data across different protocols (Fetch API, Server-Sent Events, WebSockets) and is compatible with HTML, React, Vue, Angular, and other JavaScript/TypeScript frameworks.

## Table of Contents

1. [Overview](#overview)
2. [Installation & Setup](#installation--setup)
3. [Quick Start](#quick-start)
4. [API Reference](#api-reference)
    - [StreamHandler Class](#streamhandler-class)
    - [Configuration Options](#configuration-options)
    - [Event System](#event-system)
    - [Stream Types](#stream-types)
5. [Methods](#methods)
    - [Core Methods](#core-methods)
    - [Event Management](#event-management)
    - [WebSocket Methods](#websocket-methods)
    - [Utility Methods](#utility-methods)
6. [Events](#events)
7. [Examples](#examples)
    - [Basic Fetch Stream](#basic-fetch-stream)
    - [Server-Sent Events](#server-sent-events)
    - [WebSocket Streaming](#websocket-streaming)
    - [Advanced Usage](#advanced-usage)
8. [Framework Integration](#framework-integration)
    - [React Integration](#react-integration)
    - [Vue Integration](#vue-integration)
    - [Angular Integration](#angular-integration)
    - [Vanilla HTML/JavaScript](#vanilla-htmljavascript)
9. [Error Handling](#error-handling)
10. [Performance Considerations](#performance-considerations)
11. [TypeScript Support](#typescript-support)
12. [Browser Compatibility](#browser-compatibility)
13. [Troubleshooting](#troubleshooting)

## Overview

The `StreamHandler` class provides a unified interface for handling different types of streaming data in web applications. It automatically detects the appropriate streaming protocol based on the URL and configuration, supports automatic reconnection, provides comprehensive error handling, and offers both event-driven and async iterator patterns.

### Key Features

-   **Multi-Protocol Support**: Fetch API streams, Server-Sent Events (SSE), and WebSockets
-   **Automatic Protocol Detection**: Intelligently selects the best streaming method
-   **Reconnection Logic**: Configurable automatic reconnection with exponential backoff
-   **Event-Driven Architecture**: Comprehensive event system for monitoring stream lifecycle
-   **Framework Agnostic**: Works with any JavaScript/TypeScript framework
-   **TypeScript First**: Full type safety with comprehensive interfaces
-   **Performance Monitoring**: Built-in statistics and progress tracking
-   **Memory Efficient**: Proper cleanup and resource management

## Installation & Setup

### As ES6 Module

```typescript
import { StreamHandler, StreamConfig } from './stream-handler';

// Or import specific factory functions
import {
    createFetchStream,
    createSSEStream,
    createWebSocketStream,
} from './stream-handler';
```

### In HTML (UMD Build)

```html
<script src="path/to/stream-handler.js"></script>
<script>
    const { StreamHandler, createFetchStream } = StreamHandlerLib;
</script>
```

### Node.js/Build Tools

```bash
# If published to npm
npm install stream-handler-universal

# Or include the TypeScript file directly in your project
```

## Quick Start

### Basic Streaming Example

```typescript
import { StreamHandler } from './stream-handler';

// Create a stream handler
const stream = new StreamHandler({
    url: 'https://api.example.com/stream',
    method: 'POST',
    body: { query: 'Hello, world!' },
});

// Listen for data
stream.on('data', (chunk) => {
    console.log('Received:', chunk.data);
});

// Handle errors
stream.on('error', (error) => {
    console.error('Stream error:', error);
});

// Start streaming
await stream.start();
```

### Using Factory Functions

```typescript
import {
    createFetchStream,
    createSSEStream,
    createWebSocketStream,
} from './stream-handler';

// Fetch stream
const fetchStream = createFetchStream('https://api.example.com/chat', {
    body: { message: 'Hello' },
});

// Server-Sent Events
const sseStream = createSSEStream('https://api.example.com/events');

// WebSocket
const wsStream = createWebSocketStream('wss://api.example.com/ws');
```

## API Reference

### StreamHandler Class

```typescript
class StreamHandler {
    constructor(config: StreamConfig);

    // Core methods
    start(): Promise<void>;
    stop(): void;
    destroy(): void;

    // Event management
    on(event: StreamEventType, handler: StreamEventHandler): void;
    off(event: StreamEventType, handler: StreamEventHandler): void;

    // WebSocket specific
    send(data: any): void;

    // Utilities
    getStats(): StreamStats;
    isConnected(): boolean;
    getStreamType(): 'fetch' | 'sse' | 'websocket';
    collect(): Promise<StreamChunk[]>;

    // Async iteration support
    [Symbol.asyncIterator](): AsyncIterator<StreamChunk>;
}
```

### Configuration Options

```typescript
interface StreamConfig {
    url: string; // Stream endpoint URL
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH'; // HTTP method (default: 'POST')
    headers?: Record<string, string>; // Additional headers
    body?: any; // Request body for POST/PUT/PATCH
    reconnectAttempts?: number; // Max reconnection attempts (default: 3)
    reconnectDelay?: number; // Delay between reconnects in ms (default: 1000)
    timeout?: number; // Request timeout in ms (default: 30000)
    credentials?: RequestCredentials; // CORS credentials (default: 'same-origin')
}
```

### Event System

```typescript
type StreamEventType =
    | 'open' // Connection established
    | 'data' // Data chunk received
    | 'error' // Error occurred
    | 'close' // Connection closed
    | 'reconnect' // Reconnection attempt
    | 'timeout' // Request timeout
    | 'progress' // Progress update
    | 'complete'; // Stream completed

type StreamEventHandler = (data: any) => void;
```

### Stream Types

The class automatically detects the appropriate streaming protocol:

-   **Fetch Stream**: Used for POST requests with request bodies
-   **Server-Sent Events**: Used for GET requests without bodies
-   **WebSocket**: Used for URLs starting with `ws://` or `wss://`

## Methods

### Core Methods

#### `start(): Promise<void>`

Starts the streaming connection. Returns a Promise that resolves when the connection is established.

```typescript
await stream.start();
```

#### `stop(): void`

Stops the streaming connection and cleans up resources.

```typescript
stream.stop();
```

#### `destroy(): void`

Permanently destroys the stream handler, removing all event listeners and cleaning up resources.

```typescript
stream.destroy();
```

### Event Management

#### `on(event: StreamEventType, handler: StreamEventHandler): void`

Registers an event handler for the specified event type.

```typescript
stream.on('data', (chunk) => {
    console.log('Data received:', chunk);
});

stream.on('error', (error) => {
    console.error('Error:', error);
});
```

#### `off(event: StreamEventType, handler: StreamEventHandler): void`

Removes an event handler for the specified event type.

```typescript
const handler = (chunk) => console.log(chunk);
stream.on('data', handler);
stream.off('data', handler); // Remove the handler
```

### WebSocket Methods

#### `send(data: any): void`

Sends data through a WebSocket connection. Only available when using WebSocket streams.

```typescript
const wsStream = createWebSocketStream('wss://api.example.com/ws');
await wsStream.start();

wsStream.send({ type: 'message', content: 'Hello!' });
wsStream.send('Simple string message');
```

### Utility Methods

#### `getStats(): StreamStats`

Returns current streaming statistics.

```typescript
interface StreamStats {
    bytesReceived: number; // Total bytes received
    chunksReceived: number; // Total chunks received
    startTime: number; // Start timestamp
    duration: number; // Duration in milliseconds
    reconnectCount: number; // Number of reconnection attempts
}

const stats = stream.getStats();
console.log(`Received ${stats.chunksReceived} chunks in ${stats.duration}ms`);
```

#### `isConnected(): boolean`

Returns whether the stream is currently active.

```typescript
if (stream.isConnected()) {
    console.log('Stream is active');
}
```

#### `getStreamType(): 'fetch' | 'sse' | 'websocket'`

Returns the detected stream type.

```typescript
const type = stream.getStreamType();
console.log(`Using ${type} streaming`);
```

#### `collect(): Promise<StreamChunk[]>`

Collects all stream chunks into an array. Useful for small streams where you want all data at once.

```typescript
const chunks = await stream.collect();
const fullData = chunks.map((chunk) => chunk.data).join('');
```

## Events

### `open`

Fired when the connection is established.

```typescript
stream.on('open', (data) => {
    console.log('Connection opened');
    // For fetch streams, data contains { status, headers }
    // For SSE and WebSocket, data is null
});
```

### `data`

Fired when a data chunk is received.

```typescript
interface StreamChunk {
    data: string; // The actual data
    timestamp: number; // Timestamp when received
    id?: string; // Event ID (SSE only)
    event?: string; // Event type (SSE only)
}

stream.on('data', (chunk: StreamChunk) => {
    console.log('Received:', chunk.data);
    console.log('At:', new Date(chunk.timestamp));
});
```

### `error`

Fired when an error occurs.

```typescript
stream.on('error', (error) => {
    console.error('Stream error:', error);
    // Handle error appropriately
});
```

### `close`

Fired when the connection is closed.

```typescript
stream.on('close', (data) => {
    console.log('Connection closed');
    // For WebSocket, data contains { code, reason }
    // For others, data is null
});
```

### `reconnect`

Fired when a reconnection attempt is made.

```typescript
stream.on('reconnect', (data) => {
    console.log(`Reconnection attempt ${data.attempt}`);
});
```

### `progress`

Fired periodically with streaming statistics.

```typescript
stream.on('progress', (stats: StreamStats) => {
    console.log(`Progress: ${stats.bytesReceived} bytes received`);
});
```

### `complete`

Fired when the stream completes successfully (mainly for fetch streams).

```typescript
stream.on('complete', () => {
    console.log('Stream completed successfully');
});
```

## Examples

### Basic Fetch Stream

```typescript
import { StreamHandler } from './stream-handler';

const chatStream = new StreamHandler({
    url: 'https://api.openai.com/v1/chat/completions',
    method: 'POST',
    headers: {
        Authorization: 'Bearer your-api-key',
        'Content-Type': 'application/json',
    },
    body: {
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: 'Hello!' }],
        stream: true,
    },
});

let response = '';
chatStream.on('data', (chunk) => {
    response += chunk.data;
    updateUI(response);
});

chatStream.on('complete', () => {
    console.log('Chat completed:', response);
});

await chatStream.start();
```

### Server-Sent Events

```typescript
import { createSSEStream } from './stream-handler';

const eventStream = createSSEStream('https://api.example.com/events', {
    headers: {
        Authorization: 'Bearer your-token',
    },
});

eventStream.on('data', (chunk) => {
    const event = JSON.parse(chunk.data);
    handleRealtimeEvent(event);
});

eventStream.on('reconnect', (data) => {
    showNotification(`Reconnecting... (attempt ${data.attempt})`);
});

await eventStream.start();
```

### WebSocket Streaming

```typescript
import { createWebSocketStream } from './stream-handler';

const wsStream = createWebSocketStream('wss://api.example.com/chat', {
    reconnectAttempts: 5,
    reconnectDelay: 2000,
});

wsStream.on('open', () => {
    console.log('WebSocket connected');
    // Send initial message
    wsStream.send({
        type: 'join',
        room: 'general',
    });
});

wsStream.on('data', (chunk) => {
    const message = JSON.parse(chunk.data);
    displayMessage(message);
});

// Send messages
function sendMessage(text) {
    wsStream.send({
        type: 'message',
        content: text,
        timestamp: Date.now(),
    });
}

await wsStream.start();
```

### Advanced Usage

#### Using Async Iterator

```typescript
const stream = new StreamHandler({
    url: 'https://api.example.com/stream',
    body: { query: 'data' },
});

// Process stream data using async iteration
for await (const chunk of stream) {
    console.log('Processing chunk:', chunk.data);

    // Process data
    const processed = await processData(chunk.data);
    updateDisplay(processed);

    // Break on condition
    if (shouldStop(chunk.data)) {
        stream.stop();
        break;
    }
}
```

#### Custom Error Handling and Retry Logic

```typescript
const stream = new StreamHandler({
    url: 'https://api.example.com/unreliable-stream',
    reconnectAttempts: 10,
    reconnectDelay: 1000,
});

let backoffMultiplier = 1;

stream.on('error', (error) => {
    console.error(`Stream error: ${error.message}`);
    logError(error);
});

stream.on('reconnect', (data) => {
    const delay = 1000 * backoffMultiplier * data.attempt;
    console.log(`Reconnecting in ${delay}ms (attempt ${data.attempt})`);
    backoffMultiplier = Math.min(backoffMultiplier * 1.5, 10);
});

stream.on('open', () => {
    backoffMultiplier = 1; // Reset backoff on successful connection
});
```

## Framework Integration

### React Integration

```typescript
import React, { useEffect, useState, useCallback } from 'react';
import { StreamHandler } from './stream-handler';

interface StreamComponentProps {
    url: string;
    requestBody?: any;
}

const StreamComponent: React.FC<StreamComponentProps> = ({
    url,
    requestBody,
}) => {
    const [data, setData] = useState<string>('');
    const [isConnected, setIsConnected] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [stats, setStats] = useState<any>(null);

    const [stream] = useState(
        () =>
            new StreamHandler({
                url,
                body: requestBody,
                reconnectAttempts: 3,
            })
    );

    useEffect(() => {
        const handleData = (chunk: any) => {
            setData((prev) => prev + chunk.data);
        };

        const handleOpen = () => {
            setIsConnected(true);
            setError(null);
        };

        const handleError = (err: any) => {
            setError(err.message);
            setIsConnected(false);
        };

        const handleClose = () => {
            setIsConnected(false);
        };

        const handleProgress = (progressStats: any) => {
            setStats(progressStats);
        };

        // Register event listeners
        stream.on('data', handleData);
        stream.on('open', handleOpen);
        stream.on('error', handleError);
        stream.on('close', handleClose);
        stream.on('progress', handleProgress);

        // Start stream
        stream.start().catch((err) => setError(err.message));

        // Cleanup
        return () => {
            stream.off('data', handleData);
            stream.off('open', handleOpen);
            stream.off('error', handleError);
            stream.off('close', handleClose);
            stream.off('progress', handleProgress);
            stream.destroy();
        };
    }, [stream]);

    const handleStop = useCallback(() => {
        stream.stop();
    }, [stream]);

    const handleRestart = useCallback(async () => {
        setData('');
        setError(null);
        try {
            await stream.start();
        } catch (err: any) {
            setError(err.message);
        }
    }, [stream]);

    return (
        <div className="stream-component">
            <div className="controls">
                <button onClick={handleRestart} disabled={isConnected}>
                    Start Stream
                </button>
                <button onClick={handleStop} disabled={!isConnected}>
                    Stop Stream
                </button>
            </div>

            <div className="status">
                <span
                    className={`indicator ${
                        isConnected ? 'connected' : 'disconnected'
                    }`}
                >
                    {isConnected ? 'Connected' : 'Disconnected'}
                </span>
                {stats && (
                    <span className="stats">
                        {stats.chunksReceived} chunks, {stats.bytesReceived}{' '}
                        bytes
                    </span>
                )}
            </div>

            {error && <div className="error">Error: {error}</div>}

            <div className="stream-output">
                <pre>{data}</pre>
            </div>
        </div>
    );
};

export default StreamComponent;
```

### Vue Integration

```typescript
<template>
  <div class="stream-component">
    <div class="controls">
      <button @click="startStream" :disabled="isConnected">Start Stream</button>
      <button @click="stopStream" :disabled="!isConnected">Stop Stream</button>
    </div>

    <div class="status">
      <span :class="['indicator', isConnected ? 'connected' : 'disconnected']">
        {{ isConnected ? 'Connected' : 'Disconnected' }}
      </span>
      <span v-if="stats" class="stats">
        {{ stats.chunksReceived }} chunks, {{ stats.bytesReceived }} bytes
      </span>
    </div>

    <div v-if="error" class="error">
      Error: {{ error }}
    </div>

    <div class="stream-output">
      <pre>{{ streamData }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { StreamHandler } from './stream-handler';

interface Props {
  url: string;
  requestBody?: any;
}

const props = defineProps<Props>();

const streamData = ref('');
const isConnected = ref(false);
const error = ref<string | null>(null);
const stats = ref<any>(null);

let stream: StreamHandler;

const setupStream = () => {
  stream = new StreamHandler({
    url: props.url,
    body: props.requestBody,
    reconnectAttempts: 3
  });

  stream.on('data', (chunk) => {
    streamData.value += chunk.data;
  });

  stream.on('open', () => {
    isConnected.value = true;
    error.value = null;
  });

  stream.on('error', (err) => {
    error.value = err.message;
    isConnected.value = false;
  });

  stream.on('close', () => {
    isConnected.value = false;
  });

  stream.on('progress', (progressStats) => {
    stats.value = progressStats;
  });
};

const startStream = async () => {
  streamData.value = '';
  error.value = null;
  try {
    await stream.start();
  } catch (err: any) {
    error.value = err.message;
  }
};

const stopStream = () => {
  stream.stop();
};

onMounted(() => {
  setupStream();
});

onUnmounted(() => {
  if (stream) {
    stream.destroy();
  }
});
</script>
```

### Angular Integration

```typescript
import { Component, Input, OnInit, OnDestroy } from '@angular/core';
import { StreamHandler } from './stream-handler';

@Component({
    selector: 'app-stream',
    template: `
        <div class="stream-component">
            <div class="controls">
                <button (click)="startStream()" [disabled]="isConnected">
                    Start Stream
                </button>
                <button (click)="stopStream()" [disabled]="!isConnected">
                    Stop Stream
                </button>
            </div>

            <div class="status">
                <span
                    [class]="
                        'indicator ' +
                        (isConnected ? 'connected' : 'disconnected')
                    "
                >
                    {{ isConnected ? 'Connected' : 'Disconnected' }}
                </span>
                <span *ngIf="stats" class="stats">
                    {{ stats.chunksReceived }} chunks,
                    {{ stats.bytesReceived }} bytes
                </span>
            </div>

            <div *ngIf="error" class="error">Error: {{ error }}</div>

            <div class="stream-output">
                <pre>{{ streamData }}</pre>
            </div>
        </div>
    `,
})
export class StreamComponent implements OnInit, OnDestroy {
    @Input() url!: string;
    @Input() requestBody?: any;

    streamData = '';
    isConnected = false;
    error: string | null = null;
    stats: any = null;

    private stream!: StreamHandler;

    ngOnInit() {
        this.setupStream();
    }

    ngOnDestroy() {
        if (this.stream) {
            this.stream.destroy();
        }
    }

    private setupStream() {
        this.stream = new StreamHandler({
            url: this.url,
            body: this.requestBody,
            reconnectAttempts: 3,
        });

        this.stream.on('data', (chunk) => {
            this.streamData += chunk.data;
        });

        this.stream.on('open', () => {
            this.isConnected = true;
            this.error = null;
        });

        this.stream.on('error', (err) => {
            this.error = err.message;
            this.isConnected = false;
        });

        this.stream.on('close', () => {
            this.isConnected = false;
        });

        this.stream.on('progress', (progressStats) => {
            this.stats = progressStats;
        });
    }

    async startStream() {
        this.streamData = '';
        this.error = null;
        try {
            await this.stream.start();
        } catch (err: any) {
            this.error = err.message;
        }
    }

    stopStream() {
        this.stream.stop();
    }
}
```

### Vanilla HTML/JavaScript

```html
<!DOCTYPE html>
<html>
    <head>
        <title>Stream Handler Example</title>
    </head>
    <body>
        <div id="controls">
            <button id="startBtn">Start Stream</button>
            <button id="stopBtn" disabled>Stop Stream</button>
        </div>

        <div id="status">Disconnected</div>
        <div id="error" style="color: red; display: none;"></div>
        <pre id="output"></pre>

        <script type="module">
            import { StreamHandler } from './stream-handler.js';

            const stream = new StreamHandler({
                url: 'https://api.example.com/stream',
                body: { query: 'Hello, world!' },
            });

            const startBtn = document.getElementById('startBtn');
            const stopBtn = document.getElementById('stopBtn');
            const status = document.getElementById('status');
            const error = document.getElementById('error');
            const output = document.getElementById('output');

            // Event handlers
            stream.on('data', (chunk) => {
                output.textContent += chunk.data;
            });

            stream.on('open', () => {
                status.textContent = 'Connected';
                status.style.color = 'green';
                startBtn.disabled = true;
                stopBtn.disabled = false;
                error.style.display = 'none';
            });

            stream.on('error', (err) => {
                error.textContent = `Error: ${err.message}`;
                error.style.display = 'block';
                status.textContent = 'Error';
                status.style.color = 'red';
            });

            stream.on('close', () => {
                status.textContent = 'Disconnected';
                status.style.color = 'gray';
                startBtn.disabled = false;
                stopBtn.disabled = true;
            });

            // Button handlers
            startBtn.addEventListener('click', async () => {
                output.textContent = '';
                try {
                    await stream.start();
                } catch (err) {
                    error.textContent = `Error: ${err.message}`;
                    error.style.display = 'block';
                }
            });

            stopBtn.addEventListener('click', () => {
                stream.stop();
            });
        </script>
    </body>
</html>
```

## Error Handling

### Common Error Scenarios

1. **Network Errors**: Connection failures, timeouts
2. **HTTP Errors**: 4xx, 5xx status codes
3. **Protocol Errors**: Malformed data, unexpected disconnections
4. **Configuration Errors**: Invalid URLs, missing parameters

### Error Handling Strategies

```typescript
const stream = new StreamHandler({
    url: 'https://api.example.com/stream',
    reconnectAttempts: 5,
    reconnectDelay: 2000,
    timeout: 30000,
});

// Global error handler
stream.on('error', (error) => {
    switch (error.name) {
        case 'NetworkError':
            console.log('Network issue, will retry automatically');
            showUserMessage('Connection issue, retrying...');
            break;

        case 'TimeoutError':
            console.log('Request timed out');
            showUserMessage('Request timed out, please try again');
            break;

        case 'AbortError':
            console.log('Request was aborted');
            break;

        default:
            console.error('Unexpected error:', error);
            showUserMessage('An unexpected error occurred');
    }
});

// Handle specific HTTP errors
stream.on('open', ({ status }) => {
    if (status >= 400) {
        console.error(`HTTP Error: ${status}`);
        stream.stop();
    }
});

// Monitor reconnection attempts
let reconnectCount = 0;
stream.on('reconnect', ({ attempt }) => {
    reconnectCount = attempt;
    if (attempt > 3) {
        showUserMessage(`Connection unstable (${attempt} attempts)`);
    }
});
```

## Performance Considerations

### Memory Management

```typescript
// Proper cleanup to prevent memory leaks
class StreamManager {
    private streams: Map<string, StreamHandler> = new Map();

    createStream(id: string, config: StreamConfig): StreamHandler {
        // Clean up existing stream
        this.destroyStream(id);

        const stream = new StreamHandler(config);
        this.streams.set(id, stream);
        return stream;
    }

    destroyStream(id: string): void {
        const stream = this.streams.get(id);
        if (stream) {
            stream.destroy();
            this.streams.delete(id);
        }
    }

    destroyAll(): void {
        this.streams.forEach((stream) => stream.destroy());
        this.streams.clear();
    }
}
```

### Optimizing for Large Data Streams

```typescript
// Process data in chunks to avoid blocking the main thread
stream.on('data', (chunk) => {
    // For large data processing, use requestIdleCallback or setTimeout
    requestIdleCallback(() => {
        processLargeChunk(chunk.data);
    });
});

// Or use Web Workers for heavy processing
const worker = new Worker('stream-processor.js');
stream.on('data', (chunk) => {
    worker.postMessage(chunk.data);
});
```

### Backpressure Handling

```typescript
// Implement backpressure for high-frequency streams
class BufferedStreamHandler {
    private buffer: StreamChunk[] = [];
    private processing = false;
    private maxBufferSize = 100;

    constructor(private stream: StreamHandler) {
        stream.on('data', (chunk) => {
            this.buffer.push(chunk);
            if (this.buffer.length > this.maxBufferSize) {
                this.buffer.shift(); // Remove oldest chunk
            }
            this.processBuffer();
        });
    }

    private async processBuffer() {
        if (this.processing || this.buffer.length === 0) return;

        this.processing = true;
        while (this.buffer.length > 0) {
            const chunk = this.buffer.shift()!;
            await this.processChunk(chunk);
        }
        this.processing = false;
    }

    private async processChunk(chunk: StreamChunk) {
        // Process individual chunk
        // Add small delay to prevent blocking
        await new Promise((resolve) => setTimeout(resolve, 1));
    }
}
```

## TypeScript Support

### Custom Type Definitions

```typescript
// Extend interfaces for your specific use case
interface CustomStreamConfig extends StreamConfig {
    apiKey?: string;
    version?: string;
}

interface ChatStreamChunk extends StreamChunk {
    data: {
        id: string;
        choices: Array<{
            delta: {
                content?: string;
                role?: string;
            };
        }>;
    };
}

// Create typed stream handler
class ChatStreamHandler extends StreamHandler {
    constructor(config: CustomStreamConfig) {
        super({
            ...config,
            headers: {
                Authorization: `Bearer ${config.apiKey}`,
                'Content-Type': 'application/json',
                ...config.headers,
            },
        });
    }

    onChatData(handler: (chunk: ChatStreamChunk) => void): void {
        this.on('data', (chunk) => {
            try {
                const parsedData = JSON.parse(chunk.data);
                handler({ ...chunk, data: parsedData } as ChatStreamChunk);
            } catch (error) {
                console.warn('Failed to parse chat data:', error);
            }
        });
    }
}
```

### Generic Stream Handler

```typescript
// Generic stream handler with typed data
interface TypedStreamHandler<T> {
    onData(handler: (data: T, chunk: StreamChunk) => void): void;
}

class GenericStreamHandler<T>
    extends StreamHandler
    implements TypedStreamHandler<T>
{
    constructor(config: StreamConfig, private parser: (rawData: string) => T) {
        super(config);
    }

    onData(handler: (data: T, chunk: StreamChunk) => void): void {
        this.on('data', (chunk) => {
            try {
                const parsedData = this.parser(chunk.data);
                handler(parsedData, chunk);
            } catch (error) {
                this.emit(
                    'error',
                    new Error(`Parsing error: ${error.message}`)
                );
            }
        });
    }
}

// Usage
const jsonStream = new GenericStreamHandler<any>();
```

# Need to Continue Documentation!
