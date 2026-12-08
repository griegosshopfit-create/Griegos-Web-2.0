const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { startServer } = require('./dev-server.cjs');

const context = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'config.js'), 'utf8'), context);
const config = JSON.parse(JSON.stringify(context.window.GRIEGOS_CONFIG));

(async () => {
  const server = startServer(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    let saved;
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.route('**/api/admin/**', route => {
      const request = route.request();
      const pathname = new URL(request.url()).pathname;
      let response;
      if (pathname.endsWith('/session')) response = { email: 'admin@example.test' };
      else if (pathname.endsWith('/history')) response = { events: [] };
      else if (pathname.endsWith('/documents') && request.method() === 'GET')
        response = { documents: [{ key: 'config', version: 1 }] };
      else if (pathname.endsWith('/documents/config') && request.method() === 'GET')
        response = { key: 'config', version: 1, draft: config, published: config, publishedAt: null };
      else if (pathname.endsWith('/documents/config') && request.method() === 'PUT') {
        saved = request.postDataJSON();
        response = { key: 'config', version: 2, saved: true };
      } else if (pathname.endsWith('/documents/config/publish')) response = { key: 'config', version: 3, published: true };
      else response = { error: 'Ruta de prueba desconocida.' };
      return route.fulfill({ status: response.error ? 404 : 200, contentType: 'application/json', body: JSON.stringify(response) });
    });
    await page.goto(base + '/admin/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Comercio y contacto' }).click();
    await page.getByLabel('WhatsApp de pedidos').waitFor();
    if (process.env.GRIEGOS_CAPTURE) {
      const output = path.join(__dirname, '../tmp/qa-admin');
      fs.mkdirSync(output, { recursive: true });
      await page.screenshot({ path: path.join(output, 'config-mobile.png'), fullPage: true });
    }
    await page.getByLabel('WhatsApp de pedidos').fill('5350000000');
    await page.getByLabel('WhatsApp de pedidos').press('Tab');
    await page.getByLabel('Correo de reclamaciones').fill('reclamaciones@example.test');
    await page.getByLabel('Correo de reclamaciones').press('Tab');
    await page.getByLabel('Tarifa USD de Guanabo').fill('2');
    await page.getByLabel('Tarifa USD de Guanabo').press('Tab');
    await page.getByRole('button', { name: 'Guardar borrador' }).click();
    await page.getByRole('status').filter({ hasText: 'Borrador guardado' }).waitFor();
    assert.equal(saved.draft.contacts.orders, '5350000000');
    assert.equal(saved.draft.contacts.email, 'reclamaciones@example.test');
    assert.equal(saved.draft.delivery.shipping.tariffs.este[0].price, 2);
    assert.equal(saved.draft.delivery.shipping.tariffs.este[1].price, 2);
    await page.getByRole('button', { name: 'Publicar revisión' }).click();
    await page.getByRole('status').filter({ hasText: 'Revisión publicada' }).waitFor();
    await page.route('**/scripts/config.js', route => route.fulfill({
      status: 200, contentType: 'application/javascript',
      body: `window.GRIEGOS_CONFIG = Object.freeze(${JSON.stringify(saved.draft)});`
    }));
    await page.goto(base + '/contacto/', { waitUntil: 'domcontentloaded' });
    assert.equal(await page.locator('[data-contact-link="orders"]').getAttribute('href'), 'https://wa.me/5350000000');
    assert.match(await page.locator('[data-contact-label="orders"]').textContent(), /\+53 5000 0000/);
    assert.equal(await page.locator('[data-contact-email]').getAttribute('href'), 'mailto:reclamaciones@example.test');
    assert.equal(await page.locator('[data-social-link="facebook"]').getAttribute('href'), config.social.facebook);
    assert.deepEqual(errors, []);
    console.log('Panel: configuración, municipios separados, borrador, publicación y contacto público verificados en móvil con API simulada.');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
