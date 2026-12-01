/* Carga centralizada de datos públicos con fallback local.
   - Fuente local: window.GRIEGOS_PRODUCTS / window.GRIEGOS_CONFIG ya cargados por scripts estáticos.
   - Fuente remota: Worker/API (/api/products, /api/config) cuando GRIEGOS_API_BASE está definido
     o cuando la página corre en el mismo origen que el Worker.
   - Siempre dispara "griegos:data-ready" y marca window.GRIEGOS_DATA_READY = true. */
(() => {
  'use strict';

  if (window.GRIEGOS_DATA_READY) return;

  const metaBase = document.querySelector('meta[name="griegos-api-base"]')?.content?.trim();
  const API_BASE = String(window.GRIEGOS_API_BASE || metaBase || '').replace(/\/$/, '');
  window.GRIEGOS_API_BASE = API_BASE;

  const isLocal = ['localhost', '127.0.0.1', ''].includes(location.hostname);
  // En producción estática (Pages) sin API_BASE configurada, usamos solo los archivos locales.
  // En local o cuando hay API_BASE, intentamos la API y caemos al local si falla.
  const shouldFetch = Boolean(API_BASE) || isLocal;

  const ready = detail => {
    if (window.GRIEGOS_DATA_READY) return;
    window.GRIEGOS_DATA_READY = true;
    window.GRIEGOS_DATA_SOURCE = detail.source;
    document.dispatchEvent(new CustomEvent('griegos:data-ready', { detail }));
  };

  const validProducts = value => Array.isArray(value) && value.every(item => item && typeof item === 'object' && typeof item.id === 'string');
  const validConfig = value => value && typeof value === 'object' && !Array.isArray(value) && value.brand && typeof value.brand === 'object';

  async function loadRemote() {
    const base = API_BASE || '';
    const opts = { credentials: 'omit', headers: { 'Accept': 'application/json' } };
    const [productsRes, configRes] = await Promise.all([
      fetch(`${base}/api/products`, opts),
      fetch(`${base}/api/config`, opts)
    ]);
    if (!productsRes.ok || !configRes.ok) throw new Error('API no disponible');
    const productsPayload = await productsRes.json();
    const configPayload = await configRes.json();
    const products = productsPayload?.products;
    const config = configPayload?.config;
    if (!validProducts(products) || !validConfig(config)) throw new Error('Respuesta API inválida');
    return { products, config };
  }

  async function boot() {
    const localProducts = Array.isArray(window.GRIEGOS_PRODUCTS) ? window.GRIEGOS_PRODUCTS : null;
    const localConfig = window.GRIEGOS_CONFIG && typeof window.GRIEGOS_CONFIG === 'object' ? window.GRIEGOS_CONFIG : null;

    if (!shouldFetch) {
      ready({ source: 'local', products: localProducts?.length || 0 });
      return;
    }

    try {
      const remote = await loadRemote();
      // No pisar con datos vacíos/inválidos; solo reemplazar cuando la API responde bien.
      window.GRIEGOS_PRODUCTS = remote.products;
      window.GRIEGOS_CONFIG = remote.config;
      ready({ source: 'api', products: remote.products.length });
    } catch {
      // Fallback: mantener los datos locales ya cargados por los scripts estáticos.
      ready({ source: 'local-fallback', products: localProducts?.length || 0, config: Boolean(localConfig) });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
