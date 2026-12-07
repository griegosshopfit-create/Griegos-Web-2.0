// Prueba local de la persistencia del carrito (KV simulado y fallback en memoria).
import assert from 'node:assert/strict';
import { cartKey, readCart, writeCart, clearCart } from '../worker/cart.mjs';

const kvData = new Map();
const env = {
  CART_KV: {
    async get(key) { return kvData.has(key) ? kvData.get(key) : null; },
    async put(key, value) { kvData.set(key, value); },
    async delete(key) { kvData.delete(key); }
  }
};

assert.equal(cartKey('sesion_12345678'), 'cart:sesion_12345678');
assert.throws(() => cartKey('global'), /sesión/);

const sessionA = 'sesion_aaaaaaaa';
const sessionB = 'sesion_bbbbbbbb';
await writeCart(env, sessionA, [{ id: 'suplemento-001', quantity: 2 }]);
const a = await readCart(env, sessionA);
assert.equal(a.items[0].id, 'suplemento-001');
assert.equal((await readCart(env, sessionB)).items.length, 0);
assert.deepEqual([...kvData.keys()], ['cart:sesion_aaaaaaaa']);

await clearCart(env, sessionA);
assert.equal((await readCart(env, sessionA)).items.length, 0);

const fallback = {};
await writeCart(fallback, sessionB, [{ id: 'accesorio-001', quantity: 1 }]);
assert.equal((await readCart(fallback, sessionB)).items[0].id, 'accesorio-001');
assert.equal((await readCart(fallback, sessionA)).items.length, 0);

console.log('OK carrito: clave por sesión, KV simulado y fallback en memoria.');
