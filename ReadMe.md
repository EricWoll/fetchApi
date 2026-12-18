# fetch-api

Small HTTP, GraphQL, streaming, Server-Sent Events and WebSocket helpers built on `fetch`.
No runtime dependencies. Works in browsers, Node 18+ (WebSocket needs Node 22+ or the `WebSocket` option), Deno and Bun, with or without a framework.

```ts
import { apiGet, apiPost, createClient } from 'fetch-api';

const res = await apiGet<User[]>({ url: '/api/users', urlQueryParams: { page: 1 }, timeout: 5000 });
if (res.success) console.log(res.data);
else console.error(res.error.code, res.error.message); // never throws
```

Every request returns `{ success, data, error, status, statusText, headers, metadata }`.
`error.code` is one of `HTTP_ERROR`, `NETWORK_ERROR`, `TIMEOUT`, `ABORTED`, `PARSE_ERROR`, `INVALID_REQUEST`, `GRAPHQL_ERROR`, `STREAM_ERROR`, `WEBSOCKET_ERROR`, `UNKNOWN_ERROR`.

## Request types

| Function | Notes |
|---|---|
| `apiGet` `apiPost` `apiPut` `apiPatch` `apiDelete` `apiHead` `apiOptions` | All built on `request()`. `apiOptions` adds `allowedMethods`. |
| `request({ method, ... })` | The core; use it for anything custom. |
| `apiFormData`, `apiFileUpload` | `onUploadProgress` (browser) switches to XHR. |
| `apiBatch` | Bounded concurrency, results in input order. |
| `apiPostGraphQL` `apiGetGraphQL` `apiPutGraphQL` `apiPatchGraphQL` `apiDeleteGraphQL` `apiHeadGraphQL` `apiOptionsGraphQL` | Partial data kept alongside `graphqlErrors`. |
| `apiStream` | Pull-based `ReadableStream`; slow consumers slow the download. |
| `apiSSE` | SSE over fetch: headers, POST, `Last-Event-ID`, reconnect. |
| `WebSocketClient`, `apiWebSocket` | Bounded reconnect with backoff, capped message queue. |
| `createClient({ baseUrl, headers, retry, cache, interceptors })` | Shared defaults, bounded LRU cache for GET. |

## Options common to every request

`url`, `urlQueryParams`, `requestHeaders`, `timeout` (ms, default 30000, covers reading the body), `signal`, `retry`, `credentials`, `cache`, `fetch` (swap the implementation), `responseType` (`json` `text` `blob` `arrayBuffer` `none`).

Retries apply to idempotent methods on network errors, timeouts and 408/429/5xx, honour `Retry-After`, and can be customised with `retryCondition`.

## Memory behaviour

- Each request's timer and abort listener are released in a `finally`, including on abort, error and timeout.
- A caller's `signal` can be shared by any number of requests without accumulating listeners.
- Cache, WebSocket queue and SSE events are all size-bounded.
- `apiStream`, `apiSSE` and `WebSocketClient` stop and release everything on `cancel()`, `close()` or `destroy()`, or when their `signal` aborts.

## React (optional)

```tsx
import { useApi } from 'fetch-api/react';
const { data, error, isFetching, refetch } = useApi((signal) => apiGet<User>({ url: `/users/${id}`, signal }), [id]);
```
The request is cancelled on unmount or when `id` changes, and is safe under Strict Mode. The core never imports React.

Vue, Svelte, Angular and plain JS just call the functions and pass an `AbortController` signal from their cleanup hook.

## Development

`npm test` builds and runs the suite against local HTTP and WebSocket servers.

## Security notes

- **Credentials stay on your origin.** A client created with `baseUrl` (or `allowedOrigins`) only sends its default headers to those origins. A request to any other origin, including `//host/path`, fails with `INVALID_REQUEST`, even if an interceptor changed the URL. Without `baseUrl`, nothing is enforced, so don't put secrets in `createClient({ headers })` if you pass untrusted URLs.
- **Bounded memory.** Error bodies are capped at 64 KiB. Set `maxResponseSize` (bytes) to reject larger successful responses with `RESPONSE_TOO_LARGE`, checked against `Content-Length` and while streaming. SSE events are capped by `maxEventSize`, and the cache and WebSocket queue are size-limited.
- **Secrets in URLs are masked** (`token`, `key`, `secret`, `password`, `auth`, `signature`, `session`, `code`, and similar) in `error.url` and `metadata.url`. The real request is unchanged.
- **Cache hygiene.** Responses with `Cache-Control: no-store` or `private`, `Set-Cookie`, or `Vary: *` are never cached. The cache key does not include cookies, so call `client.clearCache()` on logout or user switch. Cache hits return copies, so mutating one does not alter the cache.
- **Retries** apply only to idempotent methods unless you supply `retryCondition`.
- WebSocket `debug` logging prints event names only, never payloads. Incoming WebSocket message size is limited by the runtime, not this library.
