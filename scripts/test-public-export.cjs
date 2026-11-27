const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const output = execFileSync(process.execPath, [path.join(__dirname, 'build-public.cjs')],
  { cwd: root, encoding: 'utf8' });
const folder = output.match(/Exportación local: ([^\r\n]+)/)?.[1];
assert.ok(folder && fs.statSync(folder).isDirectory());
const forbidden = /(?:^|\/)(?:admin|\.git|\.agents|\.codex|tmp|node_modules|backup|backups)(?:\/|$)|(?:^|\/)(?:\.env(?:\..*)?|.*\.(?:bak|zip|ps1|py|cjs|md|log))$|(?:^|[._-])(?:secret|secreto|credential|credenciales|password|private|privado|token|backup|respaldo)(?:[._-]|$)/i;
const files = [];
function visit(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    const relative = path.relative(folder, absolute).split(path.sep).join('/');
    assert.equal(forbidden.test(relative), false, `Archivo privado: ${relative}`);
    if (entry.isDirectory()) visit(absolute);
    else {
      assert.equal(entry.isFile(), true, `Tipo inesperado: ${relative}`);
      files.push(relative);
    }
  }
}
visit(folder);
assert.equal(files.filter(file => file.startsWith('assets/academy/pdfs/') && file.endsWith('.pdf')).length, 35);
assert.equal(files.filter(file => file.startsWith('assets/academy/covers/') && file.endsWith('.jpg')).length, 70);
for (const category of ['suplementos', 'accesorios', 'ropa-deportiva']) {
  assert.ok(files.includes(`assets/portals/store/${category}-desktop.webp`));
  assert.ok(files.includes(`assets/portals/store/${category}-mobile.webp`));
}
for (const category of ['training', 'nutrition', 'academy'])
  assert.ok(files.includes(`assets/portals/odyssey/${category}.webp`));
for (const category of ['suplementos', 'accesorios', 'ropa-deportiva', 'training', 'nutrition', 'academy'])
  assert.ok(files.includes(`assets/portals/icons/${category}.svg`));
assert.equal(files.includes('assets/editorial/griegos-fitness-categories-collage.png'), false);
for (const privatePath of ['admin/', 'calificanos/', '.git/', 'scripts/build-public.cjs', 'scripts/generate_academy_pdfs.py', 'scripts/test-store-checkout.cjs'])
  assert.equal(files.some(file => file.startsWith(privatePath)), false, privatePath);
console.log(`${files.length} archivos públicos auditados; 35 PDF y 70 portadas incluidos; privados excluidos.`);
