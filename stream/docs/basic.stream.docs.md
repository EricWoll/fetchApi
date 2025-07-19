# API Streaming & Utilities Library Documentation

## Table of Contents

1. [Overview](#overview)
2. [Type Definitions](#type-definitions)
    - [Core Interfaces](#core-interfaces)
    - [Utility Types](#utility-types)
    - [Streaming Interfaces](#streaming-interfaces)
3. [Helper Functions](#helper-functions)
    - [buildQueryString](#buildquerystring)
    - [createApiError](#createapierror)
    - [parseResponse](#parseresponse)
    - [handleFetchError](#handlefetcherror)
4. [Main Functions](#main-functions)
    - [apiStream](#apistream)
5. [Usage Examples](#usage-examples)
    - [Basic Streaming](#basic-streaming)
    - [Streaming with Callbacks](#streaming-with-callbacks)
    - [Manual Stream Reading](#manual-stream-reading)
    - [Error Handling](#error-handling)
6. [Error Codes Reference](#error-codes-reference)
7. [Best Practices](#best-practices)

## Overview

This library provides a comprehensive TypeScript interface for handling API responses with robust streaming capabilities. It includes standardized error handling, metadata tracking, and type-safe response parsing utilities optimized for streaming data scenarios.

### Key Features

-   **Type-safe API responses** with comprehensive error handling
-   **Streaming data support** with ReadableStream integration
-   **Callback-based data processing** for real-time stream handling
-   **Detailed metadata tracking** including timestamps, durations, and request metrics
-   **Flexible response parsing** supporting JSON, blob, text, and arrayBuffer
-   **Standardized error handling** with structured error objects
-   **Timeout management** with automatic request abortion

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

### Streaming Interfaces

#### `ApiStreamOptions`

Configuration options for streaming API requests.

```typescript
interface ApiStreamOptions {
    url: string; // Stream endpoint URL
    urlQueryParams?: string | Record<string, string>; // Query parameters
    requestHeaders?: Record<string, string>; // Custom headers
    operation?: string; // Operation name for logging
    timeout?: number; // Request timeout (default: 30000ms)
    onData?: (chunk: Uint8Array) => void; // Callback for each data chunk
    onComplete?: () => void; // Callback when stream completes
}
```

#### `ApiStreamResult`

Result object returned by streaming operations, extending ApiResult but excluding data property.

```typescript
interface ApiStreamResult extends Omit<ApiResult<never>, 'data'> {
    data: null; // Always null for streams
    stream: ReadableStream<Uint8Array> | null; // Raw ReadableStream
    reader: ReadableStreamDefaultReader<Uint8Array> | null; // Stream reader instance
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
    'Failed to stream data',
    500,
    'STREAM_ERROR',
    { connectionId: 'abc123' },
    'dataStream',
    '/api/stream/data'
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
const { data, error } = await parseResponse<UserData>(
    response,
    'json',
    'getUserStream',
    '/api/users/stream'
);

if (error) {
    console.error('Parse error:', error.message);
} else {
    console.log('Parsed data:', data);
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
    await fetch('/api/data');
} catch (fetchError) {
    const apiError = handleFetchError(
        fetchError,
        'fetchData',
        '/api/data',
        5000
    );
    console.error('Standardized error:', apiError);
}
```

## Main Functions

### `apiStream`

Initiates a streaming HTTP request with comprehensive error handling and optional real-time data processing.

**Signature:**

```typescript
async function apiStream(options: ApiStreamOptions): Promise<ApiStreamResult>;
```

**Parameters:**

-   `options`: Stream configuration options

**Returns:** Promise resolving to ApiStreamResult

**Key Features:**

-   **Automatic timeout handling** with request abortion
-   **Real-time data processing** via onData callback
-   **Stream completion notification** via onComplete callback
-   **Comprehensive error handling** for network and stream errors
-   **Metadata tracking** including duration and timestamps
-   **Manual stream control** via returned reader and stream objects

**Behavior:**

1. Constructs full URL with query parameters
2. Sets up AbortController for timeout handling
3. Performs GET request with custom headers
4. Validates response status and body availability
5. Returns stream reader for manual or automatic processing
6. Automatically processes stream if callbacks provided
7. Tracks all errors and metadata throughout operation

## Usage Examples

### Basic Streaming

```typescript
// Basic streaming without callbacks
const streamResult = await apiStream({
    url: 'https://api.example.com/data/stream',
});

if (streamResult.success && streamResult.reader) {
    // Manual stream reading
    try {
        while (true) {
            const { done, value } = await streamResult.reader.read();

            if (done) {
                console.log('Stream complete');
                break;
            }

            if (value) {
                console.log('Received chunk:', value.length, 'bytes');
                // Process chunk data
            }
        }
    } catch (error) {
        console.error('Stream reading error:', error);
    }
} else {
    console.error('Stream failed:', streamResult.error?.message);
}
```

### Streaming with Callbacks

```typescript
// Streaming with real-time data processing
let totalBytes = 0;
const chunks: Uint8Array[] = [];

const streamResult = await apiStream({
    url: 'https://api.example.com/large-file',
    urlQueryParams: {
        format: 'binary',
        compression: 'gzip',
    },
    requestHeaders: {
        Authorization: 'Bearer your-token',
        Accept: 'application/octet-stream',
    },
    operation: 'DownloadLargeFile',
    timeout: 60000,
    onData: (chunk) => {
        totalBytes += chunk.length;
        chunks.push(chunk);
        console.log(`Downloaded: ${totalBytes} bytes`);

        // Update progress bar
        updateProgressBar(totalBytes);
    },
    onComplete: () => {
        console.log('Download complete!');
        console.log('Total chunks:', chunks.length);
        console.log('Total size:', totalBytes, 'bytes');

        // Combine chunks if needed
        const combined = new Uint8Array(totalBytes);
        let offset = 0;
        for (const chunk of chunks) {
            combined.set(chunk, offset);
            offset += chunk.length;
        }
    },
});

console.log('Stream metadata:', streamResult.metadata);
```

### Manual Stream Reading

```typescript
// Advanced manual stream control
const streamResult = await apiStream({
    url: 'https://api.example.com/events',
    operation: 'EventStream',
});

if (streamResult.success && streamResult.reader) {
    const decoder = new TextDecoder();
    let buffer = '';

    try {
        while (true) {
            const { done, value } = await streamResult.reader.read();

            if (done) break;

            if (value) {
                // Convert bytes to text and buffer incomplete lines
                const text = decoder.decode(value, { stream: true });
                buffer += text;

                // Process complete lines
                const lines = buffer.split('\n');
                buffer = lines.pop() || ''; // Keep incomplete line

                for (const line of lines) {
                    if (line.trim()) {
                        try {
                            const event = JSON.parse(line);
                            console.log('Event:', event);
                            handleEvent(event);
                        } catch (parseError) {
                            console.warn('Invalid JSON line:', line);
                        }
                    }
                }
            }
        }

        // Process any remaining buffer content
        if (buffer.trim()) {
            try {
                const event = JSON.parse(buffer);
                handleEvent(event);
            } catch (parseError) {
                console.warn('Invalid final JSON:', buffer);
            }
        }
    } catch (error) {
        console.error('Stream processing error:', error);
    }
}
```

### Error Handling

```typescript
const streamResult = await apiStream({
    url: 'https://api.example.com/unreliable-stream',
    timeout: 15000,
    onData: (chunk) => {
        console.log('Data chunk received:', chunk.length);
    },
    onComplete: () => {
        console.log('Stream completed successfully');
    },
});

// Comprehensive error handling
if (streamResult.error) {
    switch (streamResult.error.code) {
        case 'TIMEOUT':
            console.error(
                'Stream timed out after',
                streamResult.error.details.timeout,
                'ms'
            );
            // Implement retry logic
            break;

        case 'NETWORK_ERROR':
            console.error('Network error:', streamResult.error.message);
            // Check connectivity, show offline message
            break;

        case 'NO_BODY':
            console.error('Server returned empty response');
            // Handle empty response scenario
            break;

        case 'STREAM_ERROR':
            console.error(
                'Stream processing error:',
                streamResult.error.details
            );
            // Handle stream-specific errors
            break;

        default:
            if (streamResult.error.status) {
                console.error(
                    `HTTP ${streamResult.error.status}:`,
                    streamResult.error.message
                );
                // Handle specific HTTP errors
                if (streamResult.error.status === 401) {
                    // Refresh authentication
                } else if (streamResult.error.status >= 500) {
                    // Server error, implement retry
                }
            } else {
                console.error('Unknown error:', streamResult.error.message);
            }
    }
}

// Check for additional errors during stream processing
if (streamResult.errors.length > 1) {
    console.log('Additional errors occurred:');
    streamResult.errors.forEach((error, index) => {
        console.log(`Error ${index + 1}:`, error.message);
    });
}

// Log performance metrics
console.log('Stream metrics:', {
    duration: streamResult.metadata.duration,
    operation: streamResult.metadata.operation,
    url: streamResult.metadata.url,
    timestamp: streamResult.metadata.timestamp,
});
```

## Error Codes Reference

| Code            | Description                    | Typical Cause                            | Recommended Action         |
| --------------- | ------------------------------ | ---------------------------------------- | -------------------------- |
| `TIMEOUT`       | Request exceeded timeout limit | Network latency, server unresponsiveness | Retry with longer timeout  |
| `NETWORK_ERROR` | Network connectivity issue     | No internet, DNS failure, server down    | Check connectivity, retry  |
| `PARSE_ERROR`   | Failed to parse response       | Invalid JSON, wrong response type        | Verify API response format |
| `NO_BODY`       | Response body is null/empty    | Server returned empty response           | Check API endpoint         |
| `STREAM_ERROR`  | Stream processing error        | Stream corruption, reader error          | Reset stream, retry        |
| `UNKNOWN_ERROR` | Unhandled error condition      | Unexpected exception                     | Log details, investigate   |

## Best Practices

### Stream Management

1. **Always check success status**: Verify `streamResult.success` before using stream/reader
2. **Handle stream cleanup**: Close readers and streams when done
3. **Implement proper timeouts**: Set reasonable timeout values for your use case
4. **Monitor stream errors**: Check both `error` and `errors` arrays for comprehensive error handling

### Performance Optimization

1. **Use callbacks for real-time processing**: Implement `onData` and `onComplete` for immediate data handling
2. **Buffer management**: Implement efficient buffering for text-based streams
3. **Chunk size considerations**: Process chunks appropriately based on data type
4. **Memory management**: Be mindful of memory usage with large streams

### Error Handling

1. **Implement retry logic**: Use exponential backoff for failed requests
2. **Handle specific error codes**: Provide targeted responses for different error types
3. **Log metadata**: Include operation metadata in error logs for debugging
4. **User feedback**: Provide meaningful error messages based on error codes

### Security

1. **Use HTTPS**: Always use secure connections for production
2. **Validate streamed data**: Always validate received data before processing
3. **Authentication headers**: Include proper tokens in `requestHeaders`
4. **Input sanitization**: Sanitize any data derived from stream content

### Monitoring

1. **Track performance metrics**: Use metadata for monitoring stream performance
2. **Error rate monitoring**: Track error frequencies and types
3. **Bandwidth usage**: Monitor data transfer amounts and rates
4. **Connection reliability**: Track success/failure ratios for different endpoints
