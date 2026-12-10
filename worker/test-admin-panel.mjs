// Pruebas del panel de precios (Worker + GitHub simulado).
// Ejecutar: node --test worker/test-admin-panel.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { handle } from './index.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const productsFile = readFileSync(join(root, 'data/products.js'), 'utf8');
const productsBase64 = Buffer.from(productsFile, 'utf8').toString('base64');

function githubMock(state) {
  return async (url, init = {}) => {
    const target = String(url);
    const method = init.method || 'GET';
    if (target.includes('/contents/data/products.js')) {
      if (method === 'GET') {
        return Response.json({ content: productsBase64, sha: state.sha, encoding: 'base64' });
      }
      if (method === 'PUT') {
        const body = JSON.parse(init.body);
        assert.ok(body.content, 'el PUT debe incluir content');
        assert.equal(body.sha, state.sha, 'el PUT debe incluir el sha leído');
        assert.equal(body.branch, 'main');
        state.lastContent = Buffer.from(body.content, 'base64').toString('utf8');
        state.lastMessage = body.message;
        state.sha = 'commit-sha-2';
        return Response.json({ commit: { sha: 'commit-sha-2', html_url: 'https://github.com/griegosshopfit-create/Griegos-Web-2.0/commit/commit-sha-2' } });
      }
    }
    return Response.json({ message: 'no simulado: ' + method + ' ' + target }, { status: 500 });
  };
}

function withMock(state, run) {
  const original = globalThis.fetch;
  globalThis.fetch = githubMock(state);
  return Promise.resolve()
    .then(run)
    .finally(() => { globalThis.fetch = original; });
}

test('el Worker sirve el panel en / y /admin', async () => {
  for (const path of ['/', '/admin', '/admin/', '/admin/index.html', '/admin/productos.html', '/precios']) {
    const response = await handle(new Request('https://griegos.test' + path), {});
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('Content-Type'), /text\/html/);
    const body = await response.text();
    assert.match(body, /Panel de precios/);
    assert.match(body, /Guardar en GitHub/);
    assert.match(body, /id="login-form"/);
  }
});

test('el panel incluye la copia local de los 64 productos', async () => {
  const response = await handle(new Request('https://griegos.test/'), {});
  const body = await response.text();
  const match = body.match(/<script id="fallback-data" type="application\/json">([\s\S]*?)<\/script>/);
  assert.ok(match, 'falta el bloque fallback-data');
  const fallback = JSON.parse(match[1]);
  assert.equal(fallback.length, 64);
  assert.equal(fallback[0].id, 'suplemento-001');
});

test('GET /api/admin/products devuelve los 64 productos desde GitHub', async () => {
  await withMock({ sha: 'sha-1' }, async () => {
    const response = await handle(new Request('https://griegos.test/api/admin/products'),
      { GITHUB_TOKEN: 'token-de-prueba' });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.count, 64);
    assert.equal(body.products.length, 64);
    assert.equal(body.sha, 'sha-1');
    assert.equal(body.products[0].id, 'suplemento-001');
    assert.match(body.products[0].name, /Creatina/);
  });
});

test('PUT /api/admin/products escribe el precio en data/products.js conservando acentos', async () => {
  const state = { sha: 'sha-1' };
  await withMock(state, async () => {
    const loaded = await (await handle(new Request('https://griegos.test/api/admin/products'),
      { GITHUB_TOKEN: 'token-de-prueba' })).json();
    const products = loaded.products;
    products[0].price = 33.5;

    const response = await handle(new Request('https://griegos.test/api/admin/products', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ products })
    }), { GITHUB_TOKEN: 'token-de-prueba' });

    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.ok, true);
    assert.equal(result.commitUrl.includes('commit-sha-2'), true);
    assert.match(state.lastMessage, /panel GRIEGOS/);

    assert.match(state.lastContent, /window\.GRIEGOS_PRODUCTS = \[/);
    const arrayStart = state.lastContent.indexOf('[');
    const arrayEnd = state.lastContent.lastIndexOf(']');
    const saved = JSON.parse(state.lastContent.slice(arrayStart, arrayEnd + 1));
    assert.equal(saved.length, 64);
    assert.equal(saved[0].price, 33.5);
    assert.match(saved[0].name, /– 300 g –/, 'los guiones largos deben conservarse');
    assert.equal(saved[1].price, products[1].price);
  });
});

test('sin GITHUB_TOKEN responde 503 con un mensaje claro', async () => {
  const response = await handle(new Request('https://griegos.test/api/admin/products'), {});
  assert.equal(response.status, 503);
  const body = await response.json();
  assert.match(body.error, /GITHUB_TOKEN/);
});

test('el diagnóstico informa el estado del token y del archivo', async () => {
  await withMock({ sha: 'sha-1' }, async () => {
    const response = await handle(new Request('https://griegos.test/api/admin/diag'), { GITHUB_TOKEN: 'token-de-prueba' });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.ok, true);
    assert.equal(body.count, 64);
    assert.equal(body.path, 'data/products.js');
  });
});

test('rechaza precios inválidos y listas vacías', async () => {
  await withMock({ sha: 'sha-1' }, async () => {
    const empty = await handle(new Request('https://griegos.test/api/admin/products', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ products: [] })
    }), { GITHUB_TOKEN: 'token-de-prueba' });
    assert.equal(empty.status, 400);

    const invalid = await handle(new Request('https://griegos.test/api/admin/products', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ products: [{ id: 'x', name: 'Producto', price: -5 }] })
    }), { GITHUB_TOKEN: 'token-de-prueba' });
    assert.equal(invalid.status, 400);
  });
});

test('con ADMIN_KEY exige la clave para leer y escribir', async () => {
  const env = { GITHUB_TOKEN: 'token-de-prueba', ADMIN_KEY: 'clave-de-prueba' };
  await withMock({ sha: 'sha-1' }, async () => {
    const health = await (await handle(new Request('https://griegos.test/api/health'), env)).json();
    assert.equal(health.adminKey, true);

    const noKey = await handle(new Request('https://griegos.test/api/admin/products'), env);
    assert.equal(noKey.status, 401);
    assert.equal((await noKey.json()).auth, 'required');

    const wrongKey = await handle(new Request('https://griegos.test/api/admin/products', {
      headers: { 'X-Admin-Key': 'otra-clave' }
    }), env);
    assert.equal(wrongKey.status, 401);

    const okKey = await handle(new Request('https://griegos.test/api/admin/products', {
      headers: { 'X-Admin-Key': 'clave-de-prueba' }
    }), env);
    assert.equal(okKey.status, 200);
    assert.equal((await okKey.json()).protected, true);

    const deniedPut = await handle(new Request('https://griegos.test/api/admin/products', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ products: [{ id: 'x', name: 'Producto', price: 1 }] })
    }), env);
    assert.equal(deniedPut.status, 401);

    const okPut = await handle(new Request('https://griegos.test/api/admin/products', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'clave-de-prueba' },
      body: JSON.stringify({ products: [{ id: 'x', name: 'Producto', price: 1 }] })
    }), env);
    assert.equal(okPut.status, 200);
  });
});
