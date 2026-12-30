import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { getPlatformProxy } from 'wrangler';
import worker from '../src/worker.js';
import { toCsv } from '../public/backup.js';

// A throwaway in-memory database with made-up data. Never the live one.
const { env: bindings, dispose } = await getPlatformProxy({ persist: false });
const env = { DB: bindings.DB, PASSWORD: 'a-made-up-test-password', LOGIN_LIMIT: { limit: async () => ({ success: true }) } };
test.after(dispose);

const dir = new URL('../migrations/', import.meta.url);
for (const file of readdirSync(dir).sort())
  for (const sql of readFileSync(new URL(file, dir), 'utf8').split(/\r?\n\r?\n/))
    if (/^\s*[^-\s]/.test(sql)) await env.DB.prepare(sql).run();

const call = (method, path, { cookie, body, env: e = env } = {}) =>
  worker.fetch(new Request(`https://test.local/api/${path}`, { method, headers: cookie ? { Cookie: cookie } : {}, body }), e);
const logIn = (password) => call('POST', 'login', { body: JSON.stringify({ password }) });
const cookie = (await logIn(env.PASSWORD)).headers.get('Set-Cookie').split(';')[0];

test('logged-out requests are refused on every route', async () => {
  for (const [method, path] of [['GET', 'status'], ['GET', 'export'], ['POST', 'backup-done'], ['POST', 'logout'], ['GET', 'nothing']])
    assert.equal((await call(method, path)).status, 401, path);
});

test('wrong, empty and malformed passwords are refused', async () => {
  for (const p of ['wrong', '', null, 5]) assert.equal((await logIn(p)).status, 401);
  assert.equal((await call('POST', 'login', { body: 'not json' })).status, 401);
});

test('forged, expired and old-password sessions are refused', async () => {
  const [expires, sig] = cookie.slice('session='.length).split('.');
  assert.equal((await call('GET', 'status', { cookie })).status, 200);
  assert.equal((await call('GET', 'status', { cookie: `session=${Number(expires) + 1}.${sig}` })).status, 401);
  assert.equal((await call('GET', 'status', { cookie, env: { ...env, PASSWORD: 'a-different-test-password' } })).status, 401);
  const realNow = Date.now;
  Date.now = () => realNow() + 31 * 864e5;
  try {
    assert.equal((await call('GET', 'status', { cookie })).status, 401);
  } finally {
    Date.now = realNow;
  }
});

test('a missing or short password locks the app instead of opening it', async () => {
  for (const PASSWORD of [undefined, '', 'short'])
    assert.equal((await call('GET', 'status', { cookie, env: { ...env, PASSWORD } })).status, 503);
});

test('too many login tries are refused', async () => {
  const limited = { ...env, LOGIN_LIMIT: { limit: async () => ({ success: false }) } };
  assert.equal((await call('POST', 'login', { env: limited, body: JSON.stringify({ password: env.PASSWORD }) })).status, 429);
});

test('export holds every table, and the backup date is kept', async () => {
  await env.DB.prepare("INSERT INTO items (id, code, name, kind, price) VALUES (1, 'T-1', 'Test mug', 'multiple', 1200)").run();
  await env.DB.prepare("INSERT INTO movements (item_id, qty, type, unit_cost) VALUES (1, 10, 'opening', 500)").run();
  const { tables } = await (await call('GET', 'export', { cookie })).json();
  const { results } = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations'").all();
  assert.deepEqual(Object.keys(tables).sort(), results.map((r) => r.name).sort());
  assert.equal(tables.items[0].price, 1200);
  assert.equal(tables.movements[0].qty, 10);

  assert.equal((await (await call('GET', 'status', { cookie })).json()).last_backup, null);
  await call('POST', 'backup-done', { cookie });
  assert.ok((await (await call('GET', 'status', { cookie })).json()).last_backup);
});

test('the database refuses edited movements and decimal money', async () => {
  await assert.rejects(env.DB.prepare('UPDATE movements SET qty = 99').run(), /cannot be edited/);
  await assert.rejects(env.DB.prepare('DELETE FROM movements').run(), /cannot be deleted/);
  await assert.rejects(env.DB.prepare("INSERT INTO items (code, name, kind, price) VALUES ('T-2', 'x', 'multiple', 12.5)").run());
});

test('CSV quotes awkward text and disarms formulas', () => {
  assert.equal(toCsv([{ a: 'x, "y"', b: '=1+1', c: -2, d: null }]), '\ufeffa,b,c,d\r\n"x, ""y""",\'=1+1,-2,');
});
