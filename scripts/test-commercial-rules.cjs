// Verifica las reglas comerciales existentes sin enviar solicitudes reales.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const context = { window: {} };
vm.createContext(context);
for (const file of ['scripts/config.js', 'scripts/calculators.js', 'data/products.js', 'scripts/products.js'])
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
const calc = context.window.GRIEGOS_CALCULATORS;
const catalog = context.window.GRIEGOS_PRODUCTS;
const products = context.window.GRIEGOS_PRODUCTS_MODULE;
assert.equal(calc.qualifiesForFreeDelivery(100), false);
assert.equal(calc.qualifiesForFreeDelivery(100.01), true);
const quoted = calc.calculateTotal({ items: [{ price: 100, quantity: 1 }], branchId: 'oeste', zoneName: 'Vedado' });
assert.equal(quoted.shipping, 2.5);
assert.equal(quoted.total, 102.5);
const free = calc.calculateTotal({ items: [{ price: 100.01, quantity: 1 }], branchId: 'oeste', zoneName: 'Vedado' });
assert.equal(free.shipping, 0);
assert.equal(free.total, 100.01);
const variable = calc.calculateTotal({ items: [{ price: 25, quantity: 1 }], branchId: 'oeste', zoneName: 'La Lisa' });
assert.equal(variable.totalAvailable, false);
assert.equal(variable.shippingDetails.minPrice, 1.75);
assert.equal(variable.shippingDetails.maxPrice, 2.5);
for (const zoneName of ['Virgen del Camino', 'San Miguel', 'Cotorro']) {
  const request = calc.calculateTotal({ items: [{ price: 25, quantity: 1 }], branchId: 'este', zoneName });
  assert.equal(request.shipping, 5, zoneName);
}
for (const zoneName of ['Luyanó', 'Lawton', 'Víbora']) {
  const request = calc.calculateTotal({ items: [{ price: 25, quantity: 1 }], branchId: 'oeste', zoneName });
  assert.equal(request.shipping, 3.75, zoneName);
}
assert.equal(products.isAvailable(catalog[0]), true); // Solicitud permitida; inventario sin confirmar.
assert.equal(products.isAvailable({ ...catalog[0], availability: 'agotado' }), false);
console.log('Umbral, tarifa, rango y estados comerciales correctos.');
