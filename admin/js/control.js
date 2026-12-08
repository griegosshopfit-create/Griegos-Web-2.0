(() => {
  'use strict';
  const labels = {
    products: 'Productos', config: 'Comercio y contacto',
    programs: 'Entrenamientos', nutrition: 'Nutrición', resources: 'Academy'
  };
  const source = {
    products: window.GRIEGOS_PRODUCTS, config: window.GRIEGOS_CONFIG,
    programs: window.ODY_PROGRAMS, nutrition: window.ODY_NUTRITION,
    resources: window.ODY_RESOURCES
  };
  const get = id => document.getElementById(id);
  const state = { key: 'products', row: null, dirty: false };
  const status = message => { get('admin-status').textContent = message; };
  const clone = value => JSON.parse(JSON.stringify(value));
  let adminToken = sessionStorage.getItem('griegos_admin_token') || null;
  const API_BASE = window.GRIEGOS_API_BASE || 'https://griegos-web-2-0.griegoss.workers.dev';

  function askForToken() {
    const t = prompt('Introduce el token de administrador de GRIEGOS:');
    if (!t || t.trim() === '') {
      throw new Error('Token requerido para acceder al panel.');
    }
    adminToken = t.trim();
    sessionStorage.setItem('griegos_admin_token', adminToken);
    return adminToken;
  }

  function adminHeaders(extra = {}) {
    if (!adminToken) askForToken();
    return {
      'Authorization': 'Bearer ' + adminToken,
      ...extra
    };
  }

  async function api(path, options = {}) {
    if (!adminToken) askForToken();
    let response;
    try {
      response = await fetch(API_BASE + '/api/admin/' + path, {
        credentials: 'omit',
        headers: adminHeaders(options.body ? { 'Content-Type': 'application/json' } : undefined),
        ...options,
        body: options.body ? JSON.stringify(options.body) : undefined
      });
    } catch {
      throw new Error('No se pudo conectar con el servidor. Revisa tu red o el despliegue del Worker.');
    }
    if (response.status === 401) {
      sessionStorage.removeItem('griegos_admin_token');
      adminToken = null;
      throw new Error('Token de administrador inválido o expirado. Intenta de nuevo.');
    }
    const data = await response.json().catch(() => ({}));
    if (response.ok) return data;
    if (response.status === 409)
      throw new Error(data.error || 'Conflicto de versión. Otro cambio se guardó antes. Recarga el documento.');
    if (response.status === 503)
      throw new Error(data.error || 'Servicio no disponible. Verifica D1/variables en Cloudflare.');
    throw new Error(data.error || `Error HTTP ${response.status}`);
  }

  function markDirty() {
    state.dirty = true;
    get('document-meta').textContent = `Versión ${state.row.version} · cambios sin guardar`;
  }

  function renderProducts() {
    const isProduct = state.key === 'products';
    get('product-tools').hidden = !isProduct;
    get('product-table-wrap').hidden = !isProduct;
    if (!isProduct) return;
    const query = get('product-search').value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const draft = Array.isArray(state.row?.draft) ? state.row.draft : [];
    const products = draft.filter(product =>
      [product.id, product.name, product.brand].some(value =>
        String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(query)));
    get('product-count').textContent = `${products.length} de ${draft.length} referencias`;
    const body = get('product-table');
    body.replaceChildren(...products.map(product => {
      const tr = document.createElement('tr');
      const name = document.createElement('td');
      const strong = document.createElement('strong');
      strong.textContent = product.name;
      const small = document.createElement('small');
      small.textContent = product.id;
      name.append(strong, small);
      const priceCell = document.createElement('td');
      const price = document.createElement('input');
      price.type = 'number'; price.min = '0.01'; price.max = '100000'; price.step = '0.01';
      price.value = String(product.price);
      price.setAttribute('aria-label', 'Precio USD de ' + product.name);
      price.addEventListener('change', () => {
        if (!price.checkValidity()) { price.reportValidity(); return; }
        product.price = Number(price.value);
        syncJSON(); markDirty();
      });
      priceCell.append(price);
      const featuredCell = document.createElement('td');
      const featured = document.createElement('input');
      featured.type = 'checkbox'; featured.checked = product.featured;
      featured.setAttribute('aria-label', 'Destacar ' + product.name);
      featured.addEventListener('change', () => { product.featured = featured.checked; syncJSON(); markDirty(); });
      featuredCell.append(featured);
      const availability = document.createElement('td');
      availability.textContent = 'Consultar disponibilidad';
      tr.append(name, priceCell, featuredCell, availability);
      return tr;
    }));
  }

  function syncJSON() {
    get('json-editor').value = JSON.stringify(state.row.draft, null, 2);
  }

  function renderConfig() {
    const isConfig = state.key === 'config';
    get('config-tools').hidden = !isConfig;
    if (!isConfig) return;
    const config = state.row.draft;
    const contacts = get('config-contacts');
    contacts.replaceChildren();
    const addField = (title, value, type, update) => {
      const label = document.createElement('label');
      label.textContent = title;
      const input = document.createElement('input');
      input.type = type;
      input.value = value;
      input.required = true;
      if (type === 'tel') input.pattern = '[0-9]{10,15}';
      input.addEventListener('change', () => {
        if (!input.checkValidity()) { input.reportValidity(); return; }
        update(input.value.trim());
        syncJSON(); markDirty();
      });
      label.append(input);
      contacts.append(label);
    };
    for (const [key, title] of Object.entries({
      orders: 'WhatsApp de pedidos', support: 'WhatsApp de atención',
      advisor: 'WhatsApp de asesoría', claims: 'WhatsApp de reclamaciones'
    })) addField(title, config.contacts[key], 'tel', value => { config.contacts[key] = value; });
    addField('Correo de reclamaciones', config.contacts.email, 'email', value => { config.contacts.email = value; });
    for (const [key, title] of Object.entries({ facebook: 'Facebook', instagram: 'Instagram' }))
      addField(title, config.social[key], 'url', value => { config.social[key] = value; });

    const shipping = get('config-shipping');
    shipping.replaceChildren();
    for (const [side, title] of Object.entries({ este: 'Sede Este', oeste: 'Sede Oeste' })) {
      const heading = document.createElement('h4');
      heading.textContent = `Mensajería · ${title}`;
      shipping.append(heading);
      const tableWrap = document.createElement('div');
      tableWrap.className = 'admin-table-wrap';
      const table = document.createElement('table');
      const head = document.createElement('thead');
      const headRow = document.createElement('tr');
      for (const label of ['Municipio o zona', 'Tarifa USD', 'Máximo USD']) {
        const cell = document.createElement('th'); cell.textContent = label; headRow.append(cell);
      }
      head.append(headRow);
      const body = document.createElement('tbody');
      for (const tariff of config.delivery.shipping.tariffs[side]) {
        const row = document.createElement('tr');
        const zoneCell = document.createElement('td');
        const zone = document.createElement('input');
        zone.type = 'text'; zone.value = tariff.zone; zone.required = true;
        zone.setAttribute('aria-label', `Zona de ${title}`);
        zone.addEventListener('change', () => {
          if (!zone.checkValidity()) { zone.reportValidity(); return; }
          tariff.zone = zone.value.trim(); syncJSON(); markDirty();
        });
        zoneCell.append(zone); row.append(zoneCell);
        for (const [field, label] of [[tariff.price === undefined ? 'minPrice' : 'price', 'Tarifa'], ['maxPrice', 'Tarifa máxima']]) {
          const cell = document.createElement('td');
          if (field === 'maxPrice' && tariff.maxPrice === undefined) { cell.textContent = '—'; row.append(cell); continue; }
          const input = document.createElement('input');
          input.type = 'number'; input.min = '1'; input.max = '5'; input.step = '0.01';
          input.required = true; input.value = String(tariff[field]);
          input.setAttribute('aria-label', `${label} USD de ${tariff.zone}`);
          input.addEventListener('change', () => {
            if (!input.checkValidity()) { input.reportValidity(); return; }
            tariff[field] = Number(input.value); syncJSON(); markDirty();
          });
          cell.append(input); row.append(cell);
        }
        body.append(row);
      }
      table.append(head, body); tableWrap.append(table); shipping.append(tableWrap);
    }
  }

  async function loadHistory() {
    try {
      const { events } = await api('history');
      get('history-list').replaceChildren(...events.slice(0, 15).map(event => {
        const li = document.createElement('li');
        li.textContent = `${event.created_at} · ${event.action} · ${event.document_key} · ${event.actor}`;
        return li;
      }));
    } catch { get('history-list').textContent = 'No se pudo leer la actividad.'; }
  }

  async function selectDocument(key) {
    if (state.dirty && !confirm('Hay cambios sin guardar. ¿Descartarlos?')) return;
    state.key = key; state.dirty = false;
    status('Cargando ' + labels[key] + '…');
    try {
      const data = await api('documents/' + key);
      console.log('Datos recibidos para', key, ':', data);
      state.row = {
        key: data.key,
        version: data.version,
        draft: Array.isArray(data.draft) ? data.draft : [],
        published: Array.isArray(data.published) ? data.published : [],
        updatedAt: data.updatedAt,
        publishedAt: data.publishedAt,
        updatedBy: data.updatedBy
      };
      get('admin-editor').hidden = false;
      get('document-type').textContent = 'DOCUMENTO PUBLICABLE';
      get('document-title').textContent = labels[key];
      get('document-meta').textContent = `Versión ${state.row.version} · publicado ${state.row.publishedAt || 'sin fecha'}`;
      get('product-search').value = '';
      syncJSON(); renderProducts(); renderConfig();
      document.querySelectorAll('#document-nav button').forEach(button => {
        button.setAttribute('aria-current', button.dataset.key === key ? 'page' : 'false');
      });
      status('');
    } catch (reason) { status(reason.message); get('admin-editor').hidden = true; }
  }

  async function refreshList() {
    const { documents } = await api('documents');
    const empty = documents.length === 0;
    get('admin-bootstrap').hidden = !empty;
    get('admin-editor').hidden = empty;
    const nav = get('document-nav');
    nav.replaceChildren(...Object.entries(labels).map(([key, label]) => {
      const button = document.createElement('button');
      button.type = 'button'; button.dataset.key = key; button.textContent = label;
      button.disabled = empty;
      button.addEventListener('click', () => selectDocument(key));
      return button;
    }));
    if (!empty) await selectDocument(state.key);
    await loadHistory();
  }

  get('bootstrap-button').addEventListener('click', async () => {
    if (!confirm('¿Importar los cinco documentos públicos actuales? Esta operación solo se permite en una base vacía.')) return;
    try {
      status('Importando datos públicos…');
      await api('bootstrap', { method: 'POST', body: { documents: clone(source) } });
      status('Datos importados. Ya puedes preparar borradores.');
      await refreshList();
    } catch (reason) { status(reason.message); }
  });
  get('product-search').addEventListener('input', renderProducts);
  get('json-editor').addEventListener('input', markDirty);
  get('reload-button').addEventListener('click', () => selectDocument(state.key));
  get('save-button').addEventListener('click', async () => {
    try {
      const draft = JSON.parse(get('json-editor').value);
      const result = await api('documents/' + state.key, {
        method: 'PUT', body: { expectedVersion: state.row.version, draft }
      });
      state.row.version = result.version;
      state.row.draft = draft;
      state.dirty = false;
      get('document-meta').textContent = `Versión ${result.version} · borrador guardado`;
      renderProducts(); renderConfig();
      status('Borrador guardado. La web pública no ha cambiado.');
      await loadHistory();
    } catch (reason) { status('No se guardó: ' + reason.message); }
  });
  get('publish-button').addEventListener('click', async () => {
    if (state.dirty) { status('Guarda el borrador antes de publicar.'); return; }
    if (!confirm('¿Publicar esta revisión en la web? El cambio será visible para visitantes.')) return;
    try {
      const result = await api('documents/' + state.key + '/publish', {
        method: 'POST', body: { expectedVersion: state.row.version }
      });
      status('Revisión publicada en D1. La web pública leerá esta revisión; si no se ve, fuerza recarga o verifica el despliegue/caché.');
      state.row.version = result.version;
      get('document-meta').textContent = `Versión ${result.version} · publicada`;
      await loadHistory();
    } catch (reason) { status('No se publicó: ' + reason.message); }
  });

  (async () => {
    try {
      const identity = await api('session');
      get('admin-identity').textContent = identity.email;
      await refreshList();
    } catch (reason) {
      get('admin-identity').textContent = 'Acceso no disponible';
      get('admin-unavailable').hidden = false;
      status(reason.message);
    }
  })();
})();
