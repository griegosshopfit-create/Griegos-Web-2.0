// Paquete local para un Worker protegido. No usar como despliegue estático.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const result = execFileSync(process.execPath, [path.join(__dirname, 'build-public.cjs')],
  { cwd: root, encoding: 'utf8' });
const output = result.match(/Exportación local: ([^\r\n]+)/)?.[1];
if (!output || !fs.statSync(output).isDirectory()) throw new Error('No se creó la exportación pública.');

for (const relative of ['admin/index.html', 'admin/css/control.css', 'admin/js/control.js']) {
  const source = path.join(root, relative);
  const destination = path.join(output, relative);
  if (!fs.statSync(source).isFile()) throw new Error(`Falta el recurso administrativo ${relative}`);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}
for (const retired of ['admin/js/products.js', 'admin/css/products.css']) {
  if (fs.existsSync(path.join(output, retired))) throw new Error(`Demostración antigua incluida: ${retired}`);
}
if (process.argv.includes('--deploy')) {
  const dist = path.join(root, 'dist');
  const target = path.join(dist, 'worker');
  const marker = path.join(dist, '.griegos-worker-generated');
  if (path.relative(root, target).replaceAll('\\', '/') !== 'dist/worker')
    throw new Error('Destino de compilación inesperado.');
  if (fs.existsSync(target)) {
    if (!fs.existsSync(marker) || fs.lstatSync(target).isSymbolicLink())
      throw new Error('dist/worker ya existe y no está identificado como paquete generado.');
    fs.rmSync(target, { recursive: true });
  }
  fs.mkdirSync(dist, { recursive: true });
  fs.cpSync(output, target, { recursive: true });
  fs.writeFileSync(marker, 'Generado por scripts/build-worker-assets.cjs; no editar aquí.\n');
  console.log(`Paquete de despliegue: ${target}`);
}
console.log(`Paquete Worker local: ${output}`);
console.log('Contiene admin/; no desplegarlo como sitio estático ni sin Access y validación Worker.');
