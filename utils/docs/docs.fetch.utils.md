# API Utility Functions

This module provides helper functions for building query strings, handling API errors, parsing fetch responses, and managing fetch errors in a standardized and consistent way.

---

## Table of Contents

-   [Types Used](#types-used)
-   [buildQueryString](#buildquerystring)
-   [createApiError](#createapierror)
-   [parseResponse](#parseresponse)
-   [handleFetchError](#handlefetcherror)
-   [Example Usage](#example-usage)
-   [License](#license)

---

## Types Used

```ts
import { ApiError, ResponseType } from '../fetch.types';
```

-   `ApiError`: A structured error object containing message, code, status, timestamp, and metadata.
-   `ResponseType`: A union of strings representing expected response formats: `'json'`, `'text'`, `'blob'`, or `'arrayBuffer'`.

---

## `buildQueryString`

```ts
export function buildQueryString(
    params: string | Record<string, string>
): string;
```

### Description

Builds a URL-encoded query string from a key-value object. If a string is passed in, it returns the string as-is.

### Parameters

| Name     | Type                                 | Description                                    |
| -------- | ------------------------------------ | ---------------------------------------------- |
| `params` | `string` \| `Record<string, string>` | The input parameters as a string or an object. |

### Returns

-   `string` — A valid query string.

### Example

```ts
buildQueryString({ search: 'apple', sort: 'asc' });
// Returns: "search=apple&sort=asc"
```

---

## `createApiError`

```ts
export function createApiError(
    message: string,
    status?: number,
    code?: string,
    details?: any,
    operation?: string,
    url?: string
): ApiError;
```

### Description

Creates a standardized `ApiError` object, adding contextual metadata like operation name, URL, and a timestamp.

### Parameters

| Name        | Type      | Description                                        |
| ----------- | --------- | -------------------------------------------------- |
| `message`   | `string`  | Description of the error.                          |
| `status`    | `number?` | Optional HTTP status code.                         |
| `code`      | `string?` | Optional custom error code (e.g. `'PARSE_ERROR'`). |
| `details`   | `any?`    | Optional extra metadata about the error.           |
| `operation` | `string?` | Optional name of the operation being performed.    |
| `url`       | `string?` | Optional URL where the error occurred.             |

### Returns

-   `ApiError` — A structured object describing the error.

### Example

```ts
createApiError(
    'User not found',
    404,
    'USER_NOT_FOUND',
    {},
    'fetchUser',
    '/api/users/1'
);
```

---

## `parseResponse`

```ts
export async function parseResponse<T>(
    response: Response,
    responseType: ResponseType,
    operation: string,
    url: string
): Promise<{ data: T | null; error: ApiError | null }>;
```

### Description

Parses a fetch response using the specified format (JSON, text, blob, or arrayBuffer). Returns either the parsed data or a structured `ApiError`.

### Parameters

| Name           | Type           | Description                                        |
| -------------- | -------------- | -------------------------------------------------- |
| `response`     | `Response`     | The raw fetch API response.                        |
| `responseType` | `ResponseType` | Expected response format: `'json'`, `'text'`, etc. |
| `operation`    | `string`       | Operation name for logging or context.             |
| `url`          | `string`       | The request URL for context.                       |

### Returns

-   `Promise<{ data: T \| null; error: ApiError \| null }>` — An object containing either the data or a parse-related error.

### Example

```ts
const result = await parseResponse<UserData>(
    response,
    'json',
    'loadUser',
    '/api/user'
);

if (result.error) {
    console.error(result.error);
} else {
    console.log(result.data);
}
```

---

## `handleFetchError`

```ts
export function handleFetchError(
    error: any,
    operation: string,
    url: string,
    timeout?: number
): ApiError;
```

### Description

Converts a fetch exception into a structured `ApiError`, handling different types of common errors like timeouts and network failures.

### Parameters

| Name        | Type      | Description                                               |
| ----------- | --------- | --------------------------------------------------------- |
| `error`     | `any`     | The error caught from a failed `fetch()` operation.       |
| `operation` | `string`  | Name of the current operation (used for context).         |
| `url`       | `string`  | The URL of the fetch request.                             |
| `timeout`   | `number?` | Optional timeout value in milliseconds for error context. |

### Returns

-   `ApiError` — A structured error object with metadata and classification.

### Error Types Handled

-   `AbortError`: returns a timeout error.
-   `TypeError` with "Failed to fetch": returns a network error.
-   All others: returns an unknown error.

### Example

```ts
try {
    const res = await fetch('/api/data');
    // ...
} catch (err) {
    const error = handleFetchError(err, 'getData', '/api/data', 3000);
    console.error(error);
}
```

---

## Example Usage

```ts
const queryString = buildQueryString({ q: 'search', limit: '10' });

try {
    const response = await fetch(`/api/items?${queryString}`);
    const { data, error } = await parseResponse<Item[]>(
        response,
        'json',
        'getItems',
        '/api/items'
    );

    if (error) {
        console.error('API Error:', error);
    } else {
        console.log('Items:', data);
    }
} catch (err) {
    const apiError = handleFetchError(err, 'getItems', '/api/items', 5000);
    console.error('Network Error:', apiError);
}
```

---

## License

MIT (or your preferred license)
