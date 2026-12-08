import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import vm from 'node:vm';
import { DatabaseSync } from 'node:sqlite';
import { handle } from './index.mjs';
import { validateDocument } from './validate.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = ['data/products.js', 'scripts/config.js', 'data/odyssey/programs.js',
  'data/odyssey/nutrition.js', 'data/odyssey/resources.js'];
const context = { window: {} };
for (const file of files) vm.runInNewContext(readFileSync(join(root, file), 'utf8'), context, { filename: file });
const source = JSON.parse(JSON.stringify({
  products: context.window.GRIEGOS_PRODUCTS,
  config: context.window.GRIEGOS_CONFIG,
  programs: context.window.ODY_PROGRAMS,
  nutrition: context.window.ODY_NUTRITION,
  resources: context.window.ODY_RESOURCES
}));

function database() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(join(root, 'worker/migrations/0001_documents.sql'), 'utf8'));
  const prepare = sql => {
    let args = [];
    const statement = {
      bind(...values) { args = values; return statement; },
      first() { return sqlite.prepare(sql).get(...args) || null; },
      all() { return { results: sqlite.prepare(sql).all(...args) }; },
      run() { const result = sqlite.prepare(sql).run(...args); return { meta: { changes: Number(result.changes) } }; }
    };
    return statement;
  };
  return {
    prepare,
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map(statement => statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    }
  };
}

const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
async function identity(email = 'admin@example.test') {
  const keys = await crypto.subtle.generateKey({
    name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'
  }, true, ['sign', 'verify']);
  const publicKey = await crypto.subtle.exportKey('jwk', keys.publicKey);
  publicKey.kid = 'test-key';
  const team = 'griegos-test.cloudflareaccess.com';
  const audience = 'griegos-admin-test';
  const header = encode({ alg: 'RS256', kid: publicKey.kid });
  const payload = encode({ iss: `https://${team}`, aud: [audience], email,
    exp: Math.floor(Date.now() / 1000) + 300, sub: 'admin-test' });
  const message = `${header}.${payload}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, new TextEncoder().encode(message));
  return { jwt: `${message}.${Buffer.from(signature).toString('base64url')}`, publicKey, team, audience };
}

test('documentos actuales válidos; datos comerciales inválidos rechazados', () => {
  for (const [key, document] of Object.entries(source)) assert.ok(validateDocument(key, document));
  const stock = structuredClone(source.products);
  stock[0].stock = 20;
  assert.throws(() => validateDocument('products', stock), /cantidades/);
  const changed = structuredClone(source.products);
  changed[0].price = -1;
  assert.throws(() => validateDocument('products', changed), /Precio/);
  const duplicate = structuredClone(source.products);
  duplicate[1].id = duplicate[0].id;
  assert.throws(() => validateDocument('products', duplicate), /duplicados/);
  const config = structuredClone(source.config);
  config.contacts.email = 'correo-invalido';
  assert.throws(() => validateDocument('config', config), /Correo de reclamaciones/);
});

test('administración denegada sin configuración o sesión', async () => {
  const assets = { fetch: () => new Response('asset') };
  assert.equal((await handle(new Request('https://griegos.test/admin/'), { ASSETS: assets })).status, 503);
  const env = { ASSETS: assets, DB: database(), ACCESS_TEAM_DOMAIN: 'griegos-test.cloudflareaccess.com',
    ACCESS_AUD: 'griegos-admin-test', ADMIN_EMAILS: 'admin@example.test' };
  assert.equal((await handle(new Request('https://griegos.test/api/admin/documents'), env)).status, 401);
  assert.equal((await handle(new Request('https://griegos.test/admin/js/control.js'), env)).status, 401);
});

test('borrador, publicación, auditoría y lectura pública con identidad verificada', async () => {
  const auth = await identity();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ keys: [auth.publicKey] });
  try {
    const env = {
      DB: database(), ACCESS_TEAM_DOMAIN: auth.team, ACCESS_AUD: auth.audience,
      ADMIN_EMAILS: 'admin@example.test',
      ASSETS: { fetch: request => new Response(`static ${new URL(request.url).pathname}`) }
    };
    const url = 'https://griegos.test';
    const request = (path, method = 'GET', body, jwt = auth.jwt, origin = url) => new Request(url + path, {
      method,
      headers: { 'Cf-Access-Jwt-Assertion': jwt, ...(body ? {
        'Content-Type': 'application/json', Origin: origin } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    assert.equal((await handle(request('/admin/'), env)).status, 200);
    assert.equal((await handle(request('/api/admin/bootstrap', 'POST', { documents: source }, auth.jwt, 'https://evil.test'), env)).status, 403);
    assert.equal((await handle(request('/api/admin/bootstrap', 'POST', { documents: source }), env)).status, 201);
    assert.equal((await handle(request('/api/admin/bootstrap', 'POST', { documents: source }), env)).status, 409);
    const original = await (await handle(request('/data/products.js'), env)).text();
    const draft = structuredClone(source.products);
    draft[0].price += 1;
    assert.equal((await handle(request('/api/admin/documents/products', 'PUT',
      { expectedVersion: 1, draft }), env)).status, 200);
    assert.equal(await (await handle(request('/data/products.js'), env)).text(), original);
    assert.equal((await handle(request('/api/admin/documents/products', 'PUT',
      { expectedVersion: 1, draft }), env)).status, 409);
    assert.equal((await handle(request('/api/admin/documents/products/publish', 'POST',
      { expectedVersion: 2 }), env)).status, 200);
    const published = await (await handle(request('/data/products.js'), env)).text();
    assert.match(published, /window\.GRIEGOS_PRODUCTS/);
    assert.notEqual(published, original);
    const history = await (await handle(request('/api/admin/history'), env)).json();
    assert.deepEqual(history.events.map(item => item.action), ['publish', 'save', 'bootstrap']);
    const forbidden = await handle(request('/api/admin/documents', 'GET', undefined, 'bad-token'), env);
    assert.notEqual(forbidden.status, 200);
  } finally { globalThis.fetch = originalFetch; }
});
