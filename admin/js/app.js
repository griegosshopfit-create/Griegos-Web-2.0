(() => {
  'use strict';

  const API_BASE = 'https://griegos-web-2-0.griegoss.workers.dev';
  const tbody = document.getElementById('tbody');
  const countEl = document.getElementById('count');
  const saveBtn = document.getElementById('saveBtn');
  const statusEl = document.getElementById('status');
  const loadingEl = document.getElementById('loading');

  let products = [];

  function showStatus(msg, type) {
    statusEl.textContent = msg;
    statusEl.className = 'status ' + type;
    statusEl.style.display = 'block';
    setTimeout(() => { statusEl.style.display = 'none'; }, 5000);
  }

  function setLoading(loading) {
    loadingEl.style.display = loading ? 'block' : 'none';
    saveBtn.disabled = loading;
  }

  async function loadProducts() {
    const res = await fetch(API_BASE + '/api/products');
    if (!res.ok) throw new Error('No se pudieron cargar productos: ' + res.status);
    const data = await res.json();
    products = data.products || [];
    countEl.textContent = products.length;
    render();
  }

  function render() {
    tbody.innerHTML = '';
    products.forEach((p, i) => {
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td style="font-family:monospace;font-size:0.8rem;">' + p.id + '</td>' +
        '<td>' + p.name + '</td>' +
        '<td>' + (p.categoryLabel || p.category) + '</td>' +
        '<td><input type="number" data-idx="' + i + '" value="' + p.price + '" min="0.01" step="0.01"></td>';
      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('input[data-idx]').forEach(function(input) {
      input.addEventListener('change', function(e) {
        var idx = Number(e.target.dataset.idx);
        var val = Number(e.target.value);
        if (!isNaN(val) && val > 0) products[idx].price = val;
      });
    });
  }

  async function save() {
    setLoading(true);
    try {
      const res = await fetch(API_BASE + '/api/admin/products', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ products: products })
      });
      if (!res.ok) {
        var txt = await res.text().catch(function() { return ''; });
        throw new Error('Error ' + res.status + ': ' + txt);
      }
      var result = await res.json();
      showStatus(result.message || 'Guardado en GitHub. Pages se redeployará.', 'ok');
    } catch (e) {
      showStatus('Error: ' + e.message, 'err');
    } finally {
      setLoading(false);
    }
  }

  saveBtn.addEventListener('click', save);

  loadProducts().catch(function(err) {
    showStatus('Error al cargar: ' + err.message, 'err');
    setLoading(false);
  });
})();
