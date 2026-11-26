// Comprueba las rutas dinámicas de portadas y el estado de documentos Odyssey.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const context = {
  URL,
  window: {},
  document: {
    currentScript: { src: 'https://griegos.invalid/scripts/odyssey/main.js' },
    querySelector: () => null,
    addEventListener: () => {}
  }
};
vm.createContext(context);
for (const file of [
  'scripts/odyssey/main.js',
  'data/odyssey/exercises.js',
  'data/odyssey/programs.js',
  'data/odyssey/resources.js',
  'data/odyssey/nutrition.js'
]) vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
const { ODY, ODY_PROGRAMS, ODY_RESOURCES, ODY_NUTRITION } = context.window;
const groups = [
  ['training', ODY_PROGRAMS, 'programas'],
  ['academy', ODY_RESOURCES, 'entrenadores'],
  ['nutrition', ODY_NUTRITION, 'alimentacion']
];
const missing = [];
let checked = 0;
for (const [area, rows, pdfArea] of groups) {
  for (const row of rows) {
    const markup = ODY.coverImage(row.id, '', area);
    const src = markup.match(/\bsrc="([^"]+)"/)?.[1];
    const srcset = markup.match(/\bsrcset="([^"]+)"/)?.[1];
    const urls = [src, ...(srcset || '').split(',').map(part => part.trim().split(/\s+/)[0])].filter(Boolean);
    for (const url of urls) {
      const local = path.resolve(root, '.' + decodeURIComponent(new URL(url).pathname));
      if (!fs.existsSync(local)) missing.push(`${row.id}: ${url}`);
      checked++;
    }
    const pdfMarkup = ODY.pdfAction(pdfArea, row.id);
    const pdfURL = pdfMarkup.match(/href="([^"]+)"/)?.[1];
    if (!pdfURL || !pdfMarkup.includes('Descargar PDF')) missing.push(`${row.id}: descarga no publicada`);
    else {
      const pdfPath = path.resolve(root, '.' + decodeURIComponent(new URL(pdfURL).pathname));
      if (!fs.existsSync(pdfPath) || fs.statSync(pdfPath).size < 1000)
        missing.push(`${row.id}: PDF no encontrado o vacío`);
    }
  }
}
console.log(`${groups.reduce((sum, group) => sum + group[1].length, 0)} recursos Odyssey; ${checked} rutas de portada comprobadas.`);
if (missing.length) {
  console.error(missing.join('\n'));
  process.exitCode = 1;
} else console.log('Portadas y PDF publicados verificados.');
