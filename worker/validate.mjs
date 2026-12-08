// Public data that can be published from the protected GRIEGOS panel.
export const DOCUMENTS = Object.freeze({
  products: { path: '/data/products.js', global: 'GRIEGOS_PRODUCTS', label: 'Productos' },
  config: { path: '/scripts/config.js', global: 'GRIEGOS_CONFIG', label: 'Comercio y contacto' },
  programs: { path: '/data/odyssey/programs.js', global: 'ODY_PROGRAMS', label: 'Entrenamientos' },
  nutrition: { path: '/data/odyssey/nutrition.js', global: 'ODY_NUTRITION', label: 'Nutrición' },
  resources: { path: '/data/odyssey/resources.js', global: 'ODY_RESOURCES', label: 'Academy' }
});

const slug = /^[a-z0-9][a-z0-9-]{0,99}$/;
const imagePath = /^\.\.\/assets\/(?:[a-zA-Z0-9_./ -]|%20)+\.(?:webp|avif|jpe?g|png)$/i;
const fail = message => { throw Object.assign(new Error(message), { status: 400 }); };
const record = value => value && typeof value === 'object' && !Array.isArray(value);
const text = (value, max = 300) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const money = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100000 && Math.abs(Math.round(value * 100) - value * 100) < 1e-7;
const stringList = (value, maxItems = 30) => Array.isArray(value) && value.length <= maxItems &&
  value.every(item => text(item, 2000));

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
      if (!slug.test(product.subcategory) || !text(product.categoryLabel, 80) ||
          !text(product.subcategoryLabel, 80) ||
          (product.description !== undefined && !text(product.description, 2000)) ||
          (product.tags !== undefined && !stringList(product.tags, 30)) ||
          (product.brand && !text(product.brand, 100)))
        fail(`Ficha incompleta: ${product.id}`);
      if (!imagePath.test(product.image) || product.image.includes('..', 3)) fail(`Imagen no válida: ${product.id}`);
      if (product.availability !== 'por_confirmar') fail('La disponibilidad pública permanece «Consultar disponibilidad» hasta conciliar el inventario.');
      if ('stock' in product || 'stockByBranch' in product || 'quantity' in product) fail('No publiques cantidades de inventario desde este documento.');
      if (typeof product.featured !== 'boolean') fail(`Destacado no válido: ${product.id}`);
    }
    if (previous) for (const old of previous) if (!ids.has(old.id)) fail(`No se puede retirar el ID publicado ${old.id}; conservarlo protege carritos existentes.`);
  } else if (key === 'config') {
    if (!record(value) || !record(value.contacts) || !record(value.delivery) || !record(value.delivery.shipping)) fail('Falta configuración comercial.');
    for (const field of ['orders', 'support', 'advisor', 'claims'])
      if (!/^\d{10,15}$/.test(value.contacts[field] || '')) fail(`Contacto inválido: ${field}`);
    if (!/^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(value.contacts.email || ''))
      fail('Correo de reclamaciones inválido.');
    for (const [field, hosts] of Object.entries({
      facebook: ['facebook.com', 'www.facebook.com'],
      instagram: ['instagram.com', 'www.instagram.com']
    })) {
      let url;
      try { url = new URL(value.social?.[field]); } catch { fail(`Red social inválida: ${field}`); }
      if (url.protocol !== 'https:' || !hosts.includes(url.hostname) || url.username || url.password || url.pathname === '/')
        fail(`Red social inválida: ${field}`);
    }
    if (!Array.isArray(value.delivery.branches) || value.delivery.branches.length !== 2 ||
        new Set(value.delivery.branches.map(branch => branch.id)).size !== 2) fail('Se requieren las dos sedes configuradas.');
    const shipping = value.delivery.shipping;
    if (shipping.estimatedDeliveryHours !== 24 || shipping.currency !== 'USD' ||
        shipping.freeDeliveryThresholdUSD !== 100 ||
        shipping.freeDeliveryRule !== 'subtotal-greater-than-threshold')
      fail('El plazo, moneda o umbral debe coincidir con los textos comerciales publicados.');
    for (const side of ['este', 'oeste']) {
      const tariffs = shipping.tariffs?.[side];
      if (!Array.isArray(tariffs) || !tariffs.length) fail(`Faltan zonas de ${side}.`);
      const zones = new Set();
      for (const tariff of tariffs) {
        if (!text(tariff.zone, 80) || zones.has(tariff.zone)) fail(`Zona duplicada o inválida en ${side}.`);
        zones.add(tariff.zone);
        if (tariff.price !== undefined && tariff.minPrice !== undefined) fail('Usa una tarifa fija o un rango, no ambos.');
        if (tariff.price !== undefined && (!money(tariff.price) || tariff.price < 1 || tariff.price > 5)) fail('La tarifa debe coincidir con el rango comercial de 1 a 5 USD.');
        if (tariff.minPrice !== undefined && (!money(tariff.minPrice) || !money(tariff.maxPrice) || tariff.minPrice < 1 || tariff.maxPrice > 5 || tariff.maxPrice < tariff.minPrice)) fail('Rango de tarifa inválido.');
        if (tariff.price === undefined && tariff.minPrice === undefined) fail('La zona necesita tarifa o rango.');
      }
    }
    if (!Array.isArray(value.paymentMethods) || !value.paymentMethods.length) fail('Faltan métodos de pago.');
    if (!Array.isArray(value.categories) || !value.categories.length ||
        value.categories.some(category => !slug.test(category.id) || !text(category.name, 100) ||
          (category.subcategories && (!Array.isArray(category.subcategories) ||
            category.subcategories.some(sub => !slug.test(sub.id) || !text(sub.name, 100))))))
      fail('Categorías no válidas.');
  } else {
    checkIds(value, key === 'programs' ? 'name' : 'title');
    for (const item of value) {
      if (key === 'programs') {
        if (!text(item.goal) || !text(item.summary, 2000) || !text(item.level, 100) ||
            !text(item.place, 100) || !text(item.specialty, 100) ||
            !Number.isInteger(item.days) || item.days < 1 || item.days > 7 ||
            !Number.isInteger(item.duration) || item.duration < 1 || item.duration > 104 ||
            !stringList(item.equipment) || !Array.isArray(item.progression) || !item.progression.length ||
            item.progression.some(phase => !text(phase.title) || !text(phase.text, 2000)) ||
            !Array.isArray(item.supplements) || item.supplements.some(supplement =>
              !text(supplement.name) || !text(supplement.use, 2000) || !text(supplement.query, 100)) ||
            !Array.isArray(item.sessions) || !item.sessions.length || item.sessions.length !== item.days ||
            item.sessions.some(session => !text(session.name) || !Array.isArray(session.rows) || !session.rows.length ||
              session.rows.some(row => !slug.test(row.exercise) || !Number.isInteger(row.sets) ||
                row.sets < 1 || row.sets > 20 || !text(row.reps, 100) || !text(row.rest, 100) ||
                !text(row.intensity, 200))))
          fail(`Programa incompleto: ${item.id}`);
      } else {
        if (!text(item.category, 100) || !text(item.objective, 1000) ||
            !text(item.intro, 2000) || !text(item.limitations, 2000) ||
            !Array.isArray(item.sections) || !item.sections.length ||
            item.sections.some(section => !text(section.heading, 300) ||
              (!stringList(section.paragraphs || []) || !stringList(section.bullets || []) ||
                !(section.paragraphs?.length || section.bullets?.length))))
          fail(`Recurso incompleto: ${item.id}`);
      }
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
