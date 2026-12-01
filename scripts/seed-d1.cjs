// Genera un SQL de bootstrap para D1 desde los documentos públicos actuales.
// Uso: node scripts/seed-d1.cjs
// Después: wrangler d1 execute griegos-db --local --file=tmp/seed-documents.sql
// ⚠️ Solo para una base vacía o local; el SQL empieza con DELETE.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const documents = [
  ['products', 'data/products.js', 'GRIEGOS_PRODUCTS'],
  ['config', 'scripts/config.js', 'GRIEGOS_CONFIG'],
  ['programs', 'data/odyssey/programs.js', 'ODY_PROGRAMS'],
  ['nutrition', 'data/odyssey/nutrition.js', 'ODY_NUTRITION'],
  ['resources', 'data/odyssey/resources.js', 'ODY_RESOURCES']
];

function load(relativePath, globalName) {
  const sandbox = { window: {} };
  const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
  vm.runInNewContext(source, sandbox, { filename: relativePath });
  const value = sandbox.window[globalName];
  if (value === undefined) throw new Error(`No se encontró ${globalName} en ${relativePath}`);
  return value;
}

const values = Object.fromEntries(documents.map(([key, file, globalName]) => [key, load(file, globalName)]));
const timestamp = new Date().toISOString();
const actor = 'bootstrap-local';
// D1 local rechaza sentencias muy grandes (SQLITE_TOOBIG). Se carga por trozos.
const CHUNK = 20000;
const sqlText = text => `'${text.replace(/'/g, "''")}'`;

const statements = ['DELETE FROM site_documents;', 'DELETE FROM site_audit;'];
for (const [key, value] of Object.entries(values)) {
  statements.push(
    `INSERT INTO site_documents (key,draft_json,published_json,version,updated_at,published_at,updated_by) ` +
    `VALUES ('${key}','','',1,'${timestamp}','${timestamp}','${actor}');`
  );
  const characters = Array.from(JSON.stringify(value)); // no parte pares sustitutos
  for (let offset = 0; offset < characters.length; offset += CHUNK) {
    const chunk = characters.slice(offset, offset + CHUNK).join('');
    statements.push(
      `UPDATE site_documents SET draft_json = draft_json || ${sqlText(chunk)} WHERE key = '${key}';`
    );
  }
  statements.push(`UPDATE site_documents SET published_json = draft_json WHERE key = '${key}';`);
}
statements.push(
  `INSERT INTO site_audit (document_key,action,actor,version,created_at) ` +
  `VALUES ('*','bootstrap','${actor}',1,'${timestamp}');`
);

const output = path.join(root, 'tmp', 'seed-documents.sql');
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, `-- Generado por scripts/seed-d1.cjs el ${timestamp}\n${statements.join('\n')}\n`);
console.log(output);
console.log(`Documentos: ${Object.keys(values).join(', ')}`);
console.log(`Productos: ${values.products.length}`);
