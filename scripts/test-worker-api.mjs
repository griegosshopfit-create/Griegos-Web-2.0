// Casos reales del contrato público: productos, carrito y pedido.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { handle } from '../worker/index.mjs';

const root = path.resolve(import.meta.dirname, '..');
function load(relativePath, globalName) {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, relativePath), 'utf8'), sandbox, { filename: relativePath });
  return sandbox.window[globalName];
}

const publishedAt = '2026-11-28T00:00:00.000Z';
const rows = {
  products: { published_json: JSON.stringify(load('data/products.js', 'GRIEGOS_PRODUCTS')), version: 1, published_at: publishedAt },
  config: { published_json: JSON.stringify(load('scripts/config.js', 'GRIEGOS_CONFIG')), version: 1, published_at: publishedAt }
};
const db = {
  prepare() {
    return { bind(key) { return { async first() { return rows[key] || null; } }; } };
  }
};
const kvData = new Map();
const env = {
  DB: db,
  CART_KV: {
    async get(key) { return kvData.has(key) ? kvData.get(key) : null; },
    async put(key, value) { kvData.set(key, value); },
    async delete(key) { kvData.delete(key); }
  }
};

const request = (route, options = {}) => new Request(`https://worker.test${route}`, options);
const post = (route, body, headers = {}) => request(route, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body)
});

let response = await handle(request('/api/health'), env);
assert.equal(response.status, 200);
assert.equal((await response.json()).status, 'ok');

response = await handle(request('/api/products'), env);
const catalog = await response.json();
assert.equal(response.status, 200);
assert.equal(catalog.count, 64);
assert.equal(catalog.products.length, 64);
assert.equal(catalog.version, 1);

response = await handle(request('/api/config'), env);
assert.equal(response.status, 200);
assert.equal((await response.json()).config.brand.name, 'GRIEGOS');

// El error documentado en el txt: el frontend enviaba otro shape.
response = await handle(post('/api/cart', { productos: [{ id: 'suplemento-001', quantity: 1 }] }), env);
assert.equal(response.status, 400);
assert.match((await response.json()).error, /\{ items: \[\.\.\.\] \}/);

// Agregar.
response = await handle(post('/api/cart', { items: [{ id: 'suplemento-001', quantity: 2 }] }), env);
assert.equal(response.status, 200);
const cookie = response.headers.get('Set-Cookie');
assert.match(cookie, /griegos_session=/);
const sessionId = cookie.match(/griegos_session=([^;]+)/)[1];
const headers = { Cookie: `griegos_session=${sessionId}` };
let cart = await response.json();
assert.equal(cart.items.length, 1);
assert.equal(cart.items[0].price, 30);
assert.equal(cart.subtotal, 60);

// Leer.
response = await handle(request('/api/cart', { headers }), env);
cart = await response.json();
assert.equal(cart.items.length, 1);
assert.equal(cart.subtotal, 60);

// Actualizar.
response = await handle(post('/api/cart', {
  items: [{ id: 'suplemento-001', quantity: 3 }, { id: 'accesorio-pendiente-001', quantity: 1 }]
}, headers), env);
cart = await response.json();
assert.equal(cart.items.length, 2);
assert.equal(cart.subtotal, 120);

// IDs repetidos se fusionan.
response = await handle(post('/api/cart', {
  items: [{ id: 'suplemento-001', quantity: 1 }, { id: 'suplemento-001', quantity: 2 }]
}, headers), env);
cart = await response.json();
assert.equal(cart.items.length, 1);
assert.equal(cart.items[0].quantity, 3);

// Producto inexistente.
response = await handle(post('/api/cart', { items: [{ id: 'no-existe', quantity: 1 }] }, headers), env);
assert.equal(response.status, 400);

// Otra sesión no ve el carrito anterior.
response = await handle(request('/api/cart', { headers: { Cookie: 'griegos_session=otra_sesion_123' } }), env);
assert.equal((await response.json()).items.length, 0);

// Vaciar.
response = await handle(request('/api/cart', { method: 'DELETE', headers }), env);
cart = await response.json();
assert.equal(cart.items.length, 0);
assert.equal(cart.subtotal, 0);

const orderBody = {
  items: [{ id: 'suplemento-001', quantity: 2 }],
  customer: { name: 'Ana Pérez', phone: '5353012721' },
  delivery: { mode: 'delivery', address: 'Calle 1', zoneName: 'Miramar' },
  payment: { methodId: 'usd' }
};

// Crear pedido.
response = await handle(post('/api/order', orderBody, headers), env);
assert.equal(response.status, 201);
const order = await response.json();
assert.equal(order.status, 'pending_confirmation');
assert.match(order.whatsappUrl, /^https:\/\/wa\.me\//);
const message = new URL(order.whatsappUrl).searchParams.get('text');
assert.ok(message.includes('Ana Pérez'));
assert.ok(message.includes('Solicitud de pedido'));
assert.equal(order.totals.subtotal, 60);

// Errores de validación del pedido.
response = await handle(post('/api/order', { ...orderBody, customer: { name: 'Ana', phone: 'abc' } }, headers), env);
assert.equal(response.status, 400);
response = await handle(post('/api/order', { ...orderBody, payment: { methodId: 'bitcoin' } }, headers), env);
assert.equal(response.status, 400);
response = await handle(post('/api/order', { ...orderBody, delivery: { mode: 'pickup', branchId: 'no-valida' } }, headers), env);
assert.equal(response.status, 400);

// CORS / preflight (paso 5)
const origin = 'https://griegos.pages.dev';
response = await handle(request('/api/products', { headers: { Origin: origin } }), env);
assert.equal(response.status, 200);
assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
assert.equal(response.headers.get('Access-Control-Allow-Credentials'), 'true');
assert.match(response.headers.get('Vary') || '', /Origin/);

response = await handle(new Request('https://worker.test/api/cart', {
  method: 'OPTIONS',
  headers: {
    Origin: origin,
    'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'Content-Type'
  }
}), env);
assert.equal(response.status, 204);
assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
assert.match(response.headers.get('Access-Control-Allow-Methods') || '', /POST/);
assert.match(response.headers.get('Access-Control-Allow-Headers') || '', /Content-Type/);

response = await handle(post('/api/cart', { items: [{ id: 'suplemento-001', quantity: 1 }] }, { Origin: origin }), env);
assert.equal(response.status, 200);
assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);
const crossCookie = response.headers.get('Set-Cookie') || '';
assert.match(crossCookie, /SameSite=None/);
assert.match(crossCookie, /Secure/);

response = await handle(request('/api/products', { headers: { Origin: 'https://evil.example' } }), env);
assert.equal(response.status, 200);
assert.equal(response.headers.get('Access-Control-Allow-Origin'), null);

response = await handle(new Request('https://worker.test/api/cart', {
  method: 'OPTIONS',
  headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' }
}), env);
assert.equal(response.status, 403);

response = await handle(request('/api/products', { headers: { Origin: 'http://localhost:5173' } }), env);
assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'http://localhost:5173');

response = await handle(request('/api/products', { headers: { Origin: 'https://preview-123.griegos.pages.dev' } }), env);
assert.equal(response.headers.get('Access-Control-Allow-Origin'), 'https://preview-123.griegos.pages.dev');

response = await handle(post('/api/cart', { productos: [] }, { Origin: origin }), env);
assert.equal(response.status, 400);
assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin);

console.log('OK contrato API: productos, carrito, pedido, CORS y preflight.');
