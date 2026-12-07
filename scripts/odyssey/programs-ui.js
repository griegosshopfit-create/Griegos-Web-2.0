(function () {
  'use strict';

  const H = window.ODY.escape;
  const programs = window.ODY_PROGRAMS;
  const filters = document.querySelector('#ody-program-filters');
  const grid = document.querySelector('#ody-programs');
  const status = document.querySelector('#ody-program-status');
  const sort = document.querySelector('#ody-program-sort');
  const activeCount = document.querySelector('#ody-active-filter-count');
  const panel = document.querySelector('#ody-filter-panel');

  const filterGroups = [
    { key: 'goal', label: 'Objetivo' },
    { key: 'level', label: 'Nivel' },
    { key: 'days', label: 'Días por semana' },
    { key: 'place', label: 'Lugar' }
  ];

  const href = program => `${window.ODY.url('pages/odyssey/programa.html')}?id=${encodeURIComponent(program.id)}`;
  const valuesFor = key => [...new Set(programs.flatMap(program => program[key]).map(String))];
  const countFor = (key, value) => programs.filter(program => (
    Array.isArray(program[key])
      ? program[key].map(String).includes(value)
      : String(program[key]) === value
  )).length;

  function visual(program, index, className = '') {
    return window.ODY.coverImage(program.id, className);
  }

  function buildFilters() {
    filters.innerHTML = filterGroups.map(group => `
      <details class="ody-filter-dropdown"><summary>${H(group.label)} <span data-filter-count="${group.key}"></span></summary><fieldset class="ody-filter-group">
        <legend class="visually-hidden">${H(group.label)}</legend>
        ${valuesFor(group.key).map(value => `
          <label class="ody-filter-option">
            <input type="checkbox" name="${group.key}" value="${H(value)}">
            <span>${H(value)}</span>
            <small>${countFor(group.key, value)}</small>
          </label>`).join('')}
      </fieldset></details>`).join('') + `
      <button class="ody-clear-filters" type="reset" disabled>Limpiar selección</button>`;
  }

  function selectedValues(key) {
    return [...filters.querySelectorAll(`input[name="${key}"]:checked`)].map(input => input.value);
  }

  function matches(program) {
    return filterGroups.every(({ key }) => {
      const selected = selectedValues(key);
      if (!selected.length) return true;
      const value = Array.isArray(program[key]) ? program[key].map(String) : [String(program[key])];
      return selected.some(item => value.includes(item));
    });
  }

  function sorted(rows) {
    const result = [...rows];
    if (!sort) return result;
    if (sort.value === 'days-asc') result.sort((a, b) => a.days - b.days || a.duration - b.duration);
    if (sort.value === 'duration-asc') result.sort((a, b) => a.duration - b.duration || a.days - b.days);
    if (sort.value === 'level') {
      const rank = { Principiante: 0, Intermedio: 1, Avanzado: 2 };
      result.sort((a, b) => rank[a.level] - rank[b.level] || a.days - b.days);
    }
    return result;
  }

  function syncFilterState() {
    const count = filters.querySelectorAll('input:checked').length;
    filterGroups.forEach(({key}) => { const n = selectedValues(key).length; filters.querySelector(`[data-filter-count="${key}"]`).textContent = n ? `(${n})` : ''; });
    filters.querySelector('[type="reset"]').disabled = count === 0;
    if (activeCount) activeCount.textContent = count ? `${count} activos` : 'Sin seleccionar';
  }

  function render() {
    const rows = sorted(programs.filter(matches));
    grid.innerHTML = rows.length ? rows.map(program => {
      const originalIndex = programs.findIndex(item => item.id === program.id);
      return `<article class="ody-program-card">
        ${visual(program, originalIndex)}
        <div class="ody-program-card-body">
          <span class="ody-kicker">${H(program.level)} · ${H(program.place)}</span>
          <h2>${H(program.name)}</h2>
          <ul class="ody-card-facts" aria-label="Datos del programa">
            <li>${H(program.days)} días/semana</li>
            <li>${H(program.duration)} semanas</li>
            <li>${H(program.specialty)}</li>
          </ul>
          <p>${H(program.summary)}</p>
          <a class="ody-btn primary" href="${href(program)}">Ver programa</a>
        </div>
      </article>`;
    }).join('') : `<div class="ody-no-results"><strong>No encontramos una coincidencia.</strong><p>Quita un filtro para ampliar los resultados.</p><button class="ody-btn secondary" type="button" data-clear-all>Ver todos los programas</button></div>`;
    status.textContent = `${rows.length} ${rows.length === 1 ? 'programa disponible' : 'programas disponibles'}`;
    syncFilterState();
  }

  if (filters && grid) {
    buildFilters();
    filters.addEventListener('toggle', event => { if (event.target.open) filters.querySelectorAll('details').forEach(item => { if(item !== event.target) item.open = false; }); }, true);
    document.addEventListener('click', event => { if (!filters.contains(event.target)) filters.querySelectorAll('details').forEach(item => item.open = false); });
    filters.addEventListener('keydown', event => { if(event.key === 'Escape') { const opened = filters.querySelector('details[open]'); if(opened) { opened.open = false; opened.querySelector('summary').focus(); } } });
    filters.addEventListener('change', render);
    filters.addEventListener('reset', () => setTimeout(render, 0));
    if (sort) sort.addEventListener('change', render);
    grid.addEventListener('click', event => {
      if (!event.target.closest('[data-clear-all]')) return;
      filters.reset();
      render();
    });
    render();
  }

  const detail = document.querySelector('#ody-program-detail');
  if (!detail) return;
  const id = new URLSearchParams(location.search).get('id');
  const program = programs.find(item => item.id === id);
  if (!program) {
    detail.innerHTML = `<h1>Programa no encontrado</h1><p>El identificador no corresponde a un programa publicado.</p><a class="ody-btn primary" href="${window.ODY.url('pages/odyssey/entrenamientos.html')}">Volver a programas</a>`;
    return;
  }
  document.title = `${program.name} | GRIEGOS ODYSSEY`;
  const detailIndex = programs.findIndex(item => item.id === program.id);
  detail.innerHTML = `<header class="ody-article-head">
    <span class="ody-kicker">PROGRAMA ORIGINAL GRATUITO</span>
    <h1>${H(program.name)}</h1>
    <p class="ody-lead">${H(program.goal)}</p>
    <p>${H(program.summary)}</p>
    ${visual(program, detailIndex, 'ody-article-visual')}
    <div class="ody-tags">${[program.level, `${program.days} días por semana`, `${program.duration} semanas`, program.place, program.specialty, ...program.equipment].map(tag => `<span>${H(tag)}</span>`).join('')}</div>
    <p>Revisión editorial: ${H(program.reviewed)} · Propuesta general, sin revisión clínica individual.</p>
    <div class="ody-article-actions">${window.ODY.pdfAction('programas', program.id)} <button class="ody-btn secondary" type="button" data-print>Imprimir</button> <a class="ody-btn secondary" href="${window.ODY.url('pages/odyssey/entrenamientos.html')}">Todos los programas</a></div>
  </header>
  <section class="ody-article-section"><h2>Antes de empezar</h2><p>${H(program.precautions)}</p><h3>Calentamiento</h3><p>${H(program.warmup)}</p></section>
  ${program.sessions.map((session, index) => `<section class="ody-session"><div class="ody-session-head"><h2>${H(session.name)}</h2><p>Las series de aproximación no cuentan como trabajo. En ejercicios por lado, realiza ambos lados.</p></div><div class="ody-table-scroll" tabindex="0" role="region" aria-label="Sesión ${index + 1}: tabla desplazable"><table><caption class="visually-hidden">${H(session.name)}: ejercicios y dosis orientativa</caption><thead><tr>${['Ejercicio / alternativa', 'Series', 'Repeticiones / tiempo', 'Descanso', 'Intensidad'].map(heading => `<th scope="col">${heading}</th>`).join('')}</tr></thead><tbody>${session.rows.map(row => { const exercise = window.ODY_EXERCISES[row.exercise]; return `<tr><th scope="row">${H(exercise?.name || row.exercise)}<br><small>Alternativa: ${H(exercise?.alternative || 'Consulta la guía del ejercicio.')}</small></th><td>${H(row.sets)}</td><td>${H(row.reps)}</td><td>${H(row.rest)}</td><td>${H(row.intensity)}</td></tr>`; }).join('')}</tbody></table></div><div class="ody-session-cues">${session.rows.map(row => { const exercise = window.ODY_EXERCISES[row.exercise]; return `<p><strong>${H(exercise?.name || row.exercise)}:</strong> ${H(exercise?.technique || 'Consulta la guía del ejercicio.')}</p>`; }).join('')}</div></section>`).join('')}
  <section class="ody-article-section"><h2>Cómo progresar y recuperar</h2><div class="ody-phase-grid">${program.progression.map(phase => `<article class="ody-phase"><h3>${H(phase.title)}</h3><p>${H(phase.text)}</p></article>`).join('')}</div><p>${H(program.recovery)}</p></section>
  <aside class="ody-shop-note"><span class="ody-kicker">COMPLEMENTOS OPCIONALES</span><h2>Productos relacionados con el objetivo</h2><p>Estos productos son opcionales. Ninguno sustituye alimentación, entrenamiento o descanso.</p><ul>${program.supplements.map(item => `<li><strong>${H(item.name)}.</strong> ${H(item.use)} <a href="${window.ODY.url('store/index.html')}?q=${encodeURIComponent(item.query)}#tienda">Ver en Store</a></li>`).join('')}</ul></aside>
  <section class="ody-article-section"><h2>Referencias y alcance</h2><p>Las fuentes fundamentan principios generales. Las sesiones son propuestas originales de GRIEGOS, no rutinas copiadas ni protocolos validados individualmente.</p>${window.ODY.references(program.references)}</section>`;
}());
