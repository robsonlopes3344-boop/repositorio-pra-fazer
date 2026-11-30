import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
const port = 41000 + Math.floor(Math.random() * 10000);
const token = 'a'.repeat(40);
const child = spawn(process.execPath, ['--import', new URL('./mock-edge.mjs', import.meta.url).href, 'server.mjs'], {
  cwd: fileURLToPath(new URL('../', import.meta.url)), stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...process.env, PORT: String(port), ADMIN_TOKEN: token, EDGE_URL: 'https://mock.test/backend', EDGE_SECRET: 'b'.repeat(40) },
});
const base = 'http://127.0.0.1:' + port;
async function request(path, body, authorization = token) {
  const response = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST', headers: { authorization: 'Bearer ' + authorization, 'content-type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  return { status: response.status, data: await response.json() };
}
try {
  let ready = false;
  for (let i = 0; i < 50; i++) { try { if ((await request('/health')).status === 200) { ready = true; break; } } catch {} await delay(100); }
  assert.ok(ready, 'server started');
  assert.equal((await request('/v1/admin/keys', undefined, 'wrong')).status, 401);
  const rows = await request('/v1/admin/keys');
  assert.equal(rows.status, 200); assert.equal(rows.data[0].device_hash, 'a'.repeat(64));
  assert.equal((await request('/v1/admin/keys/1/set-device', { deviceHash: 'bad' })).status, 400);
  assert.equal((await request('/v1/admin/keys/1/set-device', { deviceHash: 'c'.repeat(64) })).status, 200);
  assert.equal((await request('/v1/admin/keys/invalid/set-device', { deviceHash: 'c'.repeat(64) })).status, 400);
  assert.equal((await request('/v1/admin/keys/1/set-expiry', { expiresAt: 'bad' })).status, 400);
  assert.equal((await request('/v1/admin/keys/1/set-expiry', { expiresAt: '2028-01-01T00:00:00.000Z' })).status, 200);
  assert.equal((await request('/v1/admin/keys/1/set-expiry', { expiresAt: null })).status, 200);
  assert.equal((await request('/v1/admin/keys/1/clear-specs', {})).status, 200);
  assert.equal((await request('/v1/admin/keys/1/reset-device', {})).status, 200);
  assert.equal((await request('/v1/admin/keys/delete-product', { product: 'freefire', confirm: 'incorrect' })).status, 400);
  assert.equal((await request('/v1/admin/keys/delete-product', { product: 'freefire', confirm: 'FREEFIRE' }, 'wrong')).status, 401);
  assert.deepEqual((await request('/v1/admin/keys/delete-product', { product: 'freefire', confirm: 'FREEFIRE' })).data, { deleted: 2 });
  assert.equal((await request('/v1/admin/keys/delete-all', { confirm: 'incorrect' })).status, 400);
  assert.equal((await request('/v1/admin/keys/delete-all', { confirm: 'EXCLUIR TODAS AS KEYS' }, 'wrong')).status, 401);
  assert.deepEqual((await request('/v1/admin/keys/delete-all', { confirm: 'EXCLUIR TODAS AS KEYS' })).data, { deleted: 3 });
  const batch = await request('/v1/admin/keys/batch', { product: 'fivem', count: 3, days: 30, label: 'test' });
  assert.equal(batch.status, 201); assert.equal(batch.data.keys.length, 3); assert.equal(new Set(batch.data.keys).size, 3);
  assert.ok(batch.data.keys.every(key => /^COLL-[A-F0-9]{24}$/.test(key)));
  const credentials = { username: 'testuser', password: 'test-password', device: 'd'.repeat(64), product: 'freefire' };
  const registered = await request('/v1/register', { ...credentials, key: batch.data.keys[0] });
  assert.equal(registered.status, 201);
  assert.equal((await request('/v1/login', { ...credentials, product: 'fivem' })).status, 401);
  assert.equal((await request('/v1/login', { ...credentials, device: 'e'.repeat(64) })).status, 401);
  assert.equal((await request('/v1/login', { ...credentials, password: 'wrong-password' })).status, 401);
  const login = await request('/v1/login', credentials); assert.equal(login.status, 200);
  const renewal = await request('/v1/session/verify', { session: login.data.session });
  assert.equal(renewal.status, 200); assert.equal(renewal.data.valid, true); assert.ok(renewal.data.session);
  assert.equal(renewal.data.expiresAt, '2030-01-02T03:04:05.000Z');
  assert.equal((await request('/v1/session/verify', { session: 'bad' })).status, 401);
  const oldClient = { username: 'oldclient', password: 'test-password', device: 'f'.repeat(64) };
  assert.equal((await request('/v1/register', { ...oldClient, key: batch.data.keys[1] })).status, 201);
  assert.equal((await request('/v1/login', oldClient)).status, 200);
  const asset = await fetch(base + '/admin-tools.js'); assert.equal(asset.status, 200);
  let limited;
  for (let i = 0; i < 35; i++) {
    const response = await fetch(base + '/v1/admin/keys', { headers: { authorization: 'Bearer ' + token } });
    if (response.status === 429) { limited = response; break; }
  }
  assert.ok(limited, 'rate limit applies');
  assert.ok(Number(limited.headers.get('retry-after')) > 0, 'rate limit indicates wait time');
  console.log('Admin API: autenticação, validação, HWID, validade, criação e entrega de arquivos passaram com backend simulado.');
} finally {
  child.kill();
}



