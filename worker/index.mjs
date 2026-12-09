import { DOCUMENTS, publicScript, validateDocument } from './validate.mjs';
import { readCart, writeCart, clearCart } from './cart.mjs';
import { getSession, withSession, cartSubtotal, normalizeCartItems, validateOrder, buildWhatsappUrl } from './contract.mjs';
import { withCors, preflight } from './cors.mjs';

const GITHUB_REPO = 'griegosshopfit-create/Griegos-Web-2.0';
const GITHUB_FILE = 'data/products.js';

function toBase64(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

async function githubRequest(env, method, path, body) {
  const token = env.GITHUB_TOKEN;
  if (!token) throw Object.assign(new Error('GITHUB_TOKEN no configurado en el Worker.'), { status: 503 });
  const headers = {
    'Authorization': `Bearer ${token}`,
    'Accept': 'application/vnd.github+json',
    'User-Agent': 'griegos-admin'
  };
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`https://api.github.com${path}`, {
    method, headers, body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw Object.assign(new Error(`GitHub API ${res.status}: ${text}`), { status: res.status >= 400 && res.status < 500 ? 400 : 502 });
  }
  return res.json();
}

async function updateProductsOnGitHub(request, env) {
  const input = await readJSON(request);
  if (!input || !Array.isArray(input.products)) {
    return error('Se esperaba { products: [...] }', 400);
  }
  const products = input.products;

  // Leer archivo actual para obtener SHA
  let fileInfo;
  try {
    fileInfo = await githubRequest(env, 'GET', `/repos/${GITHUB_REPO}/contents/${GITHUB_FILE}`);
  } catch (e) {
    return error('No se pudo leer products.js en GitHub: ' + e.message, 502);
  }

  const sha = fileInfo.sha;
  const currentContent = unescape(encodeURIComponent(atob(fileInfo.content)));

  // Reemplazar solo el array de productos
  const newContent = currentContent.replace(
    /window\.GRIEGOS_PRODUCTS\s*=\s*\[[\s\S]*?\];/,
    `window.GRIEGOS_PRODUCTS = ${JSON.stringify(products, null, 2)};`
  );

  if (newContent === currentContent) {
    return error('No se detectaron cambios en products.js.', 400);
  }

  const encodedContent = toBase64(newContent);

  try {
    await githubRequest(env, 'PUT', `/repos/${GITHUB_REPO}/contents/${GITHUB_FILE}`, {
      message: 'Actualizar productos desde panel admin GRIEGOS',
      content: encodedContent,
      sha: sha,
      branch: 'main'
    });
  } catch (e) {
    return error('No se pudo actualizar products.js en GitHub: ' + e.message, 502);
  }

  return json({ ok: true, message: 'products.js actualizado en GitHub. Pages se redeplegará automáticamente.' });
}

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

async function publishedDocument(env, key) {
  if (!env.DB) throw Object.assign(new Error('Base de datos sin configurar.'), { status: 503 });
  const row = await env.DB.prepare('SELECT published_json,version,published_at FROM site_documents WHERE key = ?')
    .bind(key).first();
  if (!row?.published_json) throw Object.assign(new Error('Documento no publicado.'), { status: 404 });
  return { value: JSON.parse(row.published_json), version: row.version, publishedAt: row.published_at };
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

function verifyWriteOrigin(request) {
  if (request.headers.get('Origin') !== new URL(request.url).origin)
    throw Object.assign(new Error('Origen no autorizado.'), { status: 403 });
}

async function getDocument(db, key) {
  return db.prepare('SELECT key,draft_json,published_json,version,updated_at,published_at,updated_by FROM site_documents WHERE key = ?')
    .bind(key).first();
}

async function adminAPI(request, env, path, identity) {
  if (!env.DB) return error('Base de datos administrativa sin configurar.', 503);
  const method = request.method;
  if (!['GET', 'PUT', 'POST'].includes(method)) return error('Método no permitido.', 405);
  try {
    if (method !== 'GET') verifyWriteOrigin(request);
    if (path === '/api/admin/session' && method === 'GET')
      return json({ email: identity.email });
    if (path === '/api/admin/documents' && method === 'GET') {
      const result = await env.DB.prepare('SELECT key,version,updated_at,published_at,updated_by FROM site_documents ORDER BY key').all();
      return json({ documents: result.results || [] });
    }
    if (path === '/api/admin/history' && method === 'GET') {
      const result = await env.DB.prepare('SELECT document_key,action,actor,version,created_at FROM site_audit ORDER BY id DESC LIMIT 50').all();
      return json({ events: result.results || [] });
    }
    if (path === '/api/admin/bootstrap' && method === 'POST') {
      const input = await readJSON(request);
      if (!input || !input.documents || Object.keys(input.documents).sort().join('|') !== Object.keys(DOCUMENTS).sort().join('|'))
        return error('La importación inicial necesita los cinco documentos públicos.', 400);
      for (const key of Object.keys(DOCUMENTS)) validateDocument(key, input.documents[key]);
      const count = await env.DB.prepare('SELECT COUNT(*) AS total FROM site_documents').first();
      if (count?.total !== 0) return error('La base ya fue inicializada.', 409);
      const timestamp = now();
      const statements = Object.keys(DOCUMENTS).map(key => env.DB.prepare(
        'INSERT INTO site_documents (key,draft_json,published_json,version,updated_at,published_at,updated_by) VALUES (?,?,?,1,?,?,?)'
      ).bind(key, JSON.stringify(input.documents[key]), JSON.stringify(input.documents[key]), timestamp, timestamp, identity.email));
      statements.push(env.DB.prepare(
        "INSERT INTO site_audit (document_key,action,actor,version,created_at) VALUES ('*','bootstrap',?,1,?)"
      ).bind(identity.email, timestamp));
      await env.DB.batch(statements);
      return json({ imported: Object.keys(DOCUMENTS).length }, 201);
    }
    const match = path.match(/^\/api\/admin\/documents\/(products|config|programs|nutrition|resources)(\/publish)?$/);
    if (!match) return error('Ruta administrativa desconocida.', 404);
    const key = match[1];
    const publish = Boolean(match[2]);
    const row = await getDocument(env.DB, key);
    if (!row) return error('Documento no inicializado.', 404);
    if (method === 'GET' && !publish)
      return json({ key, version: row.version, draft: JSON.parse(row.draft_json), published: JSON.parse(row.published_json),
        updatedAt: row.updated_at, publishedAt: row.published_at, updatedBy: row.updated_by });
    if (method === 'PUT' && !publish) {
      const input = await readJSON(request);
      if (!Number.isInteger(input?.expectedVersion) || input.expectedVersion !== row.version)
        return error('El documento cambió. Recarga antes de guardar.', 409);
      validateDocument(key, input.draft, JSON.parse(row.published_json));
      const timestamp = now();
      const changed = await env.DB.batch([
        env.DB.prepare('UPDATE site_documents SET draft_json=?,version=version+1,updated_at=?,updated_by=? WHERE key=? AND version=?')
          .bind(JSON.stringify(input.draft), timestamp, identity.email, key, row.version),
        env.DB.prepare("INSERT INTO site_audit (document_key,action,actor,version,created_at) SELECT ?, 'save', ?, version, ? FROM site_documents WHERE key=? AND version=?")
          .bind(key, identity.email, timestamp, key, row.version + 1)
      ]);
      if (!changed[0].meta?.changes) return error('Conflicto de edición. Recarga el documento.', 409);
      return json({ key, version: row.version + 1, saved: true });
    }
    if (method === 'POST' && publish) {
      const input = await readJSON(request);
      if (!Number.isInteger(input?.expectedVersion) || input.expectedVersion !== row.version)
        return error('El documento cambió. Recarga antes de publicar.', 409);
      validateDocument(key, JSON.parse(row.draft_json), JSON.parse(row.published_json));
      const timestamp = now();
      const changed = await env.DB.batch([
        env.DB.prepare('UPDATE site_documents SET published_json=draft_json,version=version+1,published_at=?,updated_at=?,updated_by=? WHERE key=? AND version=?')
          .bind(timestamp, timestamp, identity.email, key, row.version),
        env.DB.prepare("INSERT INTO site_audit (document_key,action,actor,version,created_at) SELECT ?, 'publish', ?, version, ? FROM site_documents WHERE key=? AND version=?")
          .bind(key, identity.email, timestamp, key, row.version + 1)
      ]);
      if (!changed[0].meta?.changes) return error('Conflicto de publicación. Recarga el documento.', 409);
      return json({ key, version: row.version + 1, published: true });
    }
    return error('Método no permitido.', 405);
  } catch (reason) {
    if (reason.status) return error(reason.message, reason.status);
    if (reason instanceof SyntaxError || reason.message?.includes('no válido') || reason.message?.includes('Falta') ||
        reason.message?.includes('requiere') || reason.message?.includes('demasiado') || reason.message?.includes('public') ||
        reason.message?.includes('duplicad') || reason.message?.includes('Precio') || reason.message?.includes('tarifa') ||
        reason.message?.includes('se puede') || reason.message?.includes('Colección'))
      return error(reason.message, 400);
    console.error(JSON.stringify({ event: 'admin_api_error', path, message: String(reason.message || reason) }));
    return error('No se pudo completar la operación.', 500);
  }
}

async function route(request, env) {
  const path = new URL(request.url).pathname;
  if (request.method === 'OPTIONS' && path.startsWith('/api/')) return preflight(request);
  if (path === '/api/health') return json({ status: 'ok' });
  if (path === '/api/admin/documents/products' && request.method === 'PUT') {
    return withCors(await updateProductsOnGitHub(request, env), request);
  }
  if (path.startsWith('/api/admin/')) {
    return withCors(adminAPI(request, env, path, { email: 'admin', token: null }), request);
  }
  if (path === '/admin' || path.startsWith('/admin/')) {
    if (env.ASSETS) {
      const response = await env.ASSETS.fetch(request);
      if (response.status !== 404) {
        const headers = new Headers(response.headers);
        headers.set('Cache-Control', 'no-store');
        headers.set('X-Robots-Tag', 'noindex, nofollow');
        headers.set('X-Content-Type-Options', 'nosniff');
        return new Response(response.body, { status: response.status, headers });
      }
    }
    return error('Ruta no encontrada.', 404);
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
        const orderId = `GRG-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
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
  const document = Object.entries(DOCUMENTS).find(([, descriptor]) => descriptor.path === path);
  if (document && env.DB) {
    try {
      const row = await env.DB.prepare('SELECT published_json FROM site_documents WHERE key = ?').bind(document[0]).first();
      if (row?.published_json) return new Response(publicScript(document[0], JSON.parse(row.published_json)), {
        headers: { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff' }
      });
    } catch (reason) {
      console.error(JSON.stringify({ event: 'published_read_error', key: document[0], message: String(reason.message || reason) }));
    }
  }
  if (env.ASSETS) {
    const asset = await env.ASSETS.fetch(request);
    if (asset.status !== 404) return asset;
  }
  return error('Ruta no encontrada.', 404);
}

async function handle(request, env) {
  return withCors(await route(request, env), request);
}

export default { fetch: handle };
export { handle, route };
