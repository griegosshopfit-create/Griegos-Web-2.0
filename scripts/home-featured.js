(() => {
  'use strict';

  function init() {
    const grid = document.querySelector('#home-featured-grid');
    if (!grid || !Array.isArray(window.GRIEGOS_PRODUCTS)) return;
    if (grid.dataset.ready === 'true') return;
    grid.dataset.ready = 'true';
    const featured = window.GRIEGOS_PRODUCTS.filter(product => product.featured && product.id && product.image).slice(0, 4);
    if (!featured.length) { grid.closest('.home-featured').hidden = true; return; }
    for (const product of featured) {
      const card = document.createElement('a');
      card.className = 'home-featured-card';
      card.href = `store/producto.html?id=${encodeURIComponent(product.id)}`;
      const image = document.createElement('img');
      image.src = new URL(product.image, new URL('store/', location.href)).href;
      image.alt = '';
      image.width = 400; image.height = 400; image.loading = 'lazy'; image.decoding = 'async';
      const brand = document.createElement('span'); brand.className = 'home-featured-brand'; brand.textContent = product.brand || product.categoryLabel || 'GRIEGOS';
      const name = document.createElement('strong'); name.textContent = product.name;
      card.append(image, brand, name);
      grid.append(card);
    }
  }

  function start() {
    if (!document.querySelector('script[src*="data-loader"]')) window.GRIEGOS_DATA_READY = window.GRIEGOS_DATA_READY || true;
    if (window.GRIEGOS_DATA_READY) return init();
    document.addEventListener('griegos:data-ready', init, { once: true });
    setTimeout(() => { if (!document.querySelector('#home-featured-grid')?.dataset.ready) init(); }, 4000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
