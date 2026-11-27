// Public data that can be published from the protected GRIEGOS panel.
export const DOCUMENTS = Object.freeze({
  products: { path: '/data/products.js', global: 'GRIEGOS_PRODUCTS', label: 'Productos' },
  config: { path: '/scripts/config.js', global: 'GRIEGOS_CONFIG', label: 'Comercio y contacto' },
  programs: { path: '/data/odyssey/programs.js', global: 'ODY_PROGRAMS', label: 'Entrenamientos' },
  nutrition: { path: '/data/odyssey/nutrition.js', global: 'ODY_NUTRITION', label: 'Nutrición' },
  resources: { path: '/data/odyssey/resources.js', global: 'ODY_RESOURCES', label: 'Academy' }
});

const slug = /^[a-z0-9][a-z0-9-]{0,99}$/;
const imagePath = /^\.\.\/assets\/[a-zA-Z0-9_./% -]+\.(?:webp|avif|jpe?g|png)$/i;
const fail = message => { throw Object.assign(new Error(message), { status: 400 }); };
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const text = (value, max = 300) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const money = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100000 && Math.abs(Math.round(value * 100) - value * 100) < 1e-7;

function checkTree(value, depth = 0) {
  if (depth > 16) fail('El documento tiene demasiados niveles.');
  if (typeof value === 'number' && !Number.isFinite(value)) fail('Hay números no válidos.');
  if (typeof value === 'string' && value.length > 20000) fail('Un texto es demasiado largo.');
  if (Array.isArray(value)) {
    if (value.length > 2000) fail('Hay demasiados elementos.');
    value.forEach(item => checkTree(item, depth + 1));
  } else if (record(value)) {
    for (const [key, item] of Object.entries(value)) {
      if (['__proto__', 'prototype', 'constructor'].includes(key)) fail('Clave no permitida.');
      checkTree(item, depth + 1);
    }
  }
}

function checkIds(items, titleField) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 500) fail('La colección debe tener entre 1 y 500 registros.');
  const ids = new Set();
  for (const item of items) {
    if (!record(item) || !slug.test(item.id) || !text(item[titleField], 300)) fail('Cada registro requiere ID y título válidos.');
    if (ids.has(item.id)) fail('Hay IDs duplicados.');
    ids.add(item.id);
  }
  return ids;
}

export function validateDocument(key, value, previous = null) {
  if (!Object.hasOwn(DOCUMENTS, key)) fail('Documento desconocido.');
  checkTree(value);
  if (key === 'products') {
    const ids = checkIds(value, 'name');
    for (const product of value) {
      if (!money(product.price) || product.price <= 0) fail(`Precio no válido: ${product.id}`);
      if (!['suplementos', 'accesorios', 'ropa-deportiva'].includes(product.category)) fail(`Categoría no válida: ${product.id}`);
      if (!imagePath.test(product.image) || product.image.includes('..', 3)) fail(`Imagen no válida: ${product.id}`);
      if (product.availability !== 'por_confirmar') fail('La disponibilidad pública permanece «Consultar disponibilidad» hasta conciliar el inventario.');
      if ('stock' in product || 'stockByBranch' in product || 'quantity' in product) fail('No publiques cantidades de inventario desde este documento.');
      if (typeof product.featured !== 'boolean') fail(`Destacado no válido: ${product.id}`);
    }
    if (previous) for (const old of previous) if (!ids.has(old.id)) fail(`No se puede retirar el ID publicado ${old.id}; conservarlo protege carritos existentes.`);
  } else if (key === 'config') {
    if (!record(value) || !record(value.contacts) || !record(value.delivery) || !record(value.delivery.shipping)) fail('Falta configuración comercial.');
    for (const field of ['orders', 'support', 'advisor'])
      if (!/^\d{10,15}$/.test(value.contacts[field] || '')) fail(`Contacto inválido: ${field}`);
    if (!Array.isArray(value.delivery.branches) || value.delivery.branches.length !== 2 ||
        new Set(value.delivery.branches.map(branch => branch.id)).size !== 2) fail('Se requieren las dos sedes configuradas.');
    const shipping = value.delivery.shipping;
    if (shipping.estimatedDeliveryHours !== 24 || shipping.currency !== 'USD') fail('El plazo o moneda debe coincidir con los textos comerciales publicados.');
    for (const side of ['este', 'oeste']) {
      const tariffs = shipping.tariffs?.[side];
      if (!Array.isArray(tariffs) || !tariffs.length) fail(`Faltan zonas de ${side}.`);
      const zones = new Set();
      for (const tariff of tariffs) {
        if (!text(tariff.zone, 80) || zones.has(tariff.zone)) fail(`Zona duplicada o inválida en ${side}.`);
        zones.add(tariff.zone);
        if (tariff.price !== undefined && (!money(tariff.price) || tariff.price < 1 || tariff.price > 5)) fail('La tarifa debe coincidir con el rango comercial de 1 a 5 USD.');
        if (tariff.minPrice !== undefined && (!money(tariff.minPrice) || !money(tariff.maxPrice) || tariff.minPrice < 1 || tariff.maxPrice > 5 || tariff.maxPrice < tariff.minPrice)) fail('Rango de tarifa inválido.');
        if (tariff.price === undefined && tariff.minPrice === undefined) fail('La zona necesita tarifa o rango.');
      }
    }
    if (!Array.isArray(value.paymentMethods) || !value.paymentMethods.length) fail('Faltan métodos de pago.');
  } else {
    checkIds(value, key === 'programs' ? 'name' : 'title');
    for (const item of value) {
      if (key === 'programs' && (!Array.isArray(item.sessions) || !item.sessions.length)) fail(`Programa incompleto: ${item.id}`);
      if (key !== 'programs' && (!Array.isArray(item.sections) || !item.sections.length)) fail(`Recurso incompleto: ${item.id}`);
      if (item.store && (!slug.test(item.store.category) || !slug.test(item.store.subcategory))) fail(`Enlace comercial no válido: ${item.id}`);
      if (item.references && (!Array.isArray(item.references) || item.references.some(ref => !text(ref.title, 300) || !/^https:\/\//.test(ref.url)))) fail(`Fuente no válida: ${item.id}`);
    }
  }
  return value;
}

export function publicScript(key, value) {
  const descriptor = DOCUMENTS[key];
  if (!descriptor) fail('Documento desconocido.');
  // Escaping these characters prevents a serialized string from becoming source code.
  const json = JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, character => ({
    '<': '\\u003c', '>': '\\u003e', '&': '\\u0026',
    '\u2028': '\\u2028', '\u2029': '\\u2029'
  })[character]);
  return `window.${descriptor.global} = ${key === 'config' ? `Object.freeze(${json})` : json};\n`;
}
