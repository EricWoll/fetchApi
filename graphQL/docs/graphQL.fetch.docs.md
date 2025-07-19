# GraphQL API Functions Documentation

A comprehensive TypeScript library for making GraphQL requests using all standard HTTP methods with consistent error handling, metadata tracking, and type safety.

## Table of Contents

1. [Overview](#overview)
2. [Core Interfaces](#core-interfaces)
    - [GraphQLOptions](#graphqloptions)
    - [GraphQLResult](#graphqlresult)
    - [GraphQLError](#graphqlerror)
3. [API Functions](#api-functions)
    - [apiGetGraphQL](#apigetgraphql)
    - [apiPostGraphQL](#apipostgraphql)
    - [apiPutGraphQL](#apiputgraphql)
    - [apiDeleteGraphQL](#apideletegraphql)
    - [apiPatchGraphQL](#apipatchgraphql)
    - [apiHeadGraphQL](#apiheadgraphql)
    - [apiOptionsGraphQL](#apioptionsgraphql)
4. [Error Handling](#error-handling)
5. [Usage Examples](#usage-examples)
    - [Basic Query (GET)](#basic-query-get)
    - [Mutation (POST)](#mutation-post)
    - [Update Mutation (PUT)](#update-mutation-put)
    - [Delete Mutation (DELETE)](#delete-mutation-delete)
    - [Partial Update (PATCH)](#partial-update-patch)
    - [Endpoint Health Check (HEAD)](#endpoint-health-check-head)
    - [Capability Discovery (OPTIONS)](#capability-discovery-options)
6. [Best Practices](#best-practices)
7. [Error Scenarios](#error-scenarios)
8. [TypeScript Integration](#typescript-integration)

## Overview

This library provides a complete set of functions for interacting with GraphQL endpoints using all standard HTTP methods. Each function returns a consistent result structure with comprehensive error handling, metadata tracking, and TypeScript support.

### Key Features

-   **Complete HTTP Method Support**: GET, POST, PUT, DELETE, PATCH, HEAD, OPTIONS
-   **Type Safety**: Full TypeScript support with generic return types
-   **Consistent Error Handling**: Unified error structure across all methods
-   **GraphQL-Specific Features**: Built-in support for GraphQL errors, extensions, and introspection
-   **Metadata Tracking**: Detailed request/response metadata including timing and retry information
-   **Timeout Support**: Configurable request timeouts with proper cleanup
-   **Flexible Parameter Handling**: Support for variables, operation names, and custom headers

## Core Interfaces

### GraphQLOptions

The main configuration interface used by most GraphQL functions.

```typescript
interface GraphQLOptions {
    url: string; // GraphQL endpoint URL
    query: string; // GraphQL query/mutation string
    variables?: Record<string, any>; // Query variables
    operationName?: string; // Optional operation name
    requestHeaders?: Record<string, string>; // Custom HTTP headers
    operation?: string; // Human-readable operation description
    timeout?: number; // Request timeout in milliseconds (default: 30000)
}
```

### GraphQLResult

The return type for all GraphQL operations.

```typescript
interface GraphQLResult<T> extends ApiResult<T> {
    data: T | null; // GraphQL response data
    isFetching: boolean; // Request in progress indicator
    error: ApiError | null; // Primary error (if any)
    errors: ApiError[]; // All errors encountered
    success: boolean; // Overall success indicator
    extensions?: any; // GraphQL extensions data
    metadata: ApiMetadata; // Request metadata
}
```

### GraphQLError

GraphQL-specific error format from the GraphQL specification.

```typescript
interface GraphQLError {
    message: string; // Error message
    locations?: Array<{
        // Source locations where error occurred
        line: number;
        column: number;
    }>;
    path?: Array<string | number>; // Path to the field that caused the error
    extensions?: any; // Additional error data
}
```

## API Functions

### apiGetGraphQL

Executes GraphQL queries using HTTP GET with parameters encoded in the URL.

```typescript
function apiGetGraphQL<T>(options: GraphQLOptions): Promise<GraphQLResult<T>>;
```

**Use Cases:**

-   Simple queries without sensitive data
-   Cacheable read-only operations
-   CDN-friendly requests
-   Browser-bookmarkable queries

**Parameters are URL-encoded as:**

-   `query`: The GraphQL query string
-   `variables`: JSON-stringified variables object
-   `operationName`: Operation name (if provided)

### apiPostGraphQL

Executes GraphQL operations using HTTP POST with JSON body (most common method).

```typescript
function apiPostGraphQL<T>(options: GraphQLOptions): Promise<GraphQLResult<T>>;
```

**Use Cases:**

-   Standard GraphQL queries and mutations
-   Operations with sensitive data in variables
-   Large queries that exceed URL length limits
-   File uploads (with multipart encoding)

### apiPutGraphQL

Executes GraphQL operations using HTTP PUT, typically for idempotent mutations.

```typescript
function apiPutGraphQL<T>(options: GraphQLOptions): Promise<GraphQLResult<T>>;
```

**Use Cases:**

-   Create or replace operations
-   Idempotent mutations
-   RESTful-style GraphQL endpoints
-   Full resource updates

### apiDeleteGraphQL

Executes GraphQL operations using HTTP DELETE for deletion mutations.

```typescript
function apiDeleteGraphQL<T>(
    options: GraphQLOptions
): Promise<GraphQLResult<T>>;
```

**Use Cases:**

-   Delete mutations
-   Resource removal operations
-   RESTful-style GraphQL endpoints
-   Cleanup operations

### apiPatchGraphQL

Executes GraphQL operations using HTTP PATCH for partial updates.

```typescript
function apiPatchGraphQL<T>(options: GraphQLOptions): Promise<GraphQLResult<T>>;
```

**Use Cases:**

-   Partial update mutations
-   Field-specific modifications
-   Incremental changes
-   RESTful-style GraphQL endpoints

### apiHeadGraphQL

Checks GraphQL endpoint availability without retrieving data.

```typescript
function apiHeadGraphQL(
    options: Omit<GraphQLOptions, 'query' | 'variables' | 'operationName'>
): Promise<ApiHeadResult>;
```

**Use Cases:**

-   Health checks
-   Endpoint availability testing
-   CORS preflight verification
-   Network connectivity testing

**Returns `ApiHeadResult` with:**

-   `headers`: Response headers
-   `status`: HTTP status code
-   `statusText`: HTTP status text
-   Standard ApiResult properties

### apiOptionsGraphQL

Discovers GraphQL endpoint capabilities and CORS settings.

```typescript
function apiOptionsGraphQL(
    options: Omit<GraphQLOptions, 'query' | 'variables' | 'operationName'>
): Promise<ApiOptionsResult>;
```

**Use Cases:**

-   CORS configuration discovery
-   Supported HTTP methods detection
-   API capability exploration
-   Client configuration automation

**Returns `ApiOptionsResult` with:**

-   `allowedMethods`: Array of supported HTTP methods
-   `headers`: Response headers (including CORS headers)
-   `status`: HTTP status code
-   `statusText`: HTTP status text
-   Standard ApiResult properties

## Error Handling

All functions implement comprehensive error handling:

### HTTP Errors

-   Non-2xx status codes are captured with full response details
-   Network errors (connection failures, timeouts) are properly categorized
-   Timeout errors include the configured timeout duration

### GraphQL Errors

-   GraphQL errors from the response are parsed and included in the `errors` array
-   The first GraphQL error becomes the primary `error`
-   Original GraphQL error structure is preserved in error details

### Error Categories

-   `GRAPHQL_ERROR`: Errors returned by the GraphQL server
-   `TIMEOUT`: Request exceeded the configured timeout
-   `NETWORK_ERROR`: Network connectivity issues
-   `PARSE_ERROR`: Response parsing failures
-   `UNKNOWN_ERROR`: Unexpected errors

## Usage Examples

### Basic Query (GET)

```typescript
// Simple user query
const result = await apiGetGraphQL<{ user: { name: string; email: string } }>({
    url: 'https://api.example.com/graphql',
    query: `
        query GetUser($id: ID!) {
            user(id: $id) {
                name
                email
            }
        }
    `,
    variables: { id: '123' },
    operationName: 'GetUser',
    timeout: 5000,
});

if (result.success) {
    console.log('User:', result.data?.user);
} else {
    console.error('Error:', result.error?.message);
}
```

### Mutation (POST)

```typescript
// Create user mutation
const result = await apiPostGraphQL<{
    createUser: { id: string; name: string };
}>({
    url: 'https://api.example.com/graphql',
    query: `
        mutation CreateUser($input: CreateUserInput!) {
            createUser(input: $input) {
                id
                name
                email
            }
        }
    `,
    variables: {
        input: {
            name: 'John Doe',
            email: 'john@example.com',
        },
    },
    requestHeaders: {
        Authorization: 'Bearer token123',
    },
});
```

### Update Mutation (PUT)

```typescript
// Replace user data
const result = await apiPutGraphQL<{ replaceUser: { id: string } }>({
    url: 'https://api.example.com/graphql',
    query: `
        mutation ReplaceUser($id: ID!, $userData: UserInput!) {
            replaceUser(id: $id, userData: $userData) {
                id
                name
                email
                updatedAt
            }
        }
    `,
    variables: {
        id: '123',
        userData: {
            name: 'Jane Doe',
            email: 'jane@example.com',
        },
    },
});
```

### Delete Mutation (DELETE)

```typescript
// Delete user
const result = await apiDeleteGraphQL<{ deleteUser: { success: boolean } }>({
    url: 'https://api.example.com/graphql',
    query: `
        mutation DeleteUser($id: ID!) {
            deleteUser(id: $id) {
                success
                message
            }
        }
    `,
    variables: { id: '123' },
});
```

### Partial Update (PATCH)

```typescript
// Update specific user fields
const result = await apiPatchGraphQL<{ updateUser: { id: string } }>({
    url: 'https://api.example.com/graphql',
    query: `
        mutation UpdateUser($id: ID!, $changes: UserPatch!) {
            updateUser(id: $id, changes: $changes) {
                id
                name
                email
                updatedAt
            }
        }
    `,
    variables: {
        id: '123',
        changes: {
            email: 'newemail@example.com',
        },
    },
});
```

### Endpoint Health Check (HEAD)

```typescript
// Check if GraphQL endpoint is accessible
const result = await apiHeadGraphQL({
    url: 'https://api.example.com/graphql',
    requestHeaders: {
        Authorization: 'Bearer token123',
    },
});

if (result.success) {
    console.log('Endpoint is healthy');
    console.log('Server:', result.headers['server']);
} else {
    console.error('Endpoint unavailable:', result.status);
}
```

### Capability Discovery (OPTIONS)

```typescript
// Discover endpoint capabilities
const result = await apiOptionsGraphQL({
    url: 'https://api.example.com/graphql',
});

if (result.success) {
    console.log('Supported methods:', result.allowedMethods);
    console.log('CORS origin:', result.headers['access-control-allow-origin']);
} else {
    console.error('Failed to get capabilities');
}
```

## Best Practices

### Method Selection

-   **GET**: Use for simple, cacheable queries without sensitive data
-   **POST**: Default choice for most GraphQL operations
-   **PUT**: Use for complete resource replacement mutations
-   **DELETE**: Use for deletion operations
-   **PATCH**: Use for partial updates
-   **HEAD**: Use for health checks and connectivity testing
-   **OPTIONS**: Use for capability discovery and CORS preflight

### Error Handling

```typescript
const result = await apiPostGraphQL<MyDataType>({...});

// Check overall success
if (result.success) {
    // Handle successful response
    console.log(result.data);
} else {
    // Handle errors
    if (result.error?.code === 'TIMEOUT') {
        console.log('Request timed out, try again later');
    } else if (result.error?.code === 'GRAPHQL_ERROR') {
        console.log('GraphQL error:', result.error.message);
    } else {
        console.log('Network or other error:', result.error?.message);
    }
}

// Check for GraphQL-specific errors
if (result.errors.length > 0) {
    result.errors.forEach(error => {
        if (error.code === 'GRAPHQL_ERROR') {
            console.log('Field error:', error.details?.path);
        }
    });
}
```

### Performance Optimization

```typescript
// Use appropriate timeouts
const quickQuery = await apiGetGraphQL({
    // ... query options
    timeout: 5000, // 5 seconds for simple queries
});

const complexMutation = await apiPostGraphQL({
    // ... mutation options
    timeout: 60000, // 60 seconds for complex operations
});

// Cache GET requests when possible
const cacheableQuery = await apiGetGraphQL({
    // ... query options
    requestHeaders: {
        'Cache-Control': 'max-age=300', // 5 minutes
    },
});
```

### Security Considerations

```typescript
// Always use HTTPS in production
const secureResult = await apiPostGraphQL({
    url: 'https://api.example.com/graphql', // HTTPS
    query: '...',
    requestHeaders: {
        Authorization: `Bearer ${token}`,
        'X-API-Key': apiKey,
    },
});

// Avoid sensitive data in GET requests
// DON'T do this:
// apiGetGraphQL({ variables: { password: 'secret' } })

// DO this instead:
// apiPostGraphQL({ variables: { password: 'secret' } })
```

## Error Scenarios

### Network Errors

```typescript
// Timeout error
{
    success: false,
    error: {
        message: "GraphQL POST request failed: Request timeout after 30000ms",
        code: "TIMEOUT",
        status: 0
    }
}

// Network connectivity error
{
    success: false,
    error: {
        message: "GraphQL POST request failed: Network error - check internet connection",
        code: "NETWORK_ERROR",
        status: 0
    }
}
```

### HTTP Errors

```typescript
// 401 Unauthorized
{
    success: false,
    error: {
        message: "GraphQL POST request failed: HTTP 401: Unauthorized",
        code: "401",
        status: 401
    }
}

// 500 Internal Server Error
{
    success: false,
    error: {
        message: "GraphQL POST request failed: HTTP 500: Internal Server Error",
        code: "500",
        status: 500
    }
}
```

### GraphQL Errors

```typescript
// Field validation error
{
    success: false,
    data: null,
    errors: [{
        message: "GraphQL error: Field 'email' is required",
        code: "GRAPHQL_ERROR",
        details: {
            message: "Field 'email' is required",
            locations: [{ line: 3, column: 5 }],
            path: ["createUser", "email"]
        }
    }]
}
```

## TypeScript Integration

### Generic Type Usage

```typescript
// Define your data types
interface User {
    id: string;
    name: string;
    email: string;
    createdAt: string;
}

interface CreateUserResponse {
    createUser: User;
}

// Use with type safety
const result = await apiPostGraphQL<CreateUserResponse>({
    url: 'https://api.example.com/graphql',
    query: '...',
});

// TypeScript knows the shape of result.data
if (result.success && result.data) {
    const user: User = result.data.createUser; // Type-safe
    console.log(user.name); // No type errors
}
```

### Custom Error Types

```typescript
// Extend base interfaces for specific use cases
interface CustomGraphQLResult<T> extends GraphQLResult<T> {
    customField?: string;
}

// Type guards for error handling
function isGraphQLError(error: ApiError): boolean {
    return error.code === 'GRAPHQL_ERROR';
}

function isNetworkError(error: ApiError): boolean {
    return error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT';
}
```

### Union Types for Multiple Operations

```typescript
type UserOperation =
    | { createUser: User }
    | { updateUser: User }
    | { deleteUser: { success: boolean } };

const result = await apiPostGraphQL<UserOperation>({
    url: 'https://api.example.com/graphql',
    query: dynamicQuery,
    variables: dynamicVariables,
});

// Handle different response shapes
if (result.success && result.data) {
    if ('createUser' in result.data) {
        console.log('Created user:', result.data.createUser.name);
    } else if ('updateUser' in result.data) {
        console.log('Updated user:', result.data.updateUser.name);
    } else if ('deleteUser' in result.data) {
        console.log('Deletion success:', result.data.deleteUser.success);
    }
}
```
