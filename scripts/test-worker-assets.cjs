const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

const output = execFileSync(process.execPath, [path.join(__dirname, 'build-worker-assets.cjs')],
  { encoding: 'utf8' }).match(/Paquete Worker local: ([^\r\n]+)/)?.[1];
assert.ok(output && fs.statSync(output).isDirectory());
const wrangler = fs.readFileSync(path.join(__dirname, '..', 'wrangler.toml'), 'utf8');
assert.match(wrangler, /directory\s*=\s*"\.\/dist\/worker"/);
assert.match(wrangler, /run_worker_first\s*=\s*true/);
for (const file of ['index.html', 'store/index.html', 'data/products.js', 'scripts/config.js',
  'admin/index.html', 'admin/css/control.css', 'admin/js/control.js'])
  assert.ok(fs.statSync(path.join(output, file)).isFile(), file);
for (const file of ['admin/js/products.js', 'admin/css/products.css', 'worker/index.mjs', 'debug.log'])
  assert.equal(fs.existsSync(path.join(output, file)), false, file);
console.log('Paquete Worker local: recursos públicos y panel protegido preparados sin demostración antigua.');
