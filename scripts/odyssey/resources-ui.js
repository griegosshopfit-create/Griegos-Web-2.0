(function () {
  'use strict';

  const H = window.ODY.escape;
  function visual(resource, index, className = '', area = 'academy') {
    return window.ODY.coverImage(resource.id, className, area);
  }

  const library = document.querySelector('#ody-resource-library');
  if (library) {
    const area = library.dataset.area;
    const rows = area === 'nutrition' ? window.ODY_NUTRITION : window.ODY_RESOURCES;
    const categorySelect = document.querySelector('#ody-resource-category');
    if (categorySelect) {
      const categories = [...new Set(rows.map(resource => resource.category))].sort((a, b) => a.localeCompare(b, 'es'));
      categorySelect.replaceChildren(new Option('Todas las categorías', 'all'), ...categories.map(category => new Option(category, category)));
    }
    function renderLibrary() {
      const visible = categorySelect && categorySelect.value !== 'all'
        ? rows.filter(resource => resource.category === categorySelect.value)
        : rows;
      library.innerHTML = visible.map((resource) => `<article class="ody-program-card">
      ${visual(resource, rows.findIndex(item => item.id === resource.id), '', area)}
      <div class="ody-program-card-body">
        <span class="ody-kicker">${H(resource.category)}</span>
        <h2>${H(resource.title)}</h2>
        <p>${H(resource.objective)}</p>
        <a class="ody-btn primary" href="${window.ODY.url('pages/odyssey/recurso.html')}?area=${area}&id=${encodeURIComponent(resource.id)}">Leer recurso</a>
      </div>
    </article>`).join('');
      const status = document.querySelector('#ody-resource-status');
      if (status) status.textContent = `${visible.length} de ${rows.length} recursos gratuitos`;
    }
    categorySelect?.addEventListener('change', renderLibrary);
    renderLibrary();
  }

  const detail = document.querySelector('#ody-resource-detail');
  if (!detail) return;
  const params = new URLSearchParams(location.search);
  const area = params.get('area');
  const rows = area === 'nutrition' ? window.ODY_NUTRITION : area === 'academy' ? window.ODY_RESOURCES : [];
  const resource = rows.find(item => item.id === params.get('id'));
  if (!resource) {
    detail.innerHTML = `<h1>Recurso no encontrado</h1><p>Revisa el enlace o vuelve a las bibliotecas.</p><a class="ody-btn primary" href="${window.ODY.url('pages/odyssey/nutricion.html')}">Nutrición</a> <a class="ody-btn secondary" href="${window.ODY.url('pages/odyssey/academy.html')}">Academy</a>`;
    return;
  }
  document.title = `${resource.title} | GRIEGOS ODYSSEY`;
  const detailIndex = rows.findIndex(item => item.id === resource.id);
  detail.innerHTML = `<header class="ody-article-head">
    <span class="ody-kicker">${H(resource.category)} · GRATUITO</span>
    <h1>${H(resource.title)}</h1>
    <p class="ody-lead">${H(resource.objective)}</p>
    <p>${H(resource.intro)}</p>
    ${visual(resource, detailIndex, 'ody-article-visual', area)}
    <p>Revisión editorial: ${H(resource.reviewed)}. No implica revisión clínica individual.</p>
    <div class="ody-article-actions">${window.ODY.pdfAction(area === 'nutrition' ? 'alimentacion' : 'entrenadores', resource.id)} <button class="ody-btn secondary" type="button" data-print>Imprimir</button> <a class="ody-btn secondary" href="${window.ODY.url(area === 'nutrition' ? 'academy/nutrition/index.html' : 'academy/recursos/index.html')}">Volver a la biblioteca</a></div>
  </header>
  ${resource.sections.map(section => `<section class="ody-article-section"><h2>${H(section.heading)}</h2>${(section.paragraphs || []).map(text => `<p>${H(text)}</p>`).join('')}${section.bullets ? `<ul>${section.bullets.map(text => `<li>${H(text)}</li>`).join('')}</ul>` : ''}</section>`).join('')}
  <section class="ody-article-section"><h2>Límites de este recurso</h2><p>${H(resource.limitations)}</p><h2>Fuentes</h2>${window.ODY.references(resource.references)}</section>
  ${resource.store ? `<aside class="ody-shop-note"><span class="ody-kicker">ENLACE COMERCIAL OPCIONAL</span><h2>Explorar productos relacionados</h2><p>La biblioteca es gratuita. Los suplementos son opcionales y no sustituyen la alimentación.</p><a class="ody-btn secondary" href="${window.ODY.url('store/index.html')}?category=${resource.store.category}&subcategory=${resource.store.subcategory}#tienda">Visitar la categoría en Store</a></aside>` : ''}`;
}());
