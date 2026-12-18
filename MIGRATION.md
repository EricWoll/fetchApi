# Migrating from the first version

- Import from the package root (`fetch-api`) instead of copying files.
- `isFetching` and `ApiResult.errors` were removed from results. Use `useApi` or your own state for loading UI.
- `error.code` is now always a named code; HTTP failures are `HTTP_ERROR` with `error.status`.
- `responseType: 'text'` etc. unchanged; new `'none'`. 204 responses are `success: true, data: null`.
- `requestHeaders` accepts any `HeadersInit`; result `headers` is a `Headers` object.
- `apiStream` returns `stream` (or callbacks) plus `done` and `cancel()`; no separate `reader`.
- `apiSSE` is synchronous and returns a connection; `apiWebSocket` resolves to `{ success, connection }`.
- `StreamHandler` was removed: use `apiStream` for fetch streams, `apiSSE` for events and `WebSocketClient` for sockets.
- `WebSocketClient` no longer connects in the constructor; call `connect()`. `sendJSON` no longer double-encodes.
