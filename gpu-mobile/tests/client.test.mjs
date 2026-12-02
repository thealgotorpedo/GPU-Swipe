import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, createClient, normalizeBase } from '../src/client.mjs';
const response = (body, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status });
test('protected requests use the configured origin and stored bearer token', async () => {
  let received;
  const client = createClient({ baseUrl: 'https://gpu.example/', getToken: async () => 'session', fetcher: async (...args) => { received = args; return response({ id: 'thread' }, 201); } });
  assert.deepEqual(await client('conversations', 'POST', { listingId: 'gpu' }), { id: 'thread' });
  assert.equal(received[0], 'https://gpu.example/api/conversations');
  assert.equal(received[1].headers.Authorization, 'Bearer session');
  assert.deepEqual(JSON.parse(received[1].body), { listingId: 'gpu' });
});
test('public recovery requests never send a saved bearer token', async () => {
  const client = createClient({ baseUrl: 'https://gpu.example', getToken: () => { throw Error('should not read token'); }, fetcher: async (_url, options) => { assert.equal(options.headers.Authorization, undefined); return response({ message: 'sent' }); } });
  assert.equal((await client('password/forgot', 'POST', { email: 'a@b.co' }, false)).message, 'sent');
});
test('204 listing deletion succeeds without parsing JSON', async () => {
  const client = createClient({ baseUrl: 'https://gpu.example', getToken: async () => 'x', fetcher: async () => response(null, 204) });
  assert.equal(await client('listings/123', 'DELETE'), null);
});
test('expired sessions retain 401 status for the app sign-out handler', async () => {
  const client = createClient({ baseUrl: 'https://gpu.example', getToken: async () => 'x', fetcher: async () => response({ error: 'Invalid or expired token.' }, 401) });
  await assert.rejects(client('profile'), error => error instanceof ApiError && error.status === 401);
});
test('duplicate rating errors preserve the backend message and 409', async () => {
  const client = createClient({ baseUrl: 'https://gpu.example', getToken: async () => 'x', fetcher: async () => response({ error: 'You already rated this listing.' }, 409) });
  await assert.rejects(client('listings/x/rating', 'POST', { score: 5 }), error => error.status === 409 && error.message === 'You already rated this listing.');
});
test('HTML proxy errors produce an actionable error', async () => {
  const client = createClient({ baseUrl: 'https://gpu.example', getToken: async () => null, fetcher: async () => new Response('<html>error</html>', { status: 502 }) });
  await assert.rejects(client('profile'), error => error.status === 502 && /proxy/.test(error.message));
});
test('network failure and request timeout reject cleanly', async () => {
  const offline = createClient({ baseUrl: 'https://gpu.example', getToken: async () => null, fetcher: async () => { throw Error('offline'); } });
  await assert.rejects(offline('profile'), /Could not reach/);
  const timeout = createClient({ baseUrl: 'https://gpu.example', getToken: async () => null, timeoutMs: 5, fetcher: (_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(Error('aborted')))) });
  await assert.rejects(timeout('profile'), /Could not reach/);
});
test('invalid or missing origins fail before fetching', () => {
  for (const value of ['', 'localhost:3000', 'https://example.com/api', 'https://user:pass@example.com', 'ftp://example.com', 'https://example.com?token=x']) assert.throws(() => normalizeBase(value));
  assert.equal(normalizeBase(' https://example.com/// '), 'https://example.com');
});
