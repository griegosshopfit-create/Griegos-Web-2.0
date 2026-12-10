// Incrusta admin/productos.html dentro del Worker (worker/admin-page.mjs).
// Se ejecuta antes de desplegar: `node scripts/embed-admin.cjs`.
// El panel se mantiene como archivo real y editable; el Worker sirve una copia
// idéntica para no depender de Pages ni de bindings de assets.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'admin', 'productos.html');
const target = path.join(root, 'worker', 'admin-page.mjs');

if (!fs.existsSync(source)) throw new Error(`No existe ${source}`);
const html = fs.readFileSync(source, 'utf8');

// Verificación 1: el HTML debe ser UTF-8 sin caracteres de reemplazo.
if (html.includes('\uFFFD')) throw new Error('El panel contiene el carácter de reemplazo U+FFFD (codificación rota).');

// Verificación 2: cada <script> inline debe ser JavaScript válido.
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (!scripts.length) throw new Error('El panel no tiene ningún <script> inline.');
for (const [index, match] of scripts.entries()) {
  new vm.Script(match[1], { filename: `admin/productos.html#script-${index + 1}` });
}

// Verificación 3: el HTML no puede cerrar el script desde dentro del JS.
if (/<script>[\s\S]*<\/script>[\s\S]*<script>/i.test(html))
  throw new Error('Hay más de un bloque <script>; el panel debe tener uno solo.');

// Copia local de los 64 productos: se usa si GitHub no responde.
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'data', 'products.js'), 'utf8'), context,
  { filename: 'data/products.js' });
const products = context.window.GRIEGOS_PRODUCTS;
if (!Array.isArray(products) || !products.length) throw new Error('data/products.js no tiene productos.');

const fallbackTag = '<script id="fallback-data" type="application/json">';
if (!html.includes(fallbackTag)) throw new Error('Falta el bloque fallback-data en admin/productos.html.');
const safeJson = JSON.stringify(products).replace(/</g, '\\u003c');
const withFallback = html.replace(
  /<script id="fallback-data" type="application\/json">[\s\S]*?<\/script>/,
  fallbackTag + safeJson + '</script>'
);
if (withFallback === html) throw new Error('No se pudo incrustar la copia local de productos.');

const generated =
  '// ARCHIVO GENERADO por scripts/embed-admin.cjs desde admin/productos.html.\n' +
  '// No editar a mano: cambia admin/productos.html y vuelve a ejecutar el script.\n' +
  'export const ADMIN_HTML = ' + JSON.stringify(withFallback) + ';\n';

if (process.argv.includes('--check')) {
  const current = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  if (current.replace(/\r\n/g, '\n') !== generated.replace(/\r\n/g, '\n')) {
    console.error('worker/admin-page.mjs está desactualizado: ejecuta "node scripts/embed-admin.cjs".');
    process.exit(1);
  }
  console.log('worker/admin-page.mjs está actualizado respecto a admin/productos.html.');
  process.exit(0);
}

fs.writeFileSync(target, generated, 'utf8');

// Verificación 4: el módulo generado se puede importar y devuelve el mismo HTML.
(async () => {
  const module = await import(require('node:url').pathToFileURL(target).href + '?t=' + Date.now());
  if (module.ADMIN_HTML !== withFallback) throw new Error('El HTML generado no coincide con el fuente.');
  console.log(`Panel incrustado: admin/productos.html -> worker/admin-page.mjs ` +
    `(${(withFallback.length / 1024).toFixed(1)} KiB, ${products.length} productos de respaldo).`);
})().catch(error => {
  console.error(error);
  process.exit(1);
});
