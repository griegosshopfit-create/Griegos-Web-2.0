import { readCart, writeCart, clearCart } from './cart.mjs';
import { getSession, withSession, cartSubtotal, normalizeCartItems, validateOrder, buildWhatsappUrl } from './contract.mjs';
import { withCors, preflight } from './cors.mjs';

const GITHUB_REPO = 'griegosshopfit-create/Griegos-Web-2.0';
const GITHUB_FILE = 'data/products.js';

const ADMIN_HTML =
'<!DOCTYPE html>' +
'<html lang="es">' +
'<head>' +
'<meta charset="UTF-8">' +
'<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
'<title>GRIEGOS Admin - Editar Productos</title>' +
'<style>' +
'  * { box-sizing: border-box; margin: 0; padding: 0; }' +
'  body { font-family: system-ui, -apple-system, sans-serif; background: #0b0c10; color: #fff; padding: 20px; }' +
'  header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; padding-bottom: 10px; border-bottom: 2px solid #c0392b; }' +
'  h1 { font-size: 1.5rem; letter-spacing: 2px; text-transform: uppercase; }' +
'  .btn { background: #c0392b; color: #fff; border: none; padding: 10px 20px; border-radius: 4px; cursor: pointer; font-weight: 600; }' +
'  .btn:hover { background: #e74c3c; }' +
'  .btn:disabled { opacity: 0.5; cursor: not-allowed; }' +
'  .status { margin: 10px 0; padding: 10px; border-radius: 4px; display: none; }' +
'  .status.ok { background: #1e7d3a; color: #fff; border: 1px solid #27ae60; }' +
'  .status.err { background: #922b21; color: #fff; border: 1px solid #c0392b; }' +
'  table { width: 100%; border-collapse: collapse; margin-top: 10px; background: #1a1b21; }' +
'  th, td { padding: 12px; text-align: left; border-bottom: 1px solid #2a2b33; }' +
'  th { background: #16171c; color: #aaa; text-transform: uppercase; font-size: 0.75rem; letter-spacing: 1px; }' +
'  input[type=number] { width: 100px; padding: 6px; background: #0b0c10; border: 1px solid #3a3b45; color: #fff; border-radius: 3px; }' +
'  input[type=number]:focus { outline: none; border-color: #c0392b; }' +
'  .count { margin-bottom: 10px; color: #aaa; }' +
'  .hint { margin-top: 10px; color: #888; font-size: 0.85rem; }' +
'  .loading { display: none; color: #c0392b; font-weight: bold; margin: 10px 0; }' +
'</style>' +
'</head>' +
'<body>' +
'  <header>' +
'    <h1>GRIEGOS Admin</h1>' +
'    <div>' +
'      <span style="color:#888;margin-right:15px;">Productos: <span id="count">0</span></span>' +
'      <button class="btn" id="saveBtn">Guardar en GitHub</button>' +
'    </div>' +
'  </header>' +
'  <div id="status" class="status"></div>' +
'  <div class="loading" id="loading">Guardando en GitHub...</div>' +
'  <div class="hint">Edita los precios directamente. Al guardar, se actualiza <code>data/products.js</code> en GitHub y Pages se redeploya automáticamente.</div>' +
'  <table>' +
'    <thead>' +
'      <tr>' +
'        <th>ID</th>' +
'        <th>Nombre</th>' +
'        <th>Categoría</th>' +
'        <th>Precio (USD)</th>' +
'      </tr>' +
'    </thead>' +
'    <tbody id="tbody"></tbody>' +
'  </table>' +
'  <script>' +
'    (() => {' +
'      "use strict";' +
'      const API_BASE = "";' +
'      const tbody = document.getElementById("tbody");' +
'      const countEl = document.getElementById("count");' +
'      const saveBtn = document.getElementById("saveBtn");' +
'      const statusEl = document.getElementById("status");' +
'      const loadingEl = document.getElementById("loading");' +
'      let products = [];' +
'      function showStatus(msg, type) {' +
'        statusEl.textContent = msg;' +
'        statusEl.className = "status " + type;' +
'        statusEl.style.display = "block";' +
'        setTimeout(() => { statusEl.style.display = "none"; }, 5000);' +
'      }' +
'      function setLoading(loading) {' +
'        loadingEl.style.display = loading ? "block" : "none";' +
'        saveBtn.disabled = loading;' +
'      }' +
'      async function loadProducts() {' +
'        const res = await fetch(API_BASE + "/api/products");' +
'        if (!res.ok) throw new Error("No se pudieron cargar productos: " + res.status);' +
'        const data = await res.json();' +
'        products = data.products || [];' +
'        countEl.textContent = products.length;' +
'        render();' +
'      }' +
'      function render() {' +
'        tbody.innerHTML = "";' +
'        products.forEach((p, i) => {' +
'          const tr = document.createElement("tr");' +
'          tr.innerHTML = "<td style=\\"font-family:monospace;font-size:0.8rem;">" + p.id + "</td>" + "<td>" + p.name + "</td>" + "<td>" + (p.categoryLabel || p.category) + "</td>" + "<td><input type=\"number\" data-idx=\"" + i + "\" value=\"" + p.price + "\" min=\"0.01\" step=\"0.01\"></td>";' +
'          tbody.appendChild(tr);' +
'        });' +
'        tbody.querySelectorAll("input[data-idx]").forEach(input => {' +
'          input.addEventListener("change", (e) => {' +
'            const idx = Number(e.target.dataset.idx);' +
'            const val = Number(e.target.value);' +
'            if (!isNaN(val) && val > 0) products[idx].price = val;' +
'          });' +
'        });' +
'      }' +
'      async function save() {' +
'        setLoading(true);' +
'        try {' +
'          const res = await fetch(API_BASE + "/api/admin/products", {' +
'            method: "PUT",' +
'            headers: { "Content-Type": "application/json" },' +
'            body: JSON.stringify({ products })' +
'          });' +
'          if (!res.ok) {' +
'            const txt = await res.text().catch(() => "");' +
'            throw new Error("Error " + res.status + ": " + txt);' +
'          }' +
'          const result = await res.json();' +
'          showStatus(result.message || "Guardado en GitHub. Pages se redeployará.", "ok");' +
'        } catch (e) {' +
'          showStatus("Error: " + e.message, "err");' +
'        } finally {' +
'          setLoading(false);' +
'        }' +
'      }' +
'      saveBtn.addEventListener("click", save);' +
'      loadProducts().catch(err => {' +
'        showStatus("Error al cargar: " + err.message, "err");' +
'        setLoading(false);' +
'      });' +
'    })();' +
'  </script>' +
'</body>' +
'</html>';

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

async function route(request, env) {
  const path = new URL(request.url).pathname;
  if (request.method === 'OPTIONS' && path.startsWith('/api/')) return preflight(request);
  if (path === '/api/health') return withCors(json({ status: 'ok' }), request);
  if (path === '/admin' || path === '/admin/index.html' || path.startsWith('/admin/')) {
    const headers = new Headers({
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    const origin = request.headers.get('Origin');
    if (origin) headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Credentials', 'true');
    return new Response(ADMIN_HTML, { status: 200, headers });
  }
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
