import { readCart, writeCart, clearCart } from './cart.mjs';
import { getSession, withSession, cartSubtotal, normalizeCartItems, validateOrder, buildWhatsappUrl } from './contract.mjs';
import { withCors, preflight } from './cors.mjs';

const GITHUB_REPO = 'griegosshopfit-create/Griegos-Web-2.0';
const GITHUB_FILE = 'data/products.js';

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

function toBase64(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

async function githubRequest(env, method, path, body) {
  const token = env.GITHUB_TOKEN;
  if (!token) throw Object.assign(new Error('GITHUB_TOKEN no configurado en el Worker.'), { status: 503 });
  const headers = {
    'Authorization': 'Bearer ' + token,
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'griegos-admin'
  };
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch('https://api.github.com' + path, {
    method, headers, body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw Object.assign(new Error('GitHub API ' + res.status + ': ' + text), { status: res.status >= 400 && res.status < 500 ? 400 : 502 });
  }
  return res.json();
}

async function updateProductsOnGitHub(request, env) {
  const input = await readJSON(request);
  if (!input || !Array.isArray(input.products)) {
    return error('Se esperaba { products: [...] }', 400);
  }
  const products = input.products;

  let fileInfo;
  try {
    fileInfo = await githubRequest(env, 'GET', '/repos/' + GITHUB_REPO + '/contents/' + GITHUB_FILE);
  } catch (e) {
    return error('No se pudo leer products.js en GitHub: ' + e.message, 502);
  }

  const sha = fileInfo.sha;
  const currentContent = unescape(encodeURIComponent(atob(fileInfo.content)));

  const newContent = currentContent.replace(
    /window\.GRIEGOS_PRODUCTS\s*=\s*\[[\s\S]*?\];/,
    'window.GRIEGOS_PRODUCTS = ' + JSON.stringify(products, null, 2) + ';'
  );

  if (newContent === currentContent) {
    return error('No se detectaron cambios en products.js.', 400);
  }

  const encodedContent = toBase64(newContent);

  try {
    await githubRequest(env, 'PUT', '/repos/' + GITHUB_REPO + '/contents/' + GITHUB_FILE, {
      message: 'Actualizar productos desde panel admin GRIEGOS',
      content: encodedContent,
      sha: sha,
      branch: 'main'
    });
  } catch (e) {
    return error('No se pudo actualizar products.js en GitHub: ' + e.message, 502);
  }

  return json({ ok: true, message: 'products.js actualizado en GitHub. Pages se redeployará automáticamente.' });
}

async function readJSON(request) {
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'))
    throw Object.assign(new Error('Usa application/json.'), { status: 415 });
  const size = Number(request.headers.get('Content-Length') || 0);
  if (size > 900000) throw Object.assign(new Error('Documento demasiado grande.'), { status: 413 });
  if (!request.body) throw Object.assign(new Error('Falta el documento.'), { status: 400 });
  const reader = request.body.getReader();
  const chunks = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 900000) {
      await reader.cancel();
      throw Object.assign(new Error('Documento demasiado grande.'), { status: 413 });
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder().decode(bytes)); }
  catch { throw Object.assign(new Error('JSON inválido.'), { status: 400 }); }
}

async function publishedDocument(env, key) {
  if (!env.DB) throw Object.assign(new Error('Base de datos sin configurar.'), { status: 503 });
  const row = await env.DB.prepare('SELECT published_json,version,published_at FROM site_documents WHERE key = ?')
    .bind(key).first();
  if (!row?.published_json) throw Object.assign(new Error('Documento no publicado.'), { status: 404 });
  return { value: JSON.parse(row.published_json), version: row.version, publishedAt: row.published_at };
}

async function route(request, env) {
  const path = new URL(request.url).pathname;
  if (request.method === 'OPTIONS' && path.startsWith('/api/')) return preflight(request);
  if (path === '/api/health') return withCors(json({ status: 'ok' }), request);
  if (path === '/api/admin/products' && request.method === 'PUT') {
    return withCors(await updateProductsOnGitHub(request, env), request);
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
