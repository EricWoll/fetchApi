# HTTP API Client Library Documentation

## Table of Contents

-   [Overview](#overview)
-   [Installation & Usage](#installation--usage)
-   [Core Types](#core-types)
    -   [HTTP Methods](#http-methods)
    -   [Response Types](#response-types)
    -   [Content Types](#content-types)
-   [Interfaces](#interfaces)
    -   [ApiError](#apierror)
    -   [ApiMetadata](#apimetadata)
    -   [ApiResult](#apiresult)
-   [API Functions](#api-functions)
    -   [GET Requests](#get-requests)
    -   [POST Requests](#post-requests)
    -   [PUT Requests](#put-requests)
    -   [PATCH Requests](#patch-requests)
    -   [DELETE Requests](#delete-requests)
    -   [HEAD Requests](#head-requests)
    -   [OPTIONS Requests](#options-requests)
-   [Utility Functions](#utility-functions)
    -   [buildQueryString](#buildquerystring)
    -   [createApiError](#createapierror)
    -   [parseResponse](#parseresponse)
    -   [handleFetchError](#handlefetcherror)
-   [Error Handling](#error-handling)
-   [Examples](#examples)
    -   [Basic GET Request](#basic-get-request)
    -   [POST with JSON Body](#post-with-json-body)
    -   [File Upload with FormData](#file-upload-with-formdata)
    -   [Error Handling Example](#error-handling-example)
-   [Advanced Usage](#advanced-usage)
    -   [Custom Headers](#custom-headers)
    -   [Query Parameters](#query-parameters)
    -   [Timeout Configuration](#timeout-configuration)
    -   [Response Type Handling](#response-type-handling)

## Overview

This HTTP API client library provides a comprehensive set of functions for making HTTP requests with built-in error handling, timeout management, and response parsing. It supports all standard HTTP methods (GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS) and various content types.

**Key Features:**

-   TypeScript support with full type safety
-   Comprehensive error handling and reporting
-   Built-in timeout management
-   Multiple response type support (JSON, text, blob, arrayBuffer)
-   Request/response metadata tracking
-   Query parameter handling
-   Multiple content type support for request bodies

## Installation & Usage

```typescript
import {
    apiGet,
    apiPost,
    apiPut,
    apiPatch,
    apiDelete,
    apiHead,
    apiOptions,
} from './your-api-client';
```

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

## API Functions

### GET Requests

Performs HTTP GET requests for retrieving data.

```typescript
async function apiGet<T>(options: ApiGetOptions): Promise<ApiGetResult<T>>;
```

**Options:**

```typescript
interface ApiGetOptions {
    url: string; // Request URL
    urlQueryParams?: string | Record<string, string>; // Query parameters
    requestHeaders?: Record<string, string>; // Custom headers
    cache?: RequestCache; // Cache strategy
    responseType?: ResponseType; // Response parsing type
    operation?: string; // Operation description
    timeout?: number; // Timeout in milliseconds (default: 30000)
}
```

### POST Requests

Performs HTTP POST requests for creating or submitting data.

```typescript
async function apiPost<T, TBody = any>(
    options: ApiPostOptions<TBody>
): Promise<ApiPostResult<T>>;
```

**Options:**

```typescript
interface ApiPostOptions<TBody = any> {
    url: string; // Request URL
    body?: TBody; // Request body data
    urlQueryParams?: string | Record<string, string>; // Query parameters
    requestHeaders?: Record<string, string>; // Custom headers
    responseType?: ResponseType; // Response parsing type
    operation?: string; // Operation description
    timeout?: number; // Timeout in milliseconds
    contentType?: ContentType; // Content type for request body
}
```

### PUT Requests

Performs HTTP PUT requests for updating or replacing resources.

```typescript
async function apiPut<T, TBody = any>(
    options: ApiPutOptions<TBody>
): Promise<ApiPutResult<T>>;
```

Uses the same options interface as POST requests (`ApiPutOptions` mirrors `ApiPostOptions`).

### PATCH Requests

Performs HTTP PATCH requests for partial updates.

```typescript
async function apiPatch<T, TBody = any>(
    options: ApiPatchOptions<TBody>
): Promise<ApiPatchResult<T>>;
```

Uses the same options interface as POST requests (`ApiPatchOptions` mirrors `ApiPostOptions`).

### DELETE Requests

Performs HTTP DELETE requests for removing resources.

```typescript
async function apiDelete<T>(
    options: ApiDeleteOptions
): Promise<ApiDeleteResult<T>>;
```

**Options:**

```typescript
interface ApiDeleteOptions {
    url: string; // Request URL
    urlQueryParams?: string | Record<string, string>; // Query parameters
    requestHeaders?: Record<string, string>; // Custom headers
    responseType?: ResponseType; // Response parsing type
    operation?: string; // Operation description
    timeout?: number; // Timeout in milliseconds
}
```

### HEAD Requests

Performs HTTP HEAD requests to retrieve headers without response body.

```typescript
async function apiHead(options: ApiHeadOptions): Promise<ApiHeadResult>;
```

**Options:**

```typescript
interface ApiHeadOptions {
    url: string; // Request URL
    urlQueryParams?: string | Record<string, string>; // Query parameters
    requestHeaders?: Record<string, string>; // Custom headers
    cache?: RequestCache; // Cache strategy
    operation?: string; // Operation description
    timeout?: number; // Timeout in milliseconds
}
```

**Result:**

```typescript
interface ApiHeadResult extends Omit<ApiResult<never>, 'data'> {
    data: null; // Always null for HEAD requests
    headers: Record<string, string>; // Response headers
    status: number; // HTTP status code
    statusText: string; // HTTP status text
}
```

### OPTIONS Requests

Performs HTTP OPTIONS requests to discover allowed methods and capabilities.

```typescript
async function apiOptions(
    options: ApiOptionsOptions
): Promise<ApiOptionsResult>;
```

**Options:**

```typescript
interface ApiOptionsOptions {
    url: string; // Request URL
    urlQueryParams?: string | Record<string, string>; // Query parameters
    requestHeaders?: Record<string, string>; // Custom headers
    operation?: string; // Operation description
    timeout?: number; // Timeout in milliseconds
}
```

**Result:**

```typescript
interface ApiOptionsResult extends Omit<ApiResult<never>, 'data'> {
    data: null; // Always null for OPTIONS requests
    headers: Record<string, string>; // Response headers
    status: number; // HTTP status code
    statusText: string; // HTTP status text
    allowedMethods: string[]; // HTTP methods allowed by server
}
```

## Utility Functions

### buildQueryString

Converts query parameters to URL query string format.

```typescript
function buildQueryString(params: string | Record<string, string>): string;
```

**Parameters:**

-   `params` - Either a pre-formatted query string or an object of key-value pairs

**Returns:** URL-encoded query string

### createApiError

Creates a standardized ApiError object.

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

### parseResponse

Parses HTTP response based on specified response type.

```typescript
async function parseResponse<T>(
    response: Response,
    responseType: ResponseType,
    operation: string,
    url: string
): Promise<{ data: T | null; error: ApiError | null }>;
```

### handleFetchError

Converts native fetch errors into standardized ApiError objects.

```typescript
function handleFetchError(
    error: any,
    operation: string,
    url: string,
    timeout?: number
): ApiError;
```

Handles specific error types:

-   **AbortError** - Request timeout
-   **TypeError with "Failed to fetch"** - Network connectivity issues
-   **Other errors** - Generic error handling

## Error Handling

The library provides comprehensive error handling through multiple mechanisms:

1. **HTTP Status Errors** - Non-2xx responses are captured with status codes and server error messages
2. **Network Errors** - Connection failures, DNS resolution issues
3. **Timeout Errors** - Requests that exceed the specified timeout
4. **Parse Errors** - Failures in parsing response data
5. **Abort Errors** - Manually cancelled requests

All errors are standardized as `ApiError` objects with consistent structure and metadata.

## Examples

### Basic GET Request

```typescript
const result = await apiGet<User[]>({
    url: 'https://api.example.com/users',
    operation: 'Fetch users list',
});

if (result.success && result.data) {
    console.log('Users:', result.data);
} else if (result.error) {
    console.error('Error fetching users:', result.error.message);
}
```

### POST with JSON Body

```typescript
const newUser = { name: 'John Doe', email: 'john@example.com' };

const result = await apiPost<User, typeof newUser>({
    url: 'https://api.example.com/users',
    body: newUser,
    contentType: 'application/json',
    operation: 'Create new user',
});

if (result.success) {
    console.log('User created:', result.data);
}
```

### File Upload with FormData

```typescript
const formData = new FormData();
formData.append('file', fileBlob);
formData.append('description', 'Profile picture');

const result = await apiPost<UploadResponse>({
    url: 'https://api.example.com/upload',
    body: formData,
    contentType: 'multipart/form-data',
    operation: 'Upload file',
});
```

### Error Handling Example

```typescript
const result = await apiGet<ApiResponse>({
    url: 'https://api.example.com/data',
    timeout: 5000,
});

// Check for success
if (result.success && result.data) {
    return result.data;
}

// Handle specific error types
if (result.error) {
    switch (result.error.code) {
        case 'TIMEOUT':
            console.error('Request timed out after 5 seconds');
            break;
        case 'NETWORK_ERROR':
            console.error('Network connection failed');
            break;
        case '404':
            console.error('Resource not found');
            break;
        default:
            console.error('Request failed:', result.error.message);
    }
}

// Access metadata for debugging
console.log('Request took:', result.metadata.duration, 'ms');
console.log('Request URL:', result.metadata.url);
```

## Advanced Usage

### Custom Headers

```typescript
const result = await apiGet<Data>({
    url: 'https://api.example.com/protected',
    requestHeaders: {
        Authorization: 'Bearer your-token-here',
        'X-Custom-Header': 'custom-value',
    },
});
```

### Query Parameters

```typescript
// Using object format
const result = await apiGet<SearchResults>({
    url: 'https://api.example.com/search',
    urlQueryParams: {
        q: 'search term',
        limit: '10',
        offset: '0',
    },
});

// Using string format
const result2 = await apiGet<SearchResults>({
    url: 'https://api.example.com/search',
    urlQueryParams: 'q=search%20term&limit=10&offset=0',
});
```

### Timeout Configuration

```typescript
const result = await apiPost<Response>({
    url: 'https://api.example.com/long-process',
    body: data,
    timeout: 60000, // 60 seconds
    operation: 'Long running process',
});
```

### Response Type Handling

```typescript
// Download file as blob
const fileResult = await apiGet<Blob>({
    url: 'https://api.example.com/download/file.pdf',
    responseType: 'blob',
});

// Get raw text response
const textResult = await apiGet<string>({
    url: 'https://api.example.com/plain-text',
    responseType: 'text',
});

// Get binary data
const binaryResult = await apiGet<ArrayBuffer>({
    url: 'https://api.example.com/binary-data',
    responseType: 'arrayBuffer',
});
```
