import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocketServer } from 'ws';
import * as L from '../dist/index.js';

let hits = {};
const server = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x');
    const p = u.pathname;
    hits[p] = (hits[p] ?? 0) + 1;
    let body = '';
    q.on('data', (d) => (body += d));
    q.on('end', () => {
        if (p === '/204') { r.writeHead(204); return r.end(); }
        if (p === '/slowbody') { r.writeHead(200, { 'content-type': 'application/json' }); r.write('{"a":'); return; }
        if (p === '/text') return r.end('ok');
        if (p === '/flaky') {
            if (hits[p] < 3) { r.writeHead(503); return r.end('{"message":"busy"}'); }
            return r.end('{"ok":true}');
        }
        if (p === '/fail') { r.writeHead(500, { 'content-type': 'application/json' }); return r.end('{"message":"boom"}'); }
        if (p === '/gqlecho') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ data: { url: q.url } })); }
        if (p === '/allow') { r.writeHead(200, { allow: 'GET, POST' }); return r.end(); }
        if (p === '/gql') {
            r.writeHead(200, { 'content-type': 'application/json' });
            return r.end(JSON.stringify({ data: { a: 1 }, errors: [{ message: 'partial' }] }));
        }
        if (p === '/sse') {
            r.writeHead(200, { 'content-type': 'text/event-stream' });
            r.write(': hi\n\nid: 1\ndata: one\n\nevent: custom\ndata: a\ndata: b\n\n');
            return setTimeout(() => r.end(), 50);
        }
        if (p === '/infinite') { r.writeHead(200); return r.write('x'); }
        r.writeHead(200, { 'content-type': 'application/json' });
        r.end(JSON.stringify({ url: q.url, ct: q.headers['content-type'] ?? null, body: body.slice(0, 2000) }));
    });
});
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}`;
test.after(() => { server.closeAllConnections(); server.close(); });

test('204 is success with null data', async () => {
    const r = await L.apiDelete({ url: base + '/204' });
    assert.equal(r.success, true); assert.equal(r.data, null);
});
test('timeout covers the body', async () => {
    const t = Date.now();
    const r = await L.apiGet({ url: base + '/slowbody', timeout: 200 });
    assert.equal(r.error?.code, 'TIMEOUT'); assert.ok(Date.now() - t < 1000);
});
test('query strings merge', async () => {
    const r = await L.apiGet({ url: base + '/e?a=1#x', urlQueryParams: { b: '2', c: [1, 2], d: undefined } });
    assert.equal(r.data.url, '/e?a=1&b=2&c=1&c=2');
});
test('GET sends no content-type; header override not duplicated', async () => {
    assert.equal((await L.apiGet({ url: base + '/e' })).data.ct, null);
    const r = await L.apiPost({ url: base + '/e', body: { x: 1 }, requestHeaders: { 'content-type': 'application/json' } });
    assert.equal(r.data.ct, 'application/json');
});
test('circular body returns INVALID_REQUEST, no throw', async () => {
    const c = {}; c.self = c;
    assert.equal((await L.apiPost({ url: base + '/e', body: c })).error?.code, 'INVALID_REQUEST');
});
test('network error classified', async () => {
    assert.equal((await L.apiGet({ url: 'http://127.0.0.1:1' })).error?.code, 'NETWORK_ERROR');
});
test('http error uses body message', async () => {
    const r = await L.apiGet({ url: base + '/fail' });
    assert.equal(r.error.status, 500); assert.match(r.error.message, /boom/);
});
test('abort signal', async () => {
    const c = new AbortController(); setTimeout(() => c.abort(), 50);
    assert.equal((await L.apiGet({ url: base + '/slowbody', signal: c.signal })).error?.code, 'ABORTED');
});
test('retry on 503 for GET, not POST', async () => {
    hits = {};
    const r = await L.apiGet({ url: base + '/flaky', retry: { maxRetries: 3, retryDelay: 5 } });
    assert.equal(r.success, true); assert.equal(r.metadata.retryCount, 2);
    hits = {};
    const p = await L.apiPost({ url: base + '/flaky', retry: { maxRetries: 3, retryDelay: 5 } });
    assert.equal(p.success, false); assert.equal(hits['/flaky'], 1);
});
test('options / head', async () => {
    assert.deepEqual((await L.apiOptions({ url: base + '/allow' })).allowedMethods, ['GET', 'POST']);
    assert.equal((await L.apiHead({ url: base + '/e' })).success, true);
});
test('put/patch/delete/post bodies', async () => {
    for (const f of [L.apiPut, L.apiPatch, L.apiPost]) {
        assert.match((await f({ url: base + '/e', body: { z: 1 } })).data.body, /"z":1/);
    }
    const form = await L.apiPost({ url: base + '/e', body: { a: 'b' }, contentType: 'application/x-www-form-urlencoded' });
    assert.equal(form.data.body, 'a=b');
});
test('client: baseUrl, cache, invalidation, eviction', async () => {
    hits = {};
    const c = L.createClient({ baseUrl: base, cache: { ttl: 10000, maxEntries: 2 }, headers: { 'x-a': '1' } });
    await c.get('/e'); const hit = await c.get('/e');
    assert.equal(hits['/e'], 1); assert.equal(hit.metadata.fromCache, true);
    await c.post('/e', { body: {} });
    await c.get('/e'); assert.equal(hits['/e'], 3);
    await c.get('/a'); await c.get('/b'); await c.get('/e');
    assert.equal(hits['/e'], 4); // evicted
});
test('client interceptor throwing is contained', async () => {
    const c = L.createClient({ baseUrl: base, interceptors: [{ onRequest() { throw new Error('x'); } }] });
    assert.equal((await c.get('/e')).success, false);
});
test('batch: order, concurrency, partial failure', async () => {
    const r = await L.apiBatch({ baseUrl: base, maxConcurrency: 2, requests: [
        { id: 'a', method: 'GET', url: '/e' }, { id: 'b', method: 'GET', url: '/fail' },
        { id: 'c', method: 'GET', url: '/text', responseType: 'text' }, { id: 'd', method: 'POST', url: '/e', body: { q: 1 } } ] });
    assert.deepEqual(r.results.map((x) => x.id), ['a', 'b', 'c', 'd']);
    assert.equal(r.successCount, 3); assert.equal(r.failureCount, 1); assert.equal(r.results[2].data, 'ok');
    assert.equal((await L.apiBatch({ requests: [], maxConcurrency: 0 })).success, true);
});
test('graphql post/get and partial errors', async () => {
    const r = await L.apiPostGraphQL({ url: base + '/gql', query: '{a}' });
    assert.equal(r.error.code, 'GRAPHQL_ERROR'); assert.deepEqual(r.data, { a: 1 });
    const g = await L.apiGetGraphQL({ url: base + '/gqlecho', query: '{a}', variables: { x: 1 }, urlQueryParams: { k: 'v' } });
    assert.ok(/query=%7Ba%7D/.test(g.data.url) && /variables=/.test(g.data.url) && /k=v/.test(g.data.url));
    assert.equal((await L.apiOptionsGraphQL({ url: base + '/allow' })).allowedMethods.length, 2);
});
test('formData / fileUpload work in Node', async () => {
    const r = await L.apiFormData({ url: base + '/e', formData: { a: '1', n: 2 } });
    assert.match(r.data.ct, /^multipart\/form-data; boundary=/);
    const f = await L.apiFileUpload({ url: base + '/e', files: [new Blob(['x']), new Blob(['y'])], formData: { k: 'v' } });
    assert.match(f.data.body, /name="file1"/);
});
test('stream: callbacks, pull, cancel, abort', async () => {
    const got = []; let complete = false;
    const s = await L.apiStream({ url: base + '/sse', onData: (c) => got.push(c.length), onComplete: () => (complete = true) });
    assert.equal(await s.done, null); await new Promise((r) => setTimeout(r, 10));
    assert.ok(got.length > 0 && complete);
    const s2 = await L.apiStream({ url: base + '/infinite' });
    s2.cancel(); assert.equal(await s2.done, null);
    const c = new AbortController(); const s3 = await L.apiStream({ url: base + '/infinite', signal: c.signal });
    setTimeout(() => c.abort(), 30); assert.equal((await s3.done)?.code, 'ABORTED');
    const s4 = await L.apiStream({ url: base + '/infinite', idleTimeout: 100 });
    const reader = s4.stream.getReader(); await reader.read();
    await assert.rejects(reader.read()); assert.equal((await s4.done).code, 'TIMEOUT');
});
test('sse parser and connection', async () => {
    const out = []; const p = L.createSSEParser((m) => out.push(m));
    p.push('data: a\r'); p.push('\ndata: b\r\n\r\nevent: x\ndata:c\n\n');
    assert.deepEqual(out.map((m) => [m.event, m.data]), [['message', 'a\nb'], ['x', 'c']]);
    assert.throws(() => L.createSSEParser(() => {}, () => {}, 10).push('data: ' + 'x'.repeat(50)));
    const seen = []; const conn = L.apiSSE({ url: base + '/sse', reconnectAttempts: 0 });
    conn.addEventListener('message', (m) => seen.push(m.data)); conn.addEventListener('custom', (m) => seen.push(m.data));
    await conn.done;
    assert.deepEqual(seen, ['one', 'a\nb']);
});
test('websocket: retries bounded, no leaks, queue, JSON', async () => {
    const wss = new WebSocketServer({ port: 0 }); await new Promise((r) => wss.on('listening', r));
    const url = `ws://127.0.0.1:${wss.address().port}`;
    wss.on('connection', (s) => s.on('message', (m) => s.send(m.toString())));
    const c = new L.WebSocketClient({ url, heartbeatInterval: 0, WebSocket: (await import('ws')).WebSocket });
    c.send({ queued: 1 });
    const msgs = []; c.on('message', (m) => msgs.push(m.data));
    assert.equal(await c.connect(), true);
    await new Promise((r) => setTimeout(r, 100));
    assert.deepEqual(msgs, [{ queued: 1 }]);
    c.destroy(); wss.close();

    let disconnects = 0;
    const dead = new L.WebSocketClient({ url: 'ws://127.0.0.1:1', reconnectDelay: 10, reconnectAttempts: 3, WebSocket: (await import('ws')).WebSocket });
    dead.on('disconnect', () => disconnects++); dead.on('error', () => {});
    assert.equal(await dead.connect(), false);
    assert.equal(disconnects, 4); // 1 + 3 retries, then stops
    await new Promise((r) => setTimeout(r, 200)); assert.equal(disconnects, 4);
});
test('react hook module loads', async () => { assert.equal(typeof (await import('../dist/react.js')).useApi, 'function'); });
test('regression: review findings', async () => {
    // abort during retry backoff reports ABORTED
    const ac = new AbortController(); setTimeout(() => ac.abort(), 30);
    const r = await L.apiGet({ url: base + '/fail', signal: ac.signal, retry: { maxRetries: 3, retryDelay: 500 } });
    assert.equal(r.error.code, 'ABORTED');
    // cache returns isolated data; explicit undefined keeps defaults
    const c = L.createClient({ baseUrl: base, timeout: 5000, cache: { ttl: 10000 } });
    const a = await c.get('/e', { timeout: undefined }); a.data.url = 'mutated';
    assert.notEqual((await c.get('/e')).data.url, 'mutated');
    // BOM
    const out = []; const p = L.createSSEParser((m) => out.push(m.data)); p.push('\uFEFFdata: x\n\n'); assert.deepEqual(out, ['x']);
    // 204 ends SSE without reconnecting
    hits = {};
    const sse = L.apiSSE({ url: base + '/204', reconnectDelay: 5 }); assert.equal(await sse.done, null); assert.equal(hits['/204'], 1);
    const s = await L.apiStream({ url: base + '/204' }); assert.equal(s.success, true); assert.equal(await s.done, null);
    // ws: closing while connecting must not throw with the `ws` package
    const { WebSocket: W } = await import('ws');
    const dead = new L.WebSocketClient({ url: 'ws://10.255.255.1:9', timeout: 50, reconnectAttempts: 0, WebSocket: W });
    dead.on('error', () => {}); assert.equal(await dead.connect(), false);
    const d2 = new L.WebSocketClient({ url: 'ws://10.255.255.1:9', WebSocket: W }); d2.on('error', () => {}); d2.connect(); d2.destroy();
    await new Promise((r) => setTimeout(r, 100));
});
test('regression: Last-Event-ID survives events without ids', async () => {
    const seen = []; let n = 0;
    const s2 = http.createServer((q, r) => { seen.push(q.headers['last-event-id']); if (n >= 2) { r.writeHead(204); return r.end(); } r.writeHead(200, { 'content-type': 'text/event-stream' }); r.write(++n === 1 ? 'id: 5\ndata: a\n\n' : 'data: b\n\n'); r.end(); });
    await new Promise((r) => s2.listen(0, r));
    const conn = L.apiSSE({ url: `http://127.0.0.1:${s2.address().port}/`, reconnectAttempts: 2, reconnectDelay: 5 });
    await conn.done; s2.close();
    assert.equal(seen[1], '5'); assert.equal(seen[2], '5'); assert.equal(seen.length, 3);
});
test('security: default headers never leave the allowed origins', async () => {
    const seen = [];
    const other = http.createServer((q, r) => { seen.push(q.headers.authorization); r.end('{}'); });
    await new Promise((r) => other.listen(0, r));
    const otherUrl = `http://127.0.0.1:${other.address().port}`;
    const c = L.createClient({ baseUrl: base, headers: { authorization: 'Bearer SECRET' } });
    for (const u of [otherUrl + '/x', '//127.0.0.1:' + other.address().port + '/x']) {
        const r = await c.get(u);
        assert.equal(r.error?.code, 'INVALID_REQUEST');
    }
    assert.equal((await c.get(base + '/e')).success, true); // same origin, absolute: fine
    const ok = L.createClient({ baseUrl: base, allowedOrigins: [otherUrl], headers: { authorization: 'x' } });
    assert.equal((await ok.get(otherUrl + '/x')).success, true);
    const viaInterceptor = L.createClient({ baseUrl: base, interceptors: [{ onRequest: (o) => ({ ...o, url: otherUrl }) }] });
    assert.equal((await viaInterceptor.get('/e')).success, false);
    assert.deepEqual(seen, ['x']); // only the explicitly allowed call arrived
    other.close();
});
test('security: oversized responses are bounded', async () => {
    const big = http.createServer((q, r) => {
        const chunk = Buffer.alloc(1024 * 1024, 97);
        r.writeHead(q.url === '/err' ? 500 : 200, { 'content-type': 'text/plain' });
        for (let i = 0; i < 20; i++) r.write(chunk);
        r.end();
    });
    await new Promise((r) => big.listen(0, r));
    const u = `http://127.0.0.1:${big.address().port}`;
    const e = await L.apiGet({ url: u + '/err' });
    assert.equal(e.error.status, 500); assert.ok(String(e.error.details).length < 200);
    const t = await L.apiGet({ url: u + '/ok', responseType: 'text', maxResponseSize: 1024 * 1024 });
    assert.equal(t.error?.code, 'RESPONSE_TOO_LARGE');
    const fine = await L.apiGet({ url: u + '/ok', responseType: 'arrayBuffer', maxResponseSize: 64 * 1024 * 1024 });
    assert.equal(fine.data.byteLength, 20 * 1024 * 1024);
    big.closeAllConnections(); big.close();
});
test('security: secrets are redacted from error and metadata urls', async () => {
    const r = await L.apiGet({ url: 'http://127.0.0.1:1/x?api_key=ABC123&q=1&access_token=T#sig=Z' });
    for (const u of [r.error.url, r.metadata.url]) {
        assert.ok(!/ABC123|=T(&|#|$)|=Z/.test(u), u); assert.ok(u.includes('q=1'));
    }
    assert.equal(L.createClient().get ? true : false, true);
});
test('security: no-store / private / set-cookie responses are not cached', async () => {
    let n = 0;
    const s = http.createServer((q, r) => { n++; const h = { 'content-type': 'application/json' }; if (q.url === '/ns') h['cache-control'] = 'no-store'; if (q.url === '/pv') h['cache-control'] = 'private, max-age=60'; if (q.url === '/ck') h['set-cookie'] = 'a=b'; r.writeHead(200, h); r.end('{}'); });
    await new Promise((r) => s.listen(0, r));
    const c = L.createClient({ baseUrl: `http://127.0.0.1:${s.address().port}`, cache: { ttl: 60000 } });
    for (const p of ['/ns', '/pv', '/ck']) { await c.get(p); await c.get(p); }
    assert.equal(n, 6);
    await c.get('/plain'); await c.get('/plain'); assert.equal(n, 7);
    s.closeAllConnections(); s.close();
});
test('security: websocket debug logging does not print payloads', async () => {
    const logs = []; const orig = console.log; console.log = (...a) => logs.push(a.join(' '));
    const { WebSocket: W } = await import('ws'); const wss = new WebSocketServer({ port: 0 }); await new Promise((r) => wss.on('listening', r));
    wss.on('connection', (s) => s.send('{"token":"TOPSECRET"}'));
    const c = new L.WebSocketClient({ url: `ws://127.0.0.1:${wss.address().port}`, debug: true, heartbeatInterval: 0, WebSocket: W });
    c.on('message', () => {}); await c.connect(); await new Promise((r) => setTimeout(r, 100));
    c.destroy(); wss.close(); console.log = orig;
    assert.ok(logs.length > 0 && !logs.join().includes('TOPSECRET'));
});
