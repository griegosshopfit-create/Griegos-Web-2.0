const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { startServer } = require('./dev-server.cjs');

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
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/store/', { waitUntil: 'domcontentloaded' });
    await page.locator('.product-card').first().waitFor();
    const products = await page.evaluate(() => window.GRIEGOS_PRODUCTS.map(p => ({
      id: p.id, category: p.category, subcategory: p.subcategory, price: p.price
    })));
    assert.equal(products.length, 64);
    assert.equal(new Set(products.map(p => p.id)).size, 64);
    assert.ok(products.every(p => Number.isFinite(p.price) && p.price >= 0));
    assert.equal(await page.locator('.product-card__stock--pending').count(), 12);

    await page.locator('[data-category="ropa-deportiva"]').click();
    assert.equal(await page.locator('.product-card').count(), 0);
    assert.match(await page.locator('#catalog-empty-title').textContent(), /sin referencias publicadas/);
    await page.locator('[data-category="suplementos"]').click();
    await page.locator('[data-subcategory="creatinas"]').click();
    assert.equal(await page.locator('.product-card').count(),
      products.filter(p => p.subcategory === 'creatinas').length);
    await page.locator('#product-search').fill('Nutrex');
    assert.ok(await page.locator('.product-card').count() > 0);
    await page.locator('#product-search').fill('producto-inexistente-qa');
    assert.equal(await page.locator('.product-card').count(), 0);
    assert.match(await page.locator('#catalog-empty-title').textContent(), /No encontramos/);
    await page.locator('#reset-catalog-filters').click();
    await page.locator('#product-sort').selectOption('price-asc');
    const visiblePrices = await page.locator('.product-card__price').allTextContents();
    const values = visiblePrices.map(text => Number(text.replace(/[^\d.]/g, '')));
    assert.deepEqual(values, [...values].sort((a, b) => a - b));
    await page.locator('[data-category="all"]').click();
    while (await page.locator('#show-more-products').isVisible()) await page.locator('#show-more-products').click();
    const ids = await page.locator('.product-card').evaluateAll(nodes => nodes.map(n => n.dataset.productId));
    assert.deepEqual(new Set(ids), new Set(products.map(p => p.id)));

    await page.locator('[data-product-id="suplemento-001"] [data-add-to-cart]').click();
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#cart-trigger').click();
    assert.equal(await page.locator('[data-cart-item]').count(), 1);
    assert.equal((await page.locator('#cart-count').textContent()).trim(), '1');
    await page.locator('[data-cart-increase]').click();
    await page.locator('[data-cart-increase]').click();
    await page.locator('[data-cart-increase]').click();
    assert.equal((await page.locator('#cart-count').textContent()).trim(), '4');
    await page.locator('#checkout-trigger').click();
    await page.waitForURL(/checkout\.html/);
    await page.locator('#destination').selectOption({ label: 'Guanabo' });
    assert.equal((await page.locator('#sub').textContent()).trim(), '100.00 USD');
    assert.equal((await page.locator('#ship').textContent()).trim(), '1.75 USD');
    assert.equal((await page.locator('#total').textContent()).trim(), '101.75 USD');
    await page.locator('[name="mode"][value="pickup"]').check();
    await page.locator('#branch').selectOption('oeste');
    assert.equal((await page.locator('#ship').textContent()).trim(), '0.00 USD');
    assert.equal((await page.locator('#total').textContent()).trim(), '100.00 USD');
    await page.locator('[name="mode"][value="delivery"]').check();
    await page.locator('#destination').selectOption('other');
    assert.match(await page.locator('#ship').textContent(), /coordinar/);

    await page.goto(base + '/store/', { waitUntil: 'domcontentloaded' });
    await page.locator('#cart-trigger').click();
    await page.locator('[data-cart-increase]').click();
    await page.locator('#checkout-trigger').click();
    await page.waitForURL(/checkout\.html/);
    await page.locator('#destination').selectOption({ label: 'Guanabo' });
    assert.equal((await page.locator('#sub').textContent()).trim(), '125.00 USD');
    assert.equal((await page.locator('#ship').textContent()).trim(), '0.00 USD');
    await page.goto(base + '/store/', { waitUntil: 'domcontentloaded' });
    await page.locator('#cart-trigger').click();
    await page.locator('[data-cart-decrease]').click();
    assert.equal((await page.locator('#cart-count').textContent()).trim(), '4');
    await page.locator('[data-cart-remove]').click();
    assert.equal(await page.locator('[data-cart-item]').count(), 0);
    assert.deepEqual(errors, []);
    console.log('Store: IDs, filtros, vacío, precios, persistencia, cantidades, umbral, mensajería y recogida verificados.');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
