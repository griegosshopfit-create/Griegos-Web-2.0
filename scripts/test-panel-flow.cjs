// Comprobación puntual: ejecuta el panel con un DOM mínimo y un Worker simulado.
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');

const html = fs.readFileSync(path.join(__dirname, '..', 'admin', 'productos.html'), 'utf8');const script = html.match(/<script>([\s\S]*?)<\/script>/);
if (!script) throw new Error('No se encontró el script del panel.');

const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
const nodes = new Map();
const created = [];

function makeNode(tag) {
  const element = {
    tag: tag || 'div',
    id: '',
    hidden: false,
    textContent: '',
    innerHTML: '',
    className: '',
    value: '',
    disabled: false,
    type: '', min: '', step: '', inputMode: '',
    dataset: {},
    style: {},
    children: [],
    options: { length: 1, remove() {} },
    classList: { add() {}, remove() {} },
    appendChild(child) { element.children.push(child); return child; },
    removeChild() {},
    setAttribute() {},
    focus() {},
    addEventListener(name, fn) { element['on' + name] = fn; },
    querySelectorAll() { return []; }
  };
  created.push(element);
  return element;
}
function node(id) {
  if (!ids.has(id)) return null;
  if (!nodes.has(id)) { const element = makeNode('div'); element.id = id; nodes.set(id, element); }
  return nodes.get(id);
}

const document = {
  getElementById: node,
  createElement(tag) { return makeNode(tag); },
  createDocumentFragment() { return makeNode('fragment'); }
};

const window = {
  sessionStorage: {
    _data: {},
    getItem(key) { return this._data[key] || null; },
    setItem(key, value) { this._data[key] = String(value); },
    removeItem(key) { delete this._data[key]; }
  },
  setTimeout() { return 0; },
  confirm() { return true; },
  location: { reload() {} },
  addEventListener() {}
};

let key = null;
let puts = 0;
let lastPut = null;
const products = [
  { id: 'p1', name: 'Producto uno', category: 'x', categoryLabel: 'X', price: 10 },
  { id: 'p2', name: 'Producto dos', category: 'x', categoryLabel: 'X', price: 20 }
];

function response(status, body) {
  return { status, ok: status >= 200 && status < 300, json: async () => body };
}

async function fakeFetch(url, init = {}) {
  const method = (init.method || 'GET').toUpperCase();
  const headers = init.headers || {};
  const provided = headers['X-Admin-Key'] || headers['x-admin-key'] || null;
  if (!provided) return response(401, { error: 'Clave del panel requerida.', auth: 'required' });
  if (provided !== 'clave-buena') return response(401, { error: 'Clave del panel requerida.', auth: 'required' });
  key = provided;
  if (method === 'PUT') {
    puts++;
    lastPut = JSON.parse(init.body);
    return response(200, { ok: true, count: lastPut.products.length, commitUrl: 'https://github.com/commit/1', message: 'ok' });
  }
  return response(200, { products, count: products.length, repo: 'r', path: 'data/products.js', sha: 'abc1234', protected: true });
}

const context = vm.createContext({
  window, document, console, fetch: fakeFetch,
  sessionStorage: window.sessionStorage,
  setTimeout: window.setTimeout,
  Promise, JSON, Number, Array, Object, String, isFinite, Error
});

vm.runInContext(script[1], context, { filename: 'admin/productos.html' });

const flush = async () => { for (let i = 0; i < 12; i++) await new Promise(resolve => setImmediate(resolve)); };

(async () => {
  await flush();
  const login = node('login');
  const loginError = node('login-error');
  assert.equal(login.hidden, false, 'debe pedir la clave');
  assert.equal(loginError.hidden, true, 'sin error la primera vez');
  assert.equal(key, null);

  node('login-key').value = 'clave-mala';
  node('login-form').onsubmit({ preventDefault() {} });
  await flush();
  assert.equal(login.hidden, false, 'con clave mala debe seguir pidiendo');
  assert.equal(loginError.hidden, false, 'debe mostrar "Clave incorrecta"');
  assert.match(loginError.textContent, /incorrecta/i);
  assert.equal(window.sessionStorage.getItem('griegos_admin_key'), null, 'no guarda la clave mala');

  node('login-key').value = 'clave-buena';
  node('login-form').onsubmit({ preventDefault() {} });
  await flush();
  key = 'clave-buena';
  assert.equal(login.hidden, true, 'con clave buena debe entrar');
  assert.equal(node('logout').hidden, false);
  assert.equal(node('counter').textContent, '2 productos');
  assert.equal(window.sessionStorage.getItem('griegos_admin_key'), 'clave-buena');
  assert.match(node('notice').className, /notice show ok/);

  const priceInput = created.find(item => item.tag === 'input' && item.type === 'number');
  assert.ok(priceInput, 'debe crear un input de precio');
  priceInput.value = '12.5';
  priceInput.oninput();
  await flush();
  assert.equal(node('save').disabled, false, 'guardar debe activarse con cambios');

  node('save').onclick();
  await flush();
  assert.equal(puts, 1, 'debe hacer un PUT');
  assert.equal(lastPut.products[0].price, 12.5);
  assert.equal(node('logout').hidden, false);
  assert.match(node('notice').className, /notice show ok/);
  assert.equal(node('save').disabled, true, 'guardar se desactiva tras guardar');

  console.log('Panel simulado: clave, carga de 2 productos, edición de precio y guardado OK.');
})().catch(error => { console.error(error); process.exit(1); });
