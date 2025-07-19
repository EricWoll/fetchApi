# API WebSocket & Utilities Library Documentation

## Table of Contents

1. [Overview](#overview)
2. [Type Definitions](#type-definitions)
    - [Core Interfaces](#core-interfaces)
    - [Utility Types](#utility-types)
    - [WebSocket Interfaces](#websocket-interfaces)
3. [Helper Functions](#helper-functions)
    - [buildQueryString](#buildquerystring)
    - [createApiError](#createapierror)
    - [parseResponse](#parseresponse)
    - [handleFetchError](#handlefetcherror)
4. [Main Functions](#main-functions)
    - [apiWebSocket](#apiwebsocket)
5. [Usage Examples](#usage-examples)
    - [Basic WebSocket Connection](#basic-websocket-connection)
    - [WebSocket with Custom Protocols](#websocket-with-custom-protocols)
    - [Message Handling and Events](#message-handling-and-events)
    - [Reconnection and Error Handling](#reconnection-and-error-handling)
6. [Error Codes Reference](#error-codes-reference)
7. [Best Practices](#best-practices)

## Overview

This library provides a comprehensive TypeScript interface for handling API responses with robust WebSocket support. It includes standardized error handling, automatic reconnection capabilities, metadata tracking, and type-safe response parsing utilities optimized for real-time communication.

### Key Features

-   **Type-safe API responses** with comprehensive error handling
-   **WebSocket connection management** with automatic reconnection
-   **Protocol support** for custom WebSocket protocols
-   **Timeout handling** with configurable connection timeouts
-   **Detailed metadata tracking** including timestamps, durations, and connection metrics
-   **Flexible response parsing** supporting JSON, blob, text, and arrayBuffer
-   **Standardized error handling** with structured error objects
-   **Connection state management** with real-time status tracking

## Type Definitions

### Core Interfaces

#### `ApiError`

Represents a standardized error object for API operations.

```typescript
interface ApiError {
    message: string; // Human-readable error message
    status?: number; // HTTP status code (if applicable)
    code?: string; // Application-specific error code
    details?: any; // Additional error context
    timestamp: string; // ISO timestamp when error occurred
    operation: string; // Name of the operation that failed
    url: string; // URL where the error occurred
}
```

#### `ApiMetadata`

Contains metadata about API operations for monitoring and debugging.

```typescript
interface ApiMetadata {
    operation: string; // Name of the operation
    url: string; // Full URL used for the request
    duration: number; // Operation duration in milliseconds
    timestamp: string; // ISO timestamp when operation started
    retryCount?: number; // Number of retry attempts (optional)
    method?: string; // HTTP method used (optional)
    requestSize?: number; // Size of request payload (optional)
    responseSize?: number; // Size of response payload (optional)
}
```

#### `ApiResult<T>`

Generic wrapper for API operation results.

```typescript
interface ApiResult<T> {
    data: T | null; // Response data (null if error occurred)
    isFetching: boolean; // Whether operation is in progress
    error: ApiError | null; // Primary error (null if successful)
    errors: ApiError[]; // Array of all errors that occurred
    success: boolean; // Whether operation completed successfully
    metadata: ApiMetadata; // Operation metadata
}
```

### Utility Types

#### `HttpMethod`

Supported HTTP methods for API requests.

```typescript
type HttpMethod =
    | 'GET'
    | 'POST'
    | 'PUT'
    | 'PATCH'
    | 'DELETE'
    | 'HEAD'
    | 'OPTIONS';
```

#### `ResponseType`

Supported response parsing types.

```typescript
type ResponseType = 'json' | 'blob' | 'arrayBuffer' | 'text';
```

#### `ContentType`

Supported content types for request bodies.

```typescript
type ContentType =
    | 'application/json'
    | 'application/x-www-form-urlencoded'
    | 'multipart/form-data'
    | 'text/plain';
```

### WebSocket Interfaces

#### `WebSocketOptions`

Configuration options for WebSocket connections.

```typescript
interface WebSocketOptions {
    url: string; // WebSocket endpoint URL
    protocols?: string | string[]; // WebSocket protocols (optional)
    operation?: string; // Operation name for logging
    timeout?: number; // Connection timeout (default: 30000ms)
    reconnectAttempts?: number; // Number of reconnection attempts (default: 3)
    reconnectDelay?: number; // Delay between reconnections (default: 1000ms)
}
```

#### `WebSocketResult`

Result object returned by WebSocket operations.

```typescript
interface WebSocketResult {
    connection: WebSocket | null; // WebSocket instance
    isConnected: boolean; // Connection state
    isConnecting: boolean; // Connection in progress
    error: ApiError | null; // Primary error
    errors: ApiError[]; // All errors
    metadata: ApiMetadata; // Operation metadata
    send: (data: string | ArrayBuffer | Blob | ArrayBufferView) => void; // Send message
    close: (code?: number, reason?: string) => void; // Close connection
}
```

## Helper Functions

### `buildQueryString`

Converts query parameters to a URL query string.

**Signature:**

```typescript
function buildQueryString(params: string | Record<string, string>): string;
```

**Parameters:**

-   `params`: Query parameters as string or object

**Returns:** Formatted query string

**Example:**

```typescript
buildQueryString({ room: 'chat1', user: 'john' });
// Returns: "room=chat1&user=john"

buildQueryString('room=chat1&user=john');
// Returns: "room=chat1&user=john"
```

### `createApiError`

Creates a standardized ApiError object with timestamp.

**Signature:**

```typescript
function createApiError(
    message: string,
    status?: number,
    code?: string,
    details?: any,
    operation?: string,
    url?: string
): ApiError;
```

**Parameters:**

-   `message`: Error message
-   `status`: HTTP status code (optional)
-   `code`: Application error code (optional)
-   `details`: Additional error context (optional)
-   `operation`: Operation name (optional, defaults to "Unknown operation")
-   `url`: URL where error occurred (optional, defaults to "Unknown URL")

**Returns:** Standardized ApiError object with current timestamp

**Example:**

```typescript
const error = createApiError(
    'WebSocket connection failed',
    0,
    'CONNECTION_ERROR',
    { attempt: 3 },
    'chatConnection',
    'wss://chat.example.com'
);
```

### `parseResponse`

Parses HTTP response based on specified type with comprehensive error handling.

**Signature:**

```typescript
async function parseResponse<T>(
    response: Response,
    responseType: ResponseType,
    operation: string,
    url: string
): Promise<{ data: T | null; error: ApiError | null }>;
```

**Parameters:**

-   `response`: Fetch Response object
-   `responseType`: Type of parsing to perform ('json', 'blob', 'arrayBuffer', 'text')
-   `operation`: Operation name for error context
-   `url`: URL for error context

**Returns:** Object with parsed data or error

**Example:**

```typescript
const { data, error } = await parseResponse<ChatMessage>(
    response,
    'json',
    'getChatHistory',
    '/api/chat/history'
);

if (error) {
    console.error('Parse error:', error.message);
} else {
    console.log('Chat messages:', data);
}
```

### `handleFetchError`

Converts various fetch errors to standardized ApiError objects with specific error codes.

**Signature:**

```typescript
function handleFetchError(
    error: any,
    operation: string,
    url: string,
    timeout?: number
): ApiError;
```

**Parameters:**

-   `error`: Original error object from fetch operation
-   `operation`: Operation name
-   `url`: Request URL
-   `timeout`: Timeout value for timeout errors (optional)

**Returns:** Standardized ApiError object

**Error Type Detection:**

-   `AbortError` → `TIMEOUT` code with timeout details
-   `TypeError` with "Failed to fetch" → `NETWORK_ERROR` code
-   Other errors → `UNKNOWN_ERROR` code with full error details

**Example:**

```typescript
try {
    await fetch('/api/chat/init');
} catch (fetchError) {
    const apiError = handleFetchError(
        fetchError,
        'initializeChat',
        '/api/chat/init',
        10000
    );
    console.error('Standardized error:', apiError);
}
```

## Main Functions

### `apiWebSocket`

Establishes a WebSocket connection with comprehensive error handling, automatic reconnection, and connection management.

**Signature:**

```typescript
async function apiWebSocket(
    options: WebSocketOptions
): Promise<WebSocketResult>;
```

**Parameters:**

-   `options`: WebSocket configuration options

**Returns:** Promise resolving to WebSocketResult

**Key Features:**

-   **Automatic reconnection** with configurable attempts and delays
-   **Connection timeout handling** with automatic cleanup
-   **Protocol support** for custom WebSocket protocols
-   **Connection state tracking** with real-time status updates
-   **Helper methods** for sending messages and closing connections
-   **Comprehensive error handling** for connection and communication errors
-   **Metadata tracking** including connection duration and timestamps

**Behavior:**

1. Attempts to establish WebSocket connection
2. Implements timeout handling with automatic cleanup
3. Provides automatic reconnection with exponential backoff
4. Tracks connection state and metadata
5. Returns helper methods for message sending and connection management
6. Handles all connection errors and state changes

**Reconnection Logic:**

-   Attempts reconnection only on abnormal closures (code ≠ 1000)
-   Uses exponential backoff: `reconnectDelay * attempts`
-   Stops after `reconnectAttempts` failures
-   Tracks retry count in metadata

## Usage Examples

### Basic WebSocket Connection

```typescript
// Basic WebSocket connection
const wsResult = await apiWebSocket({
    url: 'wss://api.example.com/chat',
});

if (wsResult.isConnected && wsResult.connection) {
    console.log('Connected to WebSocket');
    console.log('Connection duration:', wsResult.metadata.duration, 'ms');

    // Set up event listeners
    wsResult.connection.onmessage = (event) => {
        console.log('Received message:', event.data);
    };

    // Send a message
    wsResult.send('Hello, server!');

    // Send JSON data
    wsResult.send(
        JSON.stringify({
            type: 'chat',
            message: 'Hello from client!',
            timestamp: Date.now(),
        })
    );
} else {
    console.error('WebSocket connection failed:', wsResult.error?.message);
}
```

### WebSocket with Custom Protocols

```typescript
// WebSocket with specific protocols and configuration
const wsResult = await apiWebSocket({
    url: 'wss://api.example.com/realtime',
    protocols: ['chat', 'v1.0'], // or single protocol: 'chat'
    operation: 'RealtimeChat',
    timeout: 15000,
    reconnectAttempts: 5,
    reconnectDelay: 2000,
});

if (wsResult.isConnected) {
    console.log('Connected with protocol:', wsResult.connection?.protocol);

    // Handle different message types
    wsResult.connection!.onmessage = (event) => {
        try {
            const message = JSON.parse(event.data);

            switch (message.type) {
                case 'chat':
                    handleChatMessage(message);
                    break;
                case 'notification':
                    handleNotification(message);
                    break;
                case 'system':
                    handleSystemMessage(message);
                    break;
                default:
                    console.warn('Unknown message type:', message.type);
            }
        } catch (error) {
            console.error('Failed to parse message:', event.data);
        }
    };
} else {
    console.error('Connection failed with errors:', wsResult.errors);
}
```

### Message Handling and Events

```typescript
// Advanced message handling with different data types
const wsResult = await apiWebSocket({
    url: 'wss://api.example.com/data',
    operation: 'DataStream',
});

if (wsResult.isConnected && wsResult.connection) {
    // Handle text messages
    wsResult.connection.onmessage = (event) => {
        if (typeof event.data === 'string') {
            console.log('Text message:', event.data);
        } else if (event.data instanceof Blob) {
            // Handle binary data
            event.data.arrayBuffer().then((buffer) => {
                console.log(
                    'Binary data received:',
                    buffer.byteLength,
                    'bytes'
                );
                processBinaryData(buffer);
            });
        }
    };

    // Handle connection close
    wsResult.connection.onclose = (event) => {
        console.log('Connection closed:', event.code, event.reason);
        if (event.code === 1000) {
            console.log('Normal closure');
        } else {
            console.log('Abnormal closure, reconnection will be attempted');
        }
    };

    // Handle errors
    wsResult.connection.onerror = (event) => {
        console.error('WebSocket error:', event);
    };

    // Send different types of data
    wsResult.send('Plain text message');

    wsResult.send(
        JSON.stringify({
            action: 'subscribe',
            channel: 'updates',
        })
    );

    // Send binary data
    const binaryData = new ArrayBuffer(1024);
    wsResult.send(binaryData);

    // Send blob
    const blob = new Blob(['binary content'], {
        type: 'application/octet-stream',
    });
    wsResult.send(blob);

    // Graceful close after 30 seconds
    setTimeout(() => {
        wsResult.close(1000, 'Client initiated close');
    }, 30000);
}
```

### Reconnection and Error Handling

```typescript
// Comprehensive error handling and reconnection monitoring
let reconnectCount = 0;
const maxReconnects = 10;

const wsResult = await apiWebSocket({
    url: 'wss://unreliable.example.com/socket',
    operation: 'UnreliableConnection',
    timeout: 10000,
    reconnectAttempts: 3,
    reconnectDelay: 1000,
});

// Monitor connection state
const checkConnection = () => {
    if (wsResult.isConnecting) {
        console.log('Still connecting...');
    } else if (wsResult.isConnected) {
        console.log('Connected successfully');
        reconnectCount = 0; // Reset on successful connection
    } else {
        console.log('Disconnected');
        handleDisconnection();
    }
};

const handleDisconnection = async () => {
    if (reconnectCount < maxReconnects) {
        reconnectCount++;
        console.log(
            `Attempting manual reconnection ${reconnectCount}/${maxReconnects}`
        );

        // Wait before reconnecting
        await new Promise((resolve) =>
            setTimeout(resolve, 2000 * reconnectCount)
        );

        // Attempt new connection
        const newWsResult = await apiWebSocket({
            url: 'wss://unreliable.example.com/socket',
            operation: `ReconnectAttempt${reconnectCount}`,
            timeout: 10000,
            reconnectAttempts: 3,
            reconnectDelay: 1000,
        });

        if (newWsResult.isConnected) {
            console.log('Reconnection successful');
            // Update reference to new connection
            Object.assign(wsResult, newWsResult);
        } else {
            console.error('Reconnection failed:', newWsResult.error?.message);
        }
    } else {
        console.error('Max reconnection attempts reached');
        showConnectionError();
    }
};

// Handle specific error types
if (wsResult.error) {
    switch (wsResult.error.code) {
        case 'TIMEOUT':
            console.error('Connection timed out');
            // Try with longer timeout
            break;

        case 'CONNECTION_ERROR':
            console.error('Connection error:', wsResult.error.details);
            // Check network connectivity
            break;

        case 'NOT_CONNECTED':
            console.error('Attempted to send message on closed connection');
            // Reconnect before sending
            break;

        default:
            console.error('Unknown WebSocket error:', wsResult.error.message);
    }
}

// Monitor all errors
if (wsResult.errors.length > 0) {
    console.log('Connection history:');
    wsResult.errors.forEach((error, index) => {
        console.log(
            `Error ${index + 1}: ${error.message} (${error.timestamp})`
        );
    });
}

// Periodic connection check
const connectionMonitor = setInterval(() => {
    checkConnection();

    if (
        wsResult.connection &&
        wsResult.connection.readyState === WebSocket.OPEN
    ) {
        // Send heartbeat
        wsResult.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }));
    }
}, 5000);

// Cleanup
window.addEventListener('beforeunload', () => {
    clearInterval(connectionMonitor);
    wsResult.close(1000, 'Page unload');
});
```

## Error Codes Reference

| Code               | Description                              | Typical Cause                            | Recommended Action              |
| ------------------ | ---------------------------------------- | ---------------------------------------- | ------------------------------- |
| `TIMEOUT`          | Connection timeout exceeded              | Network latency, server unresponsiveness | Retry with longer timeout       |
| `NETWORK_ERROR`    | Network connectivity issue               | No internet, DNS failure, server down    | Check connectivity, retry       |
| `PARSE_ERROR`      | Failed to parse response                 | Invalid JSON, wrong response type        | Verify data format              |
| `CONNECTION_ERROR` | WebSocket connection failed              | Server unavailable, protocol mismatch    | Check server status, verify URL |
| `NOT_CONNECTED`    | Attempted operation on closed connection | Connection lost, premature close         | Reconnect before operation      |
| `UNKNOWN_ERROR`    | Unhandled error condition                | Unexpected exception                     | Log details, investigate        |

## Best Practices

### Connection Management

1. **Check connection state**: Always verify `isConnected` before sending messages
2. **Handle reconnection**: Implement both automatic and manual reconnection strategies
3. **Set appropriate timeouts**: Use reasonable timeout values based on network conditions
4. **Monitor connection health**: Implement heartbeat/ping mechanisms
5. **Graceful cleanup**: Always close connections properly on page unload

### Message Handling

1. **Validate incoming data**: Always validate and sanitize received messages
2. **Handle different data types**: Support both text and binary message formats
3. **Implement message queuing**: Queue messages when connection is temporarily unavailable
4. **Use structured protocols**: Define clear message formats and types
5. **Handle large messages**: Consider chunking for large data transfers

### Error Handling and Reliability

1. **Implement exponential backoff**: Use increasing delays between reconnection attempts
2. **Set maximum retry limits**: Prevent infinite reconnection loops
3. **Log comprehensive metadata**: Include timestamps and operation details in error logs
4. **Handle specific error codes**: Provide targeted responses for different error types
5. **Provide user feedback**: Show connection status and error messages to users

### Performance Optimization

1. **Reuse connections**: Avoid creating multiple connections to the same endpoint
2. **Implement connection pooling**: Share connections across components when possible
3. **Monitor message frequency**: Implement rate limiting for outgoing messages
4. **Use binary protocols**: Consider binary formats for high-frequency data
5. **Optimize message size**: Minimize message payload sizes

### Security

1. **Use secure WebSocket (WSS)**: Always use encrypted connections in production
2. **Implement authentication**: Include proper authentication in connection setup
3. **Validate origins**: Verify message origins to prevent cross-site attacks
4. **Sanitize data**: Always sanitize received data before processing
5. **Handle sensitive data**: Be cautious with personal or confidential information

### Monitoring and Debugging

1. **Track connection metrics**: Monitor connection success rates and durations
2. **Log message patterns**: Track message types and frequencies
3. **Monitor error rates**: Track and alert on error frequency increases
4. **Performance metrics**: Monitor latency and throughput
5. **Connection lifecycle**: Log all connection state changes for debugging
