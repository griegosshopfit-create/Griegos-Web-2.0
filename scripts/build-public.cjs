// Exportación estática local: solo páginas, código de navegador y recursos públicos.
// No despliega ni modifica el repositorio fuente.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const outputBase = path.join(root, 'tmp');
fs.mkdirSync(outputBase, { recursive: true });
const output = process.argv[2]
  ? path.resolve(process.argv[2])
  : fs.mkdtempSync(path.join(outputBase, 'public-export-'));
if (process.argv[2]) {
  const relative = path.relative(root, output).replaceAll('\\', '/');
  if (!relative.startsWith('dist/') && !relative.startsWith('tmp/'))
    throw new Error('La salida debe estar dentro de dist/ o tmp/ del proyecto.');
  if (fs.existsSync(output) && fs.readdirSync(output).length)
    throw new Error(`La salida ya contiene archivos: ${output}`);
  fs.mkdirSync(output, { recursive: true });
}
const areas = new Map([
  ['academy', new Set(['.html'])],
  ['contacto', new Set(['.html'])],
  ['informacion', new Set(['.html'])],
  ['nosotros', new Set(['.html'])],
  ['pages', new Set(['.html'])],
  ['store', new Set(['.html'])],
  ['styles', new Set(['.css'])],
  ['scripts', new Set(['.js'])],
  ['data', new Set(['.js'])],
  ['assets', new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.svg', '.pdf', '.woff', '.woff2'])]
]);
let count = 0;
let bytes = 0;
function copyTree(source, destination, extensions) {
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(destination, entry.name);
    const relative = path.relative(root, from).split(path.sep).join('/');
    if (/(?:^|[._-])(secret|secreto|credential|credenciales|password|private|privado|token|backup|respaldo)(?:[._-]|$)/i.test(entry.name))
      throw new Error(`Nombre privado en fuente pública: ${relative}`);
    if (relative.startsWith('assets/editorial/originales/') ||
      relative === 'assets/editorial/originales') continue;
    if (relative.startsWith('assets/products/') && path.extname(entry.name).toLowerCase() !== '.webp' && entry.isFile()) continue;
    if (relative.startsWith('assets/banners/') && path.extname(entry.name).toLowerCase() === '.png' && entry.isFile()) continue;
    if (entry.isSymbolicLink()) throw new Error(`Enlace simbólico no permitido: ${from}`);
    if (entry.isDirectory()) copyTree(from, to, extensions);
    else if (entry.isFile() && extensions.has(path.extname(entry.name).toLowerCase())) {
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
      count++;
      bytes += fs.statSync(from).size;
    }
  }
}
fs.copyFileSync(path.join(root, 'index.html'), path.join(output, 'index.html'));
count++;
bytes += fs.statSync(path.join(root, 'index.html')).size;
for (const [directory, extensions] of areas) {
  const source = path.join(root, directory);
  if (fs.existsSync(source)) copyTree(source, path.join(output, directory), extensions);
}
for (const forbidden of ['admin', 'calificanos', '.git', 'tmp', 'scripts/build-public.cjs', 'scripts/generate_academy_pdfs.py']) {
  if (fs.existsSync(path.join(output, forbidden))) throw new Error(`Archivo privado en exportación: ${forbidden}`);
}
console.log(`Exportación local: ${output}\n${count} archivos, ${(bytes / 1024 / 1024).toFixed(2)} MiB.`);
