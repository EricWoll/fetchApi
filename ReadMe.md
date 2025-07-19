# HTTP API Fetch Library Documentation

## Overview

This HTTP API client library provides a comprehensive set of functions for making HTTP requests with built-in error handling, timeout management, and response parsing. It supports all standard HTTP methods (GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS) and various content types.

This library is a work in progress, meaning there will be more fetch types comming and that there **will** be bugs.

Feel free to contribute to this project and help make it better for all who use it!

**Key Features:**

-   TypeScript support with full type safety
-   Comprehensive error handling and reporting
-   Built-in timeout management
-   Multiple response type support (JSON, text, blob, arrayBuffer)
-   Request/response metadata tracking
-   Query parameter handling
-   Multiple content type support for request bodies

## Installation & Usage

Each fetch type has a docs markdown file. These files hold the installation and other files from **This** project for that fetch function needs in order to work.

The Documentation file for a specific fetch type (basic, extended, stream, etc.) has a **docs** folder. This folder contains the documentation for the fetch function for that type.

## Core Types

### HTTP Methods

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

Supported HTTP methods for API requests.

### Response Types

```typescript
type ResponseType = 'json' | 'blob' | 'arrayBuffer' | 'text';
```

-   `json` - Parse response as JSON (default)
-   `blob` - Return response as Blob object
-   `arrayBuffer` - Return response as ArrayBuffer
-   `text` - Return response as plain text

### Content Types

```typescript
type ContentType =
    | 'application/json'
    | 'application/x-www-form-urlencoded'
    | 'multipart/form-data'
    | 'text/plain';
```

Supported content types for request bodies.

## Interfaces

### ApiError

Represents an error that occurred during an API request.

```typescript
interface ApiError {
    message: string; // Human-readable error message
    status?: number; // HTTP status code (if available)
    code?: string; // Error code identifier
    details?: any; // Additional error details
    timestamp: string; // ISO timestamp when error occurred
    operation: string; // Description of the operation that failed
    url: string; // URL that was being requested
}
```

### ApiMetadata

Contains metadata about the API request and response.

```typescript
interface ApiMetadata {
    operation: string; // Description of the operation
    url: string; // Full URL that was requested
    duration: number; // Request duration in milliseconds
    timestamp: string; // ISO timestamp when request started
    retryCount?: number; // Number of retries (if applicable)
    method?: string; // HTTP method used
    requestSize?: number; // Size of request body in bytes
    responseSize?: number; // Size of response body in bytes
}
```

### ApiResult

Base result structure returned by all API functions.

```typescript
interface ApiResult<T> {
    data: T | null; // Response data (null if error occurred)
    isFetching: boolean; // Whether request is currently in progress
    error: ApiError | null; // Primary error (null if successful)
    errors: ApiError[]; // Array of all errors that occurred
    success: boolean; // Whether the request was successful
    metadata: ApiMetadata; // Request metadata
}
```
