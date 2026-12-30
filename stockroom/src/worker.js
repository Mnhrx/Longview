import { Buffer } from 'node:buffer';

// Parents before children, so a restore can insert in this order.
const TABLES = ['settings', 'items', 'customers', 'invoices', 'invoice_lines', 'movements', 'payments', 'label_jobs', 'audit_log'];
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const MIN_PASSWORD = 16;

const json = (body, status = 200, headers = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

const bytes = (s) => new TextEncoder().encode(s);
const hmacKey = (secret) =>
  crypto.subtle.importKey('raw', bytes(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

// The session is "expiry.signature", signed with the password, so changing the password logs every device out.
async function newSession(password) {
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(password), bytes(expires));
  return `${expires}.${Buffer.from(sig).toString('hex')}`;
}

async function isLoggedIn(req, password) {
  const [, expires, sig] = (req.headers.get('Cookie') || '').match(/(?:^|; )session=(\d+)\.([0-9a-f]{64})(?:;|$)/) || [];
  if (!sig || Number(expires) < Date.now() / 1000) return false;
  return crypto.subtle.verify('HMAC', await hmacKey(password), Buffer.from(sig, 'hex'), bytes(expires));
}

// Signing with one password and verifying with the other compares them in constant time.
async function samePassword(given, real) {
  const msg = bytes('login');
  return crypto.subtle.verify('HMAC', await hmacKey(real), await crypto.subtle.sign('HMAC', await hmacKey(given), msg), msg);
}

const cookie = (value, maxAge) =>
  ({ 'Set-Cookie': `session=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict` });

async function login(req, env) {
  const { success } = await env.LOGIN_LIMIT.limit({ key: req.headers.get('CF-Connecting-IP') || 'local' });
  if (!success) return json({ error: 'Too many tries. Wait a minute and try again.' }, 429);
  const body = await req.json().catch(() => null);
  const given = body?.password;
  if (typeof given !== 'string' || !given || !(await samePassword(given, env.PASSWORD)))
    return json({ error: 'That password is not right.' }, 401);
  return json({ ok: true }, 200, cookie(await newSession(env.PASSWORD), SESSION_SECONDS));
}

async function lastBackup(env) {
  return (await env.DB.prepare("SELECT value FROM settings WHERE key = 'last_backup'").first('value')) ?? null;
}

// shortcut: reads every table in one go so the copy is consistent, page it if history grows past tens of thousands of rows
async function exportAll(env) {
  const results = await env.DB.batch(TABLES.map((t) => env.DB.prepare(`SELECT * FROM ${t} ORDER BY 1`)));
  return {
    app: 'stockroom',
    version: 1,
    exported_at: new Date().toISOString(),
    tables: Object.fromEntries(TABLES.map((t, i) => [t, results[i].results])),
  };
}

async function backupDone(env) {
  await env.DB.prepare(
    "INSERT INTO settings (key, value) VALUES ('last_backup', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value"
  ).bind(new Date().toISOString()).run();
  return { last_backup: await lastBackup(env) };
}

export default {
  async fetch(req, env) {
    const route = `${req.method} ${new URL(req.url).pathname}`;
    try {
      if ((env.PASSWORD || '').length < MIN_PASSWORD)
        return json({ error: `Set a PASSWORD secret of at least ${MIN_PASSWORD} characters first.` }, 503);
      if (route === 'POST /api/login') return await login(req, env);
      if (!(await isLoggedIn(req, env.PASSWORD))) return json({ error: 'Please log in.' }, 401);

      // Everything below needs a login.
      if (route === 'POST /api/logout') return json({ ok: true }, 200, cookie('', 0));
      if (route === 'GET /api/status') return json({ last_backup: await lastBackup(env) });
      if (route === 'GET /api/export') return json(await exportAll(env));
      if (route === 'POST /api/backup-done') return json(await backupDone(env));
      return json({ error: 'Not found.' }, 404);
    } catch (err) {
      console.error(err);
      return json({ error: 'Something went wrong on the server. Nothing was saved.' }, 500);
    }
  },
};
