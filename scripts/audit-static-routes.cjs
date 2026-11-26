// Comprueba rutas locales literales y anclas sin abrir un servidor ni modificar archivos.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2] || path.resolve(__dirname, '..'));
const ignored = new Set(['.git', '.cloudflare', 'site-public', 'tmp', 'node_modules']);
const files = [];
function visit(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!ignored.has(entry.name)) visit(path.join(directory, entry.name));
    } else if (entry.isFile()) files.push(path.join(directory, entry.name));
  }
}
visit(root);
const pages = files.filter(file => file.endsWith('.html'));
const styles = files.filter(file => file.endsWith('.css'));
const ids = new Map(pages.map(file => [file, new Set(
  [...fs.readFileSync(file, 'utf8').matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)]
    .map(match => match[1])
)]));
const errors = [];
let checked = 0;
function hasExactCase(relative) {
  let directory = root;
  for (const part of relative.split(path.sep)) {
    if (!part) continue;
    if (!fs.existsSync(directory) ||
      !fs.readdirSync(directory).includes(part)) return false;
    directory = path.join(directory, part);
  }
  return true;
}
function check(file, reference) {
  const value = reference.trim().replace(/&amp;/g, '&');
  if (!value || value.includes('${') || /^(?:https?:|data:|mailto:|tel:|javascript:|\/\/)/i.test(value)) return;
  let target;
  try {
    const from = '/' + path.relative(root, file).split(path.sep).join('/');
    const url = new URL(value, `https://griegos.invalid${from}`);
    const pathname = decodeURIComponent(url.pathname);
    target = path.resolve(root, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname));
    const relative = path.relative(root, target);
    if (relative.startsWith('..') || path.isAbsolute(relative) || !fs.existsSync(target)) {
      errors.push(`${path.relative(root, file)} → ${value}: archivo ausente`);
      return;
    }
    if (!hasExactCase(relative)) errors.push(`${path.relative(root, file)} → ${value}: mayúsculas/minúsculas`);
    // admin/index.html implementa sus vistas con location.hash y un router JS.
    if (url.hash && target.endsWith('.html') && ids.has(target) &&
      path.relative(root, target).split(path.sep).join('/') !== 'admin/index.html') {
      const anchor = decodeURIComponent(url.hash.slice(1));
      if (anchor && !ids.get(target).has(anchor))
        errors.push(`${path.relative(root, file)} → ${value}: ancla ausente`);
    }
    checked++;
  } catch {
    errors.push(`${path.relative(root, file)} → ${value}: URL inválida`);
  }
}
for (const file of pages) {
  const html = fs.readFileSync(file, 'utf8');
  for (const match of html.matchAll(/\b(?:href|src)\s*=\s*["']([^"']*)["']/gi)) check(file, match[1]);
  for (const match of html.matchAll(/\bsrcset\s*=\s*["']([^"']*)["']/gi)) {
    for (const candidate of match[1].split(',')) check(file, candidate.trim().split(/\s+/)[0]);
  }
}
for (const file of styles) {
  const css = fs.readFileSync(file, 'utf8');
  for (const match of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) check(file, match[1]);
}
console.log(`${pages.length} páginas HTML, ${styles.length} CSS, ${checked} referencias locales comprobadas.`);
if (errors.length) {
  console.error(`${errors.length} problemas:\n${errors.join('\n')}`);
  process.exitCode = 1;
} else console.log('Rutas y anclas literales correctas.');
