# API Utilities Documentation

A comprehensive TypeScript library for handling HTTP requests, file uploads, form data, and batch operations with robust error handling and metadata tracking.

## Table of Contents

1. [Overview](#overview)
2. [Core Types](#core-types)
    - [HTTP Method Types](#http-method-types)
    - [Response and Content Types](#response-and-content-types)
    - [Core Interfaces](#core-interfaces)
3. [Helper Functions](#helper-functions)
    - [buildQueryString](#buildquerystring)
    - [createApiError](#createapierror)
    - [parseResponse](#parseresponse)
    - [handleFetchError](#handlefetcherror)
4. [File Upload API](#file-upload-api)
    - [Interfaces](#file-upload-interfaces)
    - [apiFileUpload Function](#apifileupload-function)
5. [Form Data API](#form-data-api)
    - [Interfaces](#form-data-interfaces)
    - [apiFormData Function](#apiformdata-function)
6. [Batch Request API](#batch-request-api)
    - [Interfaces](#batch-request-interfaces)
    - [apiBatch Function](#apibatch-function)
7. [Error Handling](#error-handling)
8. [Usage Examples](#usage-examples)
9. [Best Practices](#best-practices)

## Overview

This library provides a robust set of utilities for handling various types of HTTP requests in TypeScript applications. It features:

-   **Comprehensive error handling** with detailed error information
-   **Metadata tracking** for performance monitoring and debugging
-   **File upload support** with progress tracking capabilities
-   **Form data handling** for both simple and complex form submissions
-   **Batch request processing** with concurrency control
-   **Type safety** throughout the entire API

## Core Types

### HTTP Method Types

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

Defines the supported HTTP methods for requests.

### Response and Content Types

```typescript
type ResponseType = 'json' | 'blob' | 'arrayBuffer' | 'text';
type ContentType =
    | 'application/json'
    | 'application/x-www-form-urlencoded'
    | 'multipart/form-data'
    | 'text/plain';
```

-   **ResponseType**: Specifies how the response should be parsed
-   **ContentType**: Defines the content type for request bodies

### Core Interfaces

#### ApiError

```typescript
interface ApiError {
    message: string;
    status?: number;
    code?: string;
    details?: any;
    timestamp: string;
    operation: string;
    url: string;
}
```

Represents a standardized error object with comprehensive context information.

**Properties:**

-   `message`: Human-readable error description
-   `status`: HTTP status code (if applicable)
-   `code`: Error code for programmatic handling
-   `details`: Additional error details or context
-   `timestamp`: ISO timestamp of when the error occurred
-   `operation`: Description of the operation that failed
-   `url`: The URL that was being accessed when the error occurred

#### ApiMetadata

```typescript
interface ApiMetadata {
    operation: string;
    url: string;
    duration: number;
    timestamp: string;
    retryCount?: number;
    method?: string;
    requestSize?: number;
    responseSize?: number;
}
```

Contains metadata about API requests for monitoring and debugging.

**Properties:**

-   `operation`: Description of the operation performed
-   `url`: The URL that was accessed
-   `duration`: Request duration in milliseconds
-   `timestamp`: ISO timestamp of when the request started
-   `retryCount`: Number of retries attempted (optional)
-   `method`: HTTP method used (optional)
-   `requestSize`: Size of the request payload in bytes (optional)
-   `responseSize`: Size of the response payload in bytes (optional)

#### ApiResult<T>

```typescript
interface ApiResult<T> {
    data: T | null;
    isFetching: boolean;
    error: ApiError | null;
    errors: ApiError[];
    success: boolean;
    metadata: ApiMetadata;
}
```

Generic result interface that wraps all API responses.

**Properties:**

-   `data`: The response data (null if error occurred)
-   `isFetching`: Indicates if the request is currently in progress
-   `error`: Primary error (null if successful)
-   `errors`: Array of all errors that occurred
-   `success`: Boolean indicating if the operation was successful
-   `metadata`: Request metadata for monitoring

## Helper Functions

### buildQueryString

```typescript
function buildQueryString(params: string | Record<string, string>): string;
```

Converts query parameters to a URL-encoded string.

**Parameters:**

-   `params`: Either a pre-formatted query string or an object of key-value pairs

**Returns:**

-   A URL-encoded query string

**Example:**

```typescript
buildQueryString({ page: '1', limit: '10' }); // Returns: "page=1&limit=10"
buildQueryString('page=1&limit=10'); // Returns: "page=1&limit=10"
```

### createApiError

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

Creates a standardized ApiError object with consistent structure.

**Parameters:**

-   `message`: Error message
-   `status`: HTTP status code (optional)
-   `code`: Error code (optional)
-   `details`: Additional error details (optional)
-   `operation`: Operation description (optional, defaults to "Unknown operation")
-   `url`: URL where error occurred (optional, defaults to "Unknown URL")

**Returns:**

-   A properly formatted ApiError object

### parseResponse

```typescript
async function parseResponse<T>(
    response: Response,
    responseType: ResponseType,
    operation: string,
    url: string
): Promise<{ data: T | null; error: ApiError | null }>;
```

Parses HTTP response based on the specified response type.

**Parameters:**

-   `response`: The fetch Response object
-   `responseType`: How to parse the response ('json', 'blob', 'arrayBuffer', 'text')
-   `operation`: Operation description for error context
-   `url`: URL for error context

**Returns:**

-   Object containing either parsed data or an error

### handleFetchError

```typescript
function handleFetchError(
    error: any,
    operation: string,
    url: string,
    timeout?: number
): ApiError;
```

Converts fetch errors into standardized ApiError objects.

**Parameters:**

-   `error`: The original error object
-   `operation`: Operation description
-   `url`: URL where error occurred
-   `timeout`: Timeout value (optional)

**Returns:**

-   A standardized ApiError object

## File Upload API

### File Upload Interfaces

#### ApiFileUploadOptions

```typescript
interface ApiFileUploadOptions {
    url: string;
    files: File | File[] | FileList;
    formData?: Record<string, string | number | boolean>;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    responseType?: ResponseType;
    operation?: string;
    timeout?: number;
    onUploadProgress?: (progressEvent: ProgressEvent) => void;
}
```

Configuration options for file upload operations.

#### ApiFileUploadResult<T>

```typescript
interface ApiFileUploadResult<T> extends ApiResult<T> {
    uploadProgress?: number;
}
```

Extends ApiResult with upload progress tracking.

### apiFileUpload Function

```typescript
async function apiFileUpload<T>(
    options: ApiFileUploadOptions
): Promise<ApiFileUploadResult<T>>;
```

Uploads files to a server endpoint with support for additional form data.

**Features:**

-   Supports single files, file arrays, or FileList objects
-   Additional form data can be included
-   Progress tracking (structure in place for future implementation)
-   Automatic multipart/form-data encoding
-   Extended timeout (60 seconds by default)

**Example:**

```typescript
const fileInput = document.getElementById('file') as HTMLInputElement;
const result = await apiFileUpload({
    url: '/api/upload',
    files: fileInput.files!,
    formData: { userId: '123', category: 'documents' },
    operation: 'Document upload',
});

if (result.success) {
    console.log('Upload successful:', result.data);
} else {
    console.error('Upload failed:', result.error?.message);
}
```

## Form Data API

### Form Data Interfaces

#### ApiFormDataOptions

```typescript
interface ApiFormDataOptions {
    url: string;
    formData: FormData | Record<string, string | number | boolean | File>;
    urlQueryParams?: string | Record<string, string>;
    requestHeaders?: Record<string, string>;
    responseType?: ResponseType;
    operation?: string;
    timeout?: number;
    method?: 'POST' | 'PUT' | 'PATCH';
}
```

Configuration options for form data submissions.

#### ApiFormDataResult<T>

```typescript
interface ApiFormDataResult<T> extends ApiResult<T> {}
```

Result type for form data operations (aliases ApiResult).

### apiFormData Function

```typescript
async function apiFormData<T>(
    options: ApiFormDataOptions
): Promise<ApiFormDataResult<T>>;
```

Submits form data to a server endpoint.

**Features:**

-   Accepts both FormData objects and plain objects
-   Supports files within form data
-   Configurable HTTP method (POST, PUT, PATCH)
-   Automatic content-type handling

**Example:**

```typescript
const result = await apiFormData({
    url: '/api/submit-form',
    formData: {
        name: 'John Doe',
        email: 'john@example.com',
        avatar: fileObject, // File object
        age: 25,
    },
    method: 'POST',
    operation: 'User registration',
});
```

## Batch Request API

### Batch Request Interfaces

#### ApiBatchRequestItem

```typescript
interface ApiBatchRequestItem {
    id: string;
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    url: string;
    body?: any;
    headers?: Record<string, string>;
    operation?: string;
}
```

Represents a single request within a batch operation.

#### ApiBatchOptions

```typescript
interface ApiBatchOptions {
    requests: ApiBatchRequestItem[];
    baseUrl?: string;
    timeout?: number;
    operation?: string;
    maxConcurrency?: number;
}
```

Configuration for batch request operations.

#### ApiBatchResultItem<T>

```typescript
interface ApiBatchResultItem<T = any> {
    id: string;
    success: boolean;
    data: T | null;
    error: ApiError | null;
    status?: number;
    duration: number;
}
```

Result for individual requests within a batch.

#### ApiBatchResult

```typescript
interface ApiBatchResult {
    results: ApiBatchResultItem[];
    isFetching: boolean;
    error: ApiError | null;
    errors: ApiError[];
    success: boolean;
    metadata: ApiMetadata;
    totalDuration: number;
    successCount: number;
    failureCount: number;
}
```

Comprehensive result object for batch operations.

### apiBatch Function

```typescript
async function apiBatch(options: ApiBatchOptions): Promise<ApiBatchResult>;
```

Executes multiple HTTP requests concurrently with configurable concurrency limits.

**Features:**

-   Concurrent request processing with configurable limits
-   Individual request timeout handling
-   Comprehensive result aggregation
-   Base URL support for relative request URLs
-   Detailed success/failure statistics

**Example:**

```typescript
const batchResult = await apiBatch({
    requests: [
        { id: 'user1', method: 'GET', url: '/api/users/1' },
        { id: 'user2', method: 'GET', url: '/api/users/2' },
        { id: 'posts', method: 'GET', url: '/api/posts' },
    ],
    baseUrl: 'https://api.example.com',
    maxConcurrency: 3,
    timeout: 10000,
    operation: 'Load dashboard data',
});

console.log(
    `${batchResult.successCount} succeeded, ${batchResult.failureCount} failed`
);
batchResult.results.forEach((result) => {
    if (result.success) {
        console.log(`${result.id}:`, result.data);
    } else {
        console.error(`${result.id} failed:`, result.error?.message);
    }
});
```

## Error Handling

The library provides comprehensive error handling with several error types:

### Error Types

1. **Network Errors**: Connection failures, DNS resolution issues
2. **Timeout Errors**: Request exceeded the specified timeout
3. **HTTP Errors**: Non-2xx status codes from the server
4. **Parse Errors**: Failed to parse response in the expected format
5. **Unknown Errors**: Unexpected errors not covered by other categories

### Error Structure

All errors follow the `ApiError` interface, providing:

-   Standardized error messages
-   HTTP status codes (when applicable)
-   Error categorization through codes
-   Detailed context information
-   Timestamps for debugging

### Error Codes

Common error codes used throughout the library:

-   `TIMEOUT`: Request exceeded timeout limit
-   `NETWORK_ERROR`: Network connectivity issues
-   `PARSE_ERROR`: Response parsing failures
-   `UNKNOWN_ERROR`: Unexpected errors
-   HTTP status codes (e.g., '404', '500') for server errors

## Usage Examples

### Basic File Upload

```typescript
// Single file upload
const fileInput = document.getElementById('fileInput') as HTMLInputElement;
const file = fileInput.files?.[0];

if (file) {
    const result = await apiFileUpload({
        url: '/api/upload/avatar',
        files: file,
        formData: { userId: '123' },
        operation: 'Avatar upload',
    });

    if (result.success) {
        console.log('Avatar uploaded successfully');
    }
}
```

### Multiple File Upload

```typescript
// Multiple file upload
const result = await apiFileUpload({
    url: '/api/upload/documents',
    files: Array.from(fileInput.files || []),
    formData: {
        category: 'legal',
        confidential: true,
    },
    timeout: 120000, // 2 minutes for large files
});
```

### Form Data Submission

```typescript
// Complex form with file
const formResult = await apiFormData({
    url: '/api/user/profile',
    method: 'PUT',
    formData: {
        name: 'Jane Doe',
        email: 'jane@example.com',
        profileImage: selectedFile,
        preferences: JSON.stringify({ theme: 'dark' }),
    },
});
```

### Batch Operations

```typescript
// Load multiple resources
const dashboardData = await apiBatch({
    requests: [
        {
            id: 'profile',
            method: 'GET',
            url: '/user/profile',
            operation: 'Load user profile',
        },
        {
            id: 'notifications',
            method: 'GET',
            url: '/notifications?unread=true',
            operation: 'Load notifications',
        },
        {
            id: 'stats',
            method: 'GET',
            url: '/analytics/summary',
            operation: 'Load statistics',
        },
    ],
    baseUrl: 'https://api.myapp.com',
    maxConcurrency: 2,
    timeout: 15000,
});

// Process results
const profile = dashboardData.results.find((r) => r.id === 'profile')?.data;
const notifications = dashboardData.results.find(
    (r) => r.id === 'notifications'
)?.data;
```

## Best Practices

### Error Handling

1. **Always check the success flag** before using response data
2. **Use the errors array** for comprehensive error information
3. **Implement retry logic** for transient errors (network, timeout)
4. **Log metadata** for performance monitoring

```typescript
const result = await apiFileUpload(options);

if (!result.success) {
    // Log all errors for debugging
    result.errors.forEach((error) => {
        console.error(`${error.operation} failed:`, error);
    });

    // Handle specific error types
    if (result.error?.code === 'TIMEOUT') {
        // Retry with longer timeout
    } else if (result.error?.code === 'NETWORK_ERROR') {
        // Show offline message
    }
}
```

### Performance

1. **Use appropriate timeouts** based on operation type
2. **Implement concurrency limits** for batch operations
3. **Monitor request duration** using metadata
4. **Consider request/response sizes** for optimization

### Security

1. **Validate file types and sizes** before upload
2. **Sanitize form data** before submission
3. **Use HTTPS** for sensitive operations
4. **Implement proper authentication headers**

### Monitoring

```typescript
// Example monitoring implementation
function logApiMetrics(metadata: ApiMetadata) {
    console.log(`${metadata.operation}: ${metadata.duration}ms`);

    // Send to analytics service
    analytics.track('api_request', {
        operation: metadata.operation,
        duration: metadata.duration,
        url: metadata.url,
        method: metadata.method,
    });
}

// Use with any API function
const result = await apiFileUpload(options);
logApiMetrics(result.metadata);
```
