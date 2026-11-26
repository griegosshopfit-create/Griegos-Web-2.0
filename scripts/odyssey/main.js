(function () {
  'use strict';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const references = sources => `<ul class="ody-sources">${sources.map(s=>`<li><a href="${escape(s.url)}" target="_blank" rel="noopener noreferrer">${escape(s.title)}</a></li>`).join('')}</ul>`;
  const rootURL=new URL("../../",document.currentScript.src);
  const url=path=>new URL(path,rootURL).href;
  // Archivos comprobados mediante extracción de texto y render antes de habilitar la descarga.
  const publishedPDFs = new Set([
    ...'fuerza-casa fuerza-cinco fuerza-cuatro fuerza-express fuerza-inicial hibrido-avanzado hibrido-casa hibrido-cinco hibrido-cuatro hibrido-inicio hipertrofia-casa hipertrofia-cinco-dias hipertrofia-inicio hipertrofia-minimalista hipertrofia-torso-pierna perdida-caminata perdida-fuerza perdida-inicio perdida-intermedio perdida-sostenible recomposicion-casa recomposicion-cuatro recomposicion-express recomposicion-inicio recomposicion-progresiva'.split(' ').map(id => `programas/${id}`),
    ...'adherencia-comunicacion evaluacion-entrenador negocio-entrenador programacion-entrenador tecnica-feedback'.split(' ').map(id => `entrenadores/${id}`),
    ...'alimentacion-fuerza alimentacion-hibrida alimentacion-hipertrofia alimentacion-perdida alimentacion-recomposicion'.split(' ').map(id => `alimentacion/${id}`)
  ]);
  const pdf=(area,id)=>url(`assets/academy/pdfs/${area}/${encodeURIComponent(id)}.pdf`);
  const pdfAction=(area,id)=>publishedPDFs.has(`${area}/${id}`)
    ? `<a class="ody-btn primary" href="${pdf(area,id)}" download>Descargar PDF</a>`
    : '<span class="ody-kicker">Documento pendiente de publicación</span>';
  const editorialAssets = new Set([
    'calculadoras-metodo', 'entrenamiento-gimnasio', 'entrenamiento-casa',
    'nutricion-fundamentos', 'nutricion-organizacion', 'progresion-control',
    'suplementacion-criterio'
  ]);
  const editorialImage = (id, className = 'ody-card-media', priority = false) => {
    if (!editorialAssets.has(id)) return '';
    const src = url(`assets/editorial/${id}.jpg`);
    const mobile = url(`assets/editorial/${id}-768.jpg`);
    const sizes = className === 'ody-card-media'
      ? '(max-width: 530px) calc(100vw - 42px), (max-width: 1100px) 45vw, 400px'
      : '(max-width: 760px) calc(100vw - 42px), 960px';
    // These covers accompany a visible title, so their alt is deliberately empty.
    return `<picture class="editorial-media ${escape(className)}"><img src="${escape(src)}" srcset="${escape(mobile)} 768w, ${escape(src)} 1536w" sizes="${sizes}" width="1536" height="1024" alt="" loading="${priority ? 'eager' : 'lazy'}"${priority ? ' fetchpriority="high"' : ''} decoding="async"></picture>`;
  };
  const coverImage = (id, className = '') => {
    const base = `assets/academy/covers/${encodeURIComponent(id)}`;
    return `<img class="ody-plan-cover ${escape(className)}" src="${url(`${base}.jpg`)}" srcset="${url(`${base}-mobile.jpg`)} 600w, ${url(`${base}.jpg`)} 1200w" sizes="(max-width: 760px) calc(100vw - 42px), 800px" alt="" width="1200" height="900" loading="lazy" decoding="async">`;
  };
  window.ODY = {escape,references,url,pdf,pdfAction,editorialImage,coverImage};
  const year=document.querySelector('#ody-year'); if(year)year.textContent=String(new Date().getFullYear());
  document.addEventListener('click',event=>{if(event.target.closest('[data-print]'))window.print();});
})();
