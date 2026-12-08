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
  const status = message => { const el = get('admin-status'); if (el) el.textContent = message; };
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
      throw new Error(data && data.error ? data.error : 'Conflicto de versión. Otro cambio se guardó antes. Recarga el documento.');
    if (response.status === 503)
      throw new Error(data && data.error ? data.error : 'Servicio no disponible. Verifica D1/variables en Cloudflare.');
    throw new Error(data && data.error ? data.error : `Error HTTP ${response.status}`);
  }

  function markDirty() {
    state.dirty = true;
    const el = get('document-meta');
    if (el && state.row) el.textContent = `Versión ${state.row.version} · cambios sin guardar`;
  }

  function safeArray(value) {
    return Array.isArray(value) ? value : [];
  }

  function renderProducts() {
    const isProduct = state.key === 'products';
    const tools = get('product-tools');
    const wrap = get('product-table-wrap');
    if (tools) tools.hidden = !isProduct;
    if (wrap) wrap.hidden = !isProduct;
    if (!isProduct) return;

    const query = (get('product-search')?.value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const draft = safeArray(state.row?.draft);
    const products = draft.filter(product =>
      [product.id, product.name, product.brand].some(value =>
        String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(query)));

    const countEl = get('product-count');
    if (countEl) countEl.textContent = `${products.length} de ${draft.length} referencias`;

    const body = get('product-table');
    if (!body) return;
    body.replaceChildren(...products.map(product => {
      const tr = document.createElement('tr');
      const name = document.createElement('td');
      const strong = document.createElement('strong');
      strong.textContent = product.name || 'Sin nombre';
      const small = document.createElement('small');
      small.textContent = product.id || '';
      name.append(strong, small);

      const priceCell = document.createElement('td');
      const price = document.createElement('input');
      price.type = 'number'; price.min = '0.01'; price.max = '100000'; price.step = '0.01';
      price.value = String(product.price ?? 0);
      price.setAttribute('aria-label', 'Precio USD de ' + (product.name || ''));
      price.addEventListener('change', () => {
        if (!price.checkValidity()) { price.reportValidity(); return; }
        product.price = Number(price.value);
        syncJSON(); markDirty();
      });
      priceCell.append(price);

      const featuredCell = document.createElement('td');
      const featured = document.createElement('input');
      featured.type = 'checkbox'; featured.checked = !!product.featured;
      featured.setAttribute('aria-label', 'Destacar ' + (product.name || ''));
      featured.addEventListener('change', () => { product.featured = featured.checked; syncJSON(); markDirty(); });
      featuredCell.append(featured);

      const availability = document.createElement('td');
      availability.textContent = 'Consultar disponibilidad';
      tr.append(name, priceCell, featuredCell, availability);
      return tr;
    }));
  }

  function syncJSON() {
    const draft = safeArray(state.row?.draft);
    const editor = get('json-editor');
    if (editor) editor.value = JSON.stringify(draft, null, 2);
  }

  function renderConfig() {
    const isConfig = state.key === 'config';
    const tools = get('config-tools');
    if (tools) tools.hidden = !isConfig;
    if (!isConfig) return;

    const config = state.row?.draft || {};
    const contacts = get('config-contacts');
    if (contacts) contacts.replaceChildren();

    const addField = (title, value, type, update) => {
      const label = document.createElement('label');
      label.textContent = title;
      const input = document.createElement('input');
      input.type = type;
      input.value = value ?? '';
      input.required = true;
      if (type === 'tel') input.pattern = '[0-9]{10,15}';
      input.addEventListener('change', () => {
        if (!input.checkValidity()) { input.reportValidity(); return; }
        update(input.value.trim());
        syncJSON(); markDirty();
      });
      label.append(input);
      if (contacts) contacts.append(label);
    };

    const contactsObj = config.contacts || {};
    for (const [key, title] of Object.entries({
      orders: 'WhatsApp de pedidos', support: 'WhatsApp de atención',
      advisor: 'WhatsApp de asesoría', claims: 'WhatsApp de reclamaciones'
    })) addField(title, contactsObj[key], 'tel', value => { contactsObj[key] = value; });

    addField('Correo de reclamaciones', contactsObj.email, 'email', value => { contactsObj.email = value; });

    const socialObj = config.social || {};
    for (const [key, title] of Object.entries({ facebook: 'Facebook', instagram: 'Instagram' }))
      addField(title, socialObj[key], 'url', value => { socialObj[key] = value; });

    const shipping = get('config-shipping');
    if (shipping) shipping.replaceChildren();

    const deliveryObj = config.delivery || {};
    const shippingObj = deliveryObj.shipping || {};
    const tariffsObj = shippingObj.tariffs || {};

    for (const [side, title] of Object.entries({ este: 'Sede Este', oeste: 'Sede Oeste' })) {
      const heading = document.createElement('h4');
      heading.textContent = `Mensajería · ${title}`;
      if (shipping) shipping.append(heading);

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
      const tariffsSide = Array.isArray(tariffsObj[side]) ? tariffsObj[side] : [];
      for (const tariff of tariffsSide) {
        const row = document.createElement('tr');
        const zoneCell = document.createElement('td');
        const zone = document.createElement('input');
        zone.type = 'text'; zone.value = tariff.zone ?? ''; zone.required = true;
        zone.setAttribute('aria-label', `Zona de ${title}`);
        zone.addEventListener('change', () => {
          if (!zone.checkValidity()) { zone.reportValidity(); return; }
          tariff.zone = zone.value.trim(); syncJSON(); markDirty();
        });
        zoneCell.append(zone); row.append(zoneCell);

        const priceCell = document.createElement('td');
        if (tariff.maxPrice === undefined) {
          priceCell.textContent = '—';
          row.append(priceCell);
        } else {
          const input = document.createElement('input');
          input.type = 'number'; input.min = '1'; input.max = '5'; input.step = '0.01';
          input.required = true; input.value = String(tariff.price ?? 0);
          input.setAttribute('aria-label', `Tarifa USD de ${tariff.zone ?? ''}`);
          input.addEventListener('change', () => {
            if (!input.checkValidity()) { input.reportValidity(); return; }
            tariff.price = Number(input.value); syncJSON(); markDirty();
          });
          priceCell.append(input); row.append(priceCell);
        }
        body.append(row);
      }
      table.append(head, body); tableWrap.append(table);
      if (shipping) shipping.append(tableWrap);
    }
  }

  async function loadHistory() {
    try {
      const data = await api('history');
      const events = Array.isArray(data?.events) ? data.events : [];
      const list = get('history-list');
      if (!list) return;
      list.replaceChildren(...events.slice(0, 15).map(event => {
        const li = document.createElement('li');
        li.textContent = `${event.created_at ?? ''} · ${event.action ?? ''} · ${event.document_key ?? ''} · ${event.actor ?? ''}`;
        return li;
      }));
    } catch { get('history-list')?.replaceChildren(); get('history-list')?.textContent = 'No se pudo leer la actividad.'; }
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
        draft: data.draft,
        published: data.published,
        updatedAt: data.updatedAt,
        publishedAt: data.publishedAt,
        updatedBy: data.updatedBy
      };

      const editor = get('admin-editor');
      if (editor) editor.hidden = false;
      const typeEl = get('document-type');
      if (typeEl) typeEl.textContent = 'DOCUMENTO PUBLICABLE';
      const titleEl = get('document-title');
      if (titleEl) titleEl.textContent = labels[key];
      const metaEl = get('document-meta');
      if (metaEl) metaEl.textContent = `Versión ${state.row.version} · publicado ${state.row.publishedAt || 'sin fecha'}`;
      const searchEl = get('product-search');
      if (searchEl) searchEl.value = '';

      syncJSON(); renderProducts(); renderConfig();

      document.querySelectorAll('#document-nav button').forEach(button => {
        button.setAttribute('aria-current', button.dataset.key === key ? 'page' : 'false');
      });
      status('');
    } catch (reason) { status(reason.message); get('admin-editor')?.hidden = true; }
  }

  async function refreshList() {
    try {
      const data = await api('documents');
      const documents = Array.isArray(data?.documents) ? data.documents : [];
      const empty = documents.length === 0;

      const bootstrapBtn = get('admin-bootstrap');
      if (bootstrapBtn) bootstrapBtn.hidden = !empty;

      const editor = get('admin-editor');
      if (editor) editor.hidden = empty;

      const nav = get('document-nav');
      if (nav) {
        nav.replaceChildren(...Object.entries(labels).map(([key, label]) => {
          const button = document.createElement('button');
          button.type = 'button'; button.dataset.key = key; button.textContent = label;
          button.disabled = empty;
          button.addEventListener('click', () => selectDocument(key));
          return button;
        }));
      }

      if (!empty) await selectDocument(state.key);
      await loadHistory();
    } catch (reason) { status(reason.message); }
  }

  get('bootstrap-button')?.addEventListener('click', async () => {
    if (!confirm('¿Importar los cinco documentos públicos actuales? Esta operación solo se permite en una base vacía.')) return;
    try {
      status('Importando datos públicos…');
      await api('bootstrap', { method: 'POST', body: { documents: clone(source) } });
      status('Datos importados. Ya puedes preparar borradores.');
      await refreshList();
    } catch (reason) { status(reason.message); }
  });

  get('product-search')?.addEventListener('input', renderProducts);
  get('json-editor')?.addEventListener('input', markDirty);
  get('reload-button')?.addEventListener('click', () => selectDocument(state.key));

  get('save-button')?.addEventListener('click', async () => {
    try {
      const draft = JSON.parse(get('json-editor').value);
      const result = await api('documents/' + state.key, {
        method: 'PUT', body: { expectedVersion: state.row.version, draft }
      });
      state.row.version = result.version;
      state.row.draft = draft;
      state.dirty = false;
      const metaEl = get('document-meta');
      if (metaEl) metaEl.textContent = `Versión ${result.version} · borrador guardado`;
      renderProducts(); renderConfig();
      status('Borrador guardado. La web pública no ha cambiado.');
      await loadHistory();
    } catch (reason) { status('No se guardó: ' + reason.message); }
  });

  get('publish-button')?.addEventListener('click', async () => {
    if (state.dirty) { status('Guarda el borrador antes de publicar.'); return; }
    if (!confirm('¿Publicar esta revisión en la web? El cambio será visible para visitantes.')) return;
    try {
      const result = await api('documents/' + state.key + '/publish', {
        method: 'POST', body: { expectedVersion: state.row.version }
      });
      status('Revisión publicada en D1. La web pública leerá esta revisión; si no se ve, fuerza recarga o verifica el despliegue/caché.');
      state.row.version = result.version;
      const metaEl = get('document-meta');
      if (metaEl) metaEl.textContent = `Versión ${result.version} · publicada`;
      await loadHistory();
    } catch (reason) { status('No se publicó: ' + reason.message); }
  });

  (async () => {
    try {
      const identity = await api('session');
      const idEl = get('admin-identity');
      if (idEl) idEl.textContent = identity.email;
      await refreshList();
    } catch (reason) {
      const idEl = get('admin-identity');
      if (idEl) idEl.textContent = 'Acceso no disponible';
      const unavail = get('admin-unavailable');
      if (unavail) unavail.hidden = false;
      status(reason.message);
    }
  })();

})();