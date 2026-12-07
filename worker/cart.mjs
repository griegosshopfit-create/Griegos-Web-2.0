// Persistencia del carrito: clave por sesión, nunca una clave global.
// El fallback en memoria existe solo para desarrollo/pruebas sin KV.

const PREFIX = 'cart:';
const SESSION = /^[A-Za-z0-9_-]{8,128}$/;
const memory = new Map();

const clone = value => structuredClone(value);
const now = () => new Date().toISOString();
const empty = () => ({ items: [], updatedAt: now() });

function assertSession(sessionId) {
  if (typeof sessionId !== 'string' || !SESSION.test(sessionId))
    throw Object.assign(new Error('Identificador de sesión no válido.'), { status: 400 });
}

export const cartKey = sessionId => {
  assertSession(sessionId);
  return `${PREFIX}${sessionId}`;
};

export async function readCart(env, sessionId) {
  const key = cartKey(sessionId);
  if (env.CART_KV) {
    const raw = await env.CART_KV.get(key);
    if (!raw) return empty();
    try {
      const value = JSON.parse(raw);
      return Array.isArray(value?.items) ? value : empty();
    } catch {
      return empty();
    }
  }
  const saved = memory.get(key);
  return saved ? clone(saved) : empty();
}

export async function writeCart(env, sessionId, items) {
  const key = cartKey(sessionId);
  if (!Array.isArray(items))
    throw Object.assign(new Error('El carrito debe ser una lista.'), { status: 400 });
  const value = { items: clone(items), updatedAt: now() };
  if (env.CART_KV) await env.CART_KV.put(key, JSON.stringify(value));
  else memory.set(key, clone(value));
  return clone(value);
}

export async function clearCart(env, sessionId) {
  const key = cartKey(sessionId);
  if (env.CART_KV) await env.CART_KV.delete(key);
  else memory.delete(key);
  return empty();
}
