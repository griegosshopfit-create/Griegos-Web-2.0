(() => {
  'use strict';
  const products = window.GRIEGOS_PRODUCTS_MODULE;
  const cart = window.GRIEGOS_CART;
  const detail = document.querySelector('#product-detail');
  const related = document.querySelector('#related-products');
  const labelFor = product => ({
    disponible: 'Disponible', ultimas_unidades: 'Últimas unidades',
    agotado: 'Agotado', proximamente: 'Próximamente'
  }[product.availability] || 'Disponibilidad por confirmar');
  const element = (tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value != null) node.textContent = value;
    return node;
  };
  function render(id) {
    const all = products.getAll();
    const product = products.getById(id);
    detail.replaceChildren();
    related.replaceChildren();
    if (!product) {
      detail.append(element('h1', '', 'Producto no encontrado'), element('p', '', 'La referencia solicitada no está publicada.'));
      const back = element('a', 'detail-back', 'Ver catálogo');
      back.href = 'index.html#tienda'; detail.append(back);
      return;
    }
    document.title = `${product.name} | GRIEGOS Store`;
    const media = element('div', 'detail-media');
    const image = element('img', '', null);
    image.src = product.image;
    image.alt = product.name;
    image.width = 900; image.height = 900;
    image.decoding = 'async';
    image.addEventListener('error', () => image.replaceWith(element('span', '', 'Imagen no disponible')), {once: true});
    media.append(image);
    const info = element('div', 'detail-info');
    info.append(element('p', 'detail-brand', product.brand || product.categoryLabel || 'GRIEGOS'),
      element('h1', '', product.name),
      element('p', 'detail-description', product.description || ''),
      element('p', 'detail-price', products.formatPrice(product.price)),
      element('p', 'detail-availability', labelFor(product)));
    if (product.variantGroup) {
      const variants = all.filter(item => item.variantGroup === product.variantGroup);
      if (variants.length > 1) {
        const label = element('label', 'detail-variant-label', 'Presentación / color');
        label.htmlFor = 'detail-variant';
        const select = element('select', 'detail-variant'); select.id = 'detail-variant';
        variants.forEach(item => {
          const option = new Option(item.name, item.id);
          option.selected = item.id === product.id;
          select.add(option);
        });
        select.addEventListener('change', () => {
          const url = new URL(location.href);
          url.searchParams.set('id', select.value);
          history.replaceState(null, '', url);
          render(select.value);
        });
        info.append(label, select);
      }
    }
    const action = element('button', 'detail-action', 'Añadir a solicitud');
    action.type = 'button'; action.disabled = !products.isAvailable(product);
    const feedback = element('p', 'detail-feedback'); feedback.role = 'status';
    action.addEventListener('click', () => {
      if (cart.add(product.id)) feedback.textContent = `${product.name} añadido. La disponibilidad se confirmará por WhatsApp.`;
    });
    const cartLink = element('a', 'detail-back', 'Ver carrito');
    cartLink.href = 'index.html?cart=open#tienda';
    info.append(action, feedback, cartLink, element('p', 'detail-note', 'La solicitud por WhatsApp no confirma una compra. GRIEGOS verificará disponibilidad, pago y entrega.'));
    detail.append(media, info);
    const sameCategory = all.filter(item => item.id !== product.id && item.category === product.category && (!product.variantGroup || item.variantGroup !== product.variantGroup)).slice(0, 4);
    sameCategory.forEach(item => {
      const link = element('a', 'related-item');
      link.href = `producto.html?id=${encodeURIComponent(item.id)}`;
      const thumb = element('img'); thumb.src = item.image; thumb.alt = ''; thumb.loading = 'lazy'; thumb.width = 160; thumb.height = 160;
      link.append(thumb, element('span', '', item.name));
      related.append(link);
    });
  }
  function boot() {
    if (boot.done) return;
    boot.done = true;
    products.init();
    cart.init();
    render(new URLSearchParams(location.search).get('id'));
    window.addEventListener('popstate', () => render(new URLSearchParams(location.search).get('id')));
  }
  function start() {
    if (!document.querySelector('script[src*="data-loader"]')) window.GRIEGOS_DATA_READY = window.GRIEGOS_DATA_READY || true;
    if (window.GRIEGOS_DATA_READY) return boot();
    document.addEventListener('griegos:data-ready', boot, { once: true });
    setTimeout(() => boot(), 4000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
