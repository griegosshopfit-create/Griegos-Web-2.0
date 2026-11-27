(() => {
  'use strict';
  const grid = document.querySelector('#home-featured-grid');
  if (!grid || !Array.isArray(window.GRIEGOS_PRODUCTS)) return;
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
})();
