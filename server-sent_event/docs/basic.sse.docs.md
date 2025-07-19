# API & Server-Sent Events Library Documentation

## Table of Contents

1. [Overview](#overview)
2. [Type Definitions](#type-definitions)
    - [Core Interfaces](#core-interfaces)
    - [Utility Types](#utility-types)
    - [Server-Sent Events Interfaces](#server-sent-events-interfaces)
3. [Helper Functions](#helper-functions)
    - [buildQueryString](#buildquerystring)
    - [createApiError](#createapierror)
    - [parseResponse](#parseresponse)
    - [handleFetchError](#handlefetcherror)
4. [Main Functions](#main-functions)
    - [apiSSE](#apisse)
5. [Usage Examples](#usage-examples)
    - [Basic SSE Connection](#basic-sse-connection)
    - [SSE with Custom Headers and Parameters](#sse-with-custom-headers-and-parameters)
    - [Error Handling](#error-handling)
6. [Error Codes Reference](#error-codes-reference)
7. [Best Practices](#best-practices)

## Overview

This library provides a comprehensive TypeScript interface for handling API responses and Server-Sent Events (SSE) connections. It includes robust error handling, metadata tracking, and type-safe response parsing utilities.

### Key Features

-   **Type-safe API responses** with comprehensive error handling
-   **Server-Sent Events support** with automatic connection management
-   **Detailed metadata tracking** including timestamps, durations, and retry counts
-   **Flexible response parsing** supporting JSON, blob, text, and arrayBuffer
-   **Standardized error handling** with structured error objects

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

### Server-Sent Events Interfaces

#### `SSEOptions`

Configuration options for establishing SSE connections.

```typescript
interface SSEOptions {
    url: string; // SSE endpoint URL
    urlQueryParams?: string | Record<string, string>; // Query parameters
    requestHeaders?: Record<string, string>; // Custom headers
    operation?: string; // Operation name for logging
    timeout?: number; // Connection timeout (default: 30000ms)
    withCredentials?: boolean; // Include credentials (default: false)
}
```

#### `SSEResult`

Result object returned by SSE operations.

```typescript
interface SSEResult {
    eventSource: EventSource | null; // EventSource instance
    isConnected: boolean; // Connection state
    isConnecting: boolean; // Connection in progress
    error: ApiError | null; // Primary error
    errors: ApiError[]; // All errors
    metadata: ApiMetadata; // Operation metadata
    addEventListener: (type: string, listener: EventListener) => void;
    removeEventListener: (type: string, listener: EventListener) => void;
    close: () => void; // Close connection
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
buildQueryString({ page: '1', limit: '10' });
// Returns: "page=1&limit=10"

buildQueryString('page=1&limit=10');
// Returns: "page=1&limit=10"
```

### `createApiError`

Creates a standardized ApiError object.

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
-   `operation`: Operation name (optional)
-   `url`: URL where error occurred (optional)

**Returns:** Standardized ApiError object

**Example:**

```typescript
const error = createApiError(
    'Failed to fetch user data',
    404,
    'USER_NOT_FOUND',
    { userId: 123 },
    'getUser',
    '/api/users/123'
);
```

### `parseResponse`

Parses HTTP response based on specified type.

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
-   `responseType`: Type of parsing to perform
-   `operation`: Operation name for error context
-   `url`: URL for error context

**Returns:** Object with parsed data or error

**Example:**

```typescript
const { data, error } = await parseResponse<User>(
    response,
    'json',
    'getUser',
    '/api/users/123'
);
```

### `handleFetchError`

Converts fetch errors to standardized ApiError objects.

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

-   `error`: Original error object
-   `operation`: Operation name
-   `url`: Request URL
-   `timeout`: Timeout value (optional)

**Returns:** Standardized ApiError object

## Main Functions

### `apiSSE`

Establishes a Server-Sent Events connection with comprehensive error handling and metadata tracking.

**Signature:**

```typescript
async function apiSSE(options: SSEOptions): Promise<SSEResult>;
```

**Parameters:**

-   `options`: SSE configuration options

**Returns:** Promise resolving to SSEResult

**Features:**

-   Automatic connection timeout handling
-   Connection state tracking
-   Event listener management
-   Graceful error handling
-   Metadata collection

## Usage Examples

### Basic SSE Connection

```typescript
// Establish a basic SSE connection
const sseResult = await apiSSE({
    url: 'https://api.example.com/events',
});

if (sseResult.error) {
    console.error('Failed to connect:', sseResult.error.message);
} else {
    // Listen for messages
    sseResult.addEventListener('message', (event) => {
        console.log('Received:', JSON.parse(event.data));
    });

    // Listen for custom events
    sseResult.addEventListener('update', (event) => {
        console.log('Update received:', event.data);
    });
}
```

### SSE with Custom Headers and Parameters

```typescript
const sseResult = await apiSSE({
    url: 'https://api.example.com/live-data',
    urlQueryParams: {
        channel: 'updates',
        format: 'json',
    },
    requestHeaders: {
        Authorization: 'Bearer your-token',
        'X-Client-Version': '1.0.0',
    },
    operation: 'LiveDataStream',
    timeout: 60000,
    withCredentials: true,
});

// Handle connection state
if (sseResult.isConnected) {
    console.log('Connected successfully');
    console.log('Connection duration:', sseResult.metadata.duration, 'ms');
} else if (sseResult.isConnecting) {
    console.log('Still connecting...');
} else {
    console.error('Connection failed:', sseResult.error?.message);
}
```

### Error Handling

```typescript
const sseResult = await apiSSE({
    url: 'https://api.example.com/events',
    timeout: 10000,
});

// Check for errors
if (sseResult.error) {
    switch (sseResult.error.code) {
        case 'TIMEOUT':
            console.error('Connection timed out');
            break;
        case 'SSE_ERROR':
            console.error('SSE connection error:', sseResult.error.details);
            break;
        default:
            console.error('Unknown error:', sseResult.error.message);
    }
}

// Monitor for ongoing errors
sseResult.addEventListener('error', () => {
    console.log('All errors:', sseResult.errors);
});

// Clean up when done
window.addEventListener('beforeunload', () => {
    sseResult.close();
});
```

## Error Codes Reference

| Code            | Description                       | Typical Cause                            |
| --------------- | --------------------------------- | ---------------------------------------- |
| `TIMEOUT`       | Operation exceeded timeout limit  | Network latency, server unresponsiveness |
| `NETWORK_ERROR` | Network connectivity issue        | No internet, DNS failure, server down    |
| `PARSE_ERROR`   | Failed to parse response          | Invalid JSON, wrong response type        |
| `SSE_ERROR`     | Server-Sent Events specific error | SSE connection failure, server error     |
| `UNKNOWN_ERROR` | Unhandled error condition         | Unexpected exception                     |

## Best Practices

### Connection Management

1. **Always handle errors**: Check the `error` property before using SSE results
2. **Clean up connections**: Call `close()` when the connection is no longer needed
3. **Set appropriate timeouts**: Use reasonable timeout values based on your use case
4. **Monitor connection state**: Use `isConnected` and `isConnecting` for UI updates

### Error Handling

1. **Check error codes**: Use specific error codes for targeted error handling
2. **Log metadata**: Include operation metadata in error logs for debugging
3. **Implement retry logic**: Consider implementing exponential backoff for failed connections
4. **User feedback**: Provide meaningful error messages to users based on error types

### Performance

1. **Reuse connections**: Avoid creating multiple SSE connections to the same endpoint
2. **Use query parameters**: Leverage `urlQueryParams` for filtering server-side data
3. **Monitor metadata**: Use duration and size metrics for performance monitoring
4. **Implement proper cleanup**: Remove event listeners and close connections properly

### Security

1. **Use HTTPS**: Always use secure connections for production environments
2. **Handle credentials**: Set `withCredentials` appropriately based on your CORS setup
3. **Validate data**: Always validate received SSE data before processing
4. **Authorization headers**: Include proper authentication tokens in request headers
