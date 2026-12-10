import { readCart, writeCart, clearCart } from './cart.mjs';
import { getSession, withSession, cartSubtotal, normalizeCartItems, validateOrder, buildWhatsappUrl } from './contract.mjs';
import { withCors, preflight } from './cors.mjs';
import { ADMIN_HTML } from './admin-page.mjs';

const GITHUB_REPO = 'griegosshopfit-create/Griegos-Web-2.0';
const GITHUB_FILE = 'data/products.js';
const GITHUB_BRANCH = 'main';
const MAX_BODY_BYTES = 900000;
const ADMIN_KEY_HEADER = 'X-Admin-Key';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  }
});
const error = (message, status) => json({ error: message }, status);
const now = () => new Date().toISOString();

function html(body) {
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    }
  });
}

/* ------------------------------------------------------------------ */
/* Clave del panel (secreto ADMIN_KEY en Cloudflare)                   */
/* ------------------------------------------------------------------ */

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function keysMatch(provided, expected) {
  if (!provided || !expected) return false;
  const [a, b] = await Promise.all([sha256Hex(String(provided)), sha256Hex(String(expected))]);
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
}

// Devuelve una respuesta 401 si hay clave configurada y no coincide.
// Si ADMIN_KEY no está configurada, el panel queda abierto (se avisa en el panel).
async function adminGate(request, env) {
  if (!env.ADMIN_KEY) return null;
  const provided = request.headers.get(ADMIN_KEY_HEADER) || '';
  if (await keysMatch(provided, env.ADMIN_KEY)) return null;
  return json({ error: 'Clave del panel requerida.', auth: 'required' }, 401);
}

/* ------------------------------------------------------------------ */
/* Base64 UTF-8 (sin unescape/encodeURIComponent: no corrompe acentos) */
/* ------------------------------------------------------------------ */

function toBase64Utf8(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

function fromBase64Utf8(base64) {
  const binary = atob(String(base64).replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/* ------------------------------------------------------------------ */
/* GitHub                                                              */
/* ------------------------------------------------------------------ */

function githubError(status, detail) {
  if (status === 401) return 'El GITHUB_TOKEN no es válido o expiró.';
  if (status === 403) return 'El GITHUB_TOKEN no tiene permiso para leer/escribir en el repositorio.';
  if (status === 404) return 'El repositorio o el archivo data/products.js no existen, o el token no tiene acceso.';
  if (status === 409) return 'El archivo cambió en GitHub mientras editabas. Recarga el panel y vuelve a guardar.';
  if (status === 422) return 'GitHub rechazó el cambio. Revisa el token y el archivo data/products.js.';
  return 'GitHub respondió con error ' + status + (detail ? ': ' + detail : '.');
}

async function githubRequest(env, method, path, body) {
  const token = env.GITHUB_TOKEN;
  if (!token) {
    throw Object.assign(new Error('Falta el secreto GITHUB_TOKEN en el Worker. Configúralo en Cloudflare → Worker → Settings → Variables and Secrets.'), { status: 503 });
  }
  const headers = {
    'Authorization': 'Bearer ' + token,
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'griegos-admin',
    'X-GitHub-Api-Version': '2022-11-28'
  };
  if (body) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch('https://api.github.com' + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
  } catch (reason) {
    throw Object.assign(new Error('No se pudo conectar con la API de GitHub: ' + (reason.message || reason)), { status: 502 });
  }

  if (!response.ok) {
    let detail = '';
    try {
      const payload = await response.json();
      detail = payload && payload.message ? String(payload.message) : '';
    } catch { /* sin cuerpo JSON */ }
    throw Object.assign(new Error(githubError(response.status, detail)), { status: response.status === 401 || response.status === 403 || response.status === 404 || response.status === 409 ? 400 : 502, githubStatus: response.status });
  }

  return response.json();
}

async function readProductsFromGitHub(env) {
  const file = await githubRequest(env, 'GET', '/repos/' + GITHUB_REPO + '/contents/' + GITHUB_FILE + '?ref=' + GITHUB_BRANCH);
  if (!file || !file.content) throw Object.assign(new Error('data/products.js está vacío en GitHub.'), { status: 502 });
  let text;
  try {
    text = fromBase64Utf8(file.content);
  } catch {
    throw Object.assign(new Error('data/products.js no está en UTF-8 válido.'), { status: 502 });
  }
  return { text, sha: file.sha, repo: GITHUB_REPO, path: GITHUB_FILE };
}

function locateProductsArray(text) {
  const marker = text.indexOf('GRIEGOS_PRODUCTS');
  if (marker < 0) throw Object.assign(new Error('data/products.js no contiene window.GRIEGOS_PRODUCTS.'), { status: 502 });
  const open = text.indexOf('[', marker);
  if (open < 0) throw Object.assign(new Error('data/products.js no contiene un arreglo de productos.'), { status: 502 });

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = open; index < text.length; index++) {
    const character = text[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') inString = false;
      continue;
    }
    if (character === '"') inString = true;
    else if (character === '[') depth++;
    else if (character === ']') {
      depth--;
      if (depth === 0) return { start: open, end: index };
    }
  }
  throw Object.assign(new Error('No se pudo encontrar el cierre del arreglo en data/products.js.'), { status: 502 });
}

function parseProducts(text) {
  const { start, end } = locateProductsArray(text);
  let products;
  try {
    products = JSON.parse(text.slice(start, end + 1));
  } catch {
    throw Object.assign(new Error('data/products.js no se pudo leer como JSON.'), { status: 502 });
  }
  if (!Array.isArray(products)) throw Object.assign(new Error('data/products.js no es un arreglo.'), { status: 502 });
  return products;
}

function validateProducts(products) {
  if (!Array.isArray(products)) throw Object.assign(new Error('Se esperaba { products: [...] }.'), { status: 400 });
  if (!products.length) throw Object.assign(new Error('La lista de productos está vacía.'), { status: 400 });
  if (products.length > 2000) throw Object.assign(new Error('Demasiados productos.'), { status: 413 });

  const ids = new Set();
  products.forEach((product, index) => {
    if (!product || typeof product !== 'object' || Array.isArray(product))
      throw Object.assign(new Error(`El producto #${index + 1} no es un objeto válido.`), { status: 400 });
    if (typeof product.id !== 'string' || !product.id.trim())
      throw Object.assign(new Error(`El producto #${index + 1} no tiene id.`), { status: 400 });
    if (typeof product.name !== 'string' || !product.name.trim())
      throw Object.assign(new Error(`El producto #${index + 1} no tiene nombre.`), { status: 400 });
    if (ids.has(product.id))
      throw Object.assign(new Error(`Hay dos productos con el mismo id: ${product.id}.`), { status: 400 });
    ids.add(product.id);
    const price = Number(product.price);
    if (!Number.isFinite(price) || price < 0)
      throw Object.assign(new Error(`El precio de "${product.name}" no es válido.`), { status: 400 });
    product.price = price;
  });

  return products;
}

async function getAdminProducts(env) {
  const file = await readProductsFromGitHub(env);
  const products = parseProducts(file.text);
  return json({
    products,
    count: products.length,
    repo: file.repo,
    path: file.path,
    sha: file.sha,
    protected: Boolean(env.ADMIN_KEY)
  });
}

async function putAdminProducts(request, env) {
  const input = await readJSON(request);
  const products = validateProducts(input && input.products);

  const file = await readProductsFromGitHub(env);
  const current = parseProducts(file.text);
  if (JSON.stringify(current) === JSON.stringify(products)) {
    return json({ ok: true, unchanged: true, count: products.length, sha: file.sha, message: 'No había cambios que guardar.' });
  }

  const { start, end } = locateProductsArray(file.text);
  const nextText = file.text.slice(0, start) + JSON.stringify(products, null, 2) + file.text.slice(end + 1);

  const result = await githubRequest(env, 'PUT', '/repos/' + GITHUB_REPO + '/contents/' + GITHUB_FILE, {
    message: 'Actualizar precios desde el panel GRIEGOS (' + products.length + ' productos)',
    content: toBase64Utf8(nextText),
    sha: file.sha,
    branch: GITHUB_BRANCH
  });

  return json({
    ok: true,
    count: products.length,
    sha: result && result.commit ? result.commit.sha : null,
    commitUrl: result && result.commit ? result.commit.html_url : null,
    message: 'data/products.js actualizado en GitHub.'
  });
}

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

async function readJSON(request) {
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))
    throw Object.assign(new Error('Usa application/json.'), { status: 415 });
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > MAX_BODY_BYTES) throw Object.assign(new Error('Documento demasiado grande.'), { status: 413 });
  if (!request.body) throw Object.assign(new Error('Falta el documento.'), { status: 400 });

  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > MAX_BODY_BYTES) {
      await reader.cancel();
      throw Object.assign(new Error('Documento demasiado grande.'), { status: 413 });
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw Object.assign(new Error('JSON inválido.'), { status: 400 });
  }
}

async function publishedDocument(env, key) {
  if (!env.DB) throw Object.assign(new Error('Base de datos sin configurar.'), { status: 503 });
  const row = await env.DB.prepare('SELECT published_json,version,published_at FROM site_documents WHERE key = ?')
    .bind(key).first();
  if (!row?.published_json) throw Object.assign(new Error('Documento no publicado.'), { status: 404 });
  return { value: JSON.parse(row.published_json), version: row.version, publishedAt: row.published_at };
}

/* ------------------------------------------------------------------ */
/* Rutas                                                               */
/* ------------------------------------------------------------------ */

function isAdminPage(path) {
  return path === '/' || path === '/admin' || path === '/admin/' ||
    path === '/admin/index.html' || path === '/admin/productos.html' || path === '/precios';
}

async function route(request, env) {
  const path = new URL(request.url).pathname;

  if (request.method === 'OPTIONS' && path.startsWith('/api/')) return preflight(request);
  if (path === '/favicon.ico') return new Response(null, { status: 204 });

  if (request.method === 'GET' && isAdminPage(path)) return html(ADMIN_HTML);

  if (path === '/api/health') {
    return withCors(json({
      status: 'ok',
      service: 'griegos-api',
      githubToken: Boolean(env.GITHUB_TOKEN),
      adminKey: Boolean(env.ADMIN_KEY)
    }), request);
  }

  if (path === '/api/admin/diag') {
    const base = { repo: GITHUB_REPO, path: GITHUB_FILE, branch: GITHUB_BRANCH,
      token: Boolean(env.GITHUB_TOKEN), adminKey: Boolean(env.ADMIN_KEY) };
    if (!env.GITHUB_TOKEN) {
      return withCors(json({ ...base, ok: false, error: 'Falta el secreto GITHUB_TOKEN en el Worker.' }, 503), request);
    }
    try {
      const file = await readProductsFromGitHub(env);
      const products = parseProducts(file.text);
      return withCors(json({ ...base, ok: true, count: products.length, sha: file.sha }), request);
    } catch (reason) {
      return withCors(json({ ...base, ok: false, error: reason.message }, reason.status || 502), request);
    }
  }

  if (path === '/api/admin/products') {
    try {
      const denied = await adminGate(request, env);
      if (denied) return withCors(denied, request);
      if (request.method === 'GET') return withCors(await getAdminProducts(env), request);
      if (request.method === 'PUT') return withCors(await putAdminProducts(request, env), request);
      return withCors(error('Método no permitido.', 405), request);
    } catch (reason) {
      if (reason.status) return withCors(error(reason.message, reason.status), request);
      console.error(JSON.stringify({ event: 'admin_products_error', message: String(reason.message || reason) }));
      return withCors(error('No se pudo completar la operación.', 500), request);
    }
  }

  if (path.startsWith('/api/')) {
    try {
      const session = getSession(request);
      let response;
      if (path === '/api/products' && request.method === 'GET') {
        const document = await publishedDocument(env, 'products');
        response = json({ products: document.value, count: document.value.length,
          version: document.version, publishedAt: document.publishedAt });
      } else if (path === '/api/config' && request.method === 'GET') {
        const document = await publishedDocument(env, 'config');
        response = json({ config: document.value, version: document.version,
          publishedAt: document.publishedAt });
      } else if (path === '/api/cart') {
        if (request.method === 'GET') {
          const cart = await readCart(env, session.sessionId);
          response = json({ items: cart.items, subtotal: cartSubtotal(cart.items), updatedAt: cart.updatedAt });
        } else if (request.method === 'POST') {
          const products = (await publishedDocument(env, 'products')).value;
          const items = normalizeCartItems(await readJSON(request), products);
          const cart = await writeCart(env, session.sessionId, items);
          response = json({ items: cart.items, subtotal: cartSubtotal(cart.items), updatedAt: cart.updatedAt });
        } else if (request.method === 'DELETE') {
          const cart = await clearCart(env, session.sessionId);
          response = json({ items: [], subtotal: 0, updatedAt: cart.updatedAt });
        } else {
          return error('Método no permitido.', 405);
        }
      } else if (path === '/api/order' && request.method === 'POST') {
        const [products, config] = await Promise.all([
          publishedDocument(env, 'products').then(item => item.value),
          publishedDocument(env, 'config').then(item => item.value)
        ]);
        const order = validateOrder(await readJSON(request), config, products);
        const createdAt = now();
        const orderId = 'GRG-' + Date.now().toString(36).toUpperCase() + '-' + crypto.randomUUID().slice(0, 6).toUpperCase();
        response = json({
          orderId,
          status: 'pending_confirmation',
          createdAt,
          items: order.items,
          totals: order.totals,
          whatsappUrl: buildWhatsappUrl(config, order)
        }, 201);
      } else {
        return error('Ruta no encontrada.', 404);
      }
      return withSession(response, session, request);
    } catch (reason) {
      if (reason.status) return error(reason.message, reason.status);
      console.error(JSON.stringify({ event: 'public_api_error', path, message: String(reason.message || reason) }));
      return error('No se pudo completar la operación.', 500);
    }
  }

  return error('Ruta no encontrada.', 404);
}

async function handle(request, env) {
  return withCors(await route(request, env), request);
}

export default { fetch: handle };
export { handle, route };
