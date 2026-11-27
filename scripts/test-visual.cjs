const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startServer } = require('./dev-server.cjs');

const widths = [320, 360, 375, 390, 430, 768, 1024, 1440, 1920];
const output = path.resolve(process.env.GRIEGOS_VISUAL_OUTPUT || path.join(__dirname, '../tmp/qa-final-2026-11-26'));

(async () => {
  const server = startServer(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    fs.mkdirSync(output, { recursive: true });
    browser = await chromium.launch({ headless: true });
    const findings = [];
    for (const width of widths) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'no-preference' });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => {
        if (response.url().startsWith(base) && response.status() >= 400)
          errors.push(`${response.status()} ${response.url()}`);
      });
      await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
      await page.locator('.home-scene-image img').evaluate(image => image.decode());
      if (width === 390) {
        assert.ok(await page.locator('.home-skip').evaluate(link => link.getBoundingClientRect().top < 0));
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => document.activeElement.className), 'home-skip');
        await page.waitForFunction(() => document.querySelector('.home-skip').getBoundingClientRect().top >= 0);
        await page.locator('.home-skip').evaluate(link => link.blur());
      }
      assert.equal(await page.locator('.home-gateway').count(), 6);
      assert.equal(await page.locator('.home-gateway-column').count(), 2);
      assert.equal(await page.locator('.home-gateway-column').first().locator('.home-gateway-store').count(), 3);
      assert.equal(await page.locator('.home-gateway-column').last().locator('.home-gateway-odyssey').count(), 3);
      assert.deepEqual(await page.locator('.home-gateway').evaluateAll(nodes => nodes.map(node => node.getAttribute('href'))), [
        'store/index.html?category=suplementos#tienda',
        'store/index.html?category=accesorios#tienda',
        'store/index.html?category=ropa-deportiva#tienda',
        'pages/odyssey/entrenamientos.html',
        'pages/odyssey/nutricion.html',
        'pages/odyssey/academy.html'
      ]);
      assert.equal(await page.locator('.home-gateway-group-title:visible').count(), 2);
      await page.locator('.home-gateways').scrollIntoViewIfNeeded();
      await page.locator('.home-gateway-image').evaluateAll(async images => {
        await Promise.all(images.map(async image => {
          image.loading = 'eager';
          await image.decode();
        }));
      });
      const imageSources = await page.locator('.home-gateway-image').evaluateAll(images => images.map(image => image.currentSrc));
      assert.ok(imageSources.every(source => source.endsWith('.webp')));
      assert.ok(imageSources.slice(0, 3).every(source => source.includes(width < 768 ? '-mobile.webp' : '-desktop.webp')));
      for (const gateway of await page.locator('.home-gateway').all()) await gateway.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelectorAll('.home-gateway.is-visible').length === 6);
      if ([320, 390, 768, 1440, 1920].includes(width)) {
        await page.locator('.home-skip').evaluate(link => link.blur());
        await page.waitForFunction(() => document.querySelector('.home-skip').getBoundingClientRect().bottom <= 0);
        await page.locator('.home-gateway-grid').screenshot({
          path: path.join(output, `portals-${width}.png`),
          animations: 'disabled',
          style: '.home-skip { visibility: hidden !important; }'
        });
        await page.locator('.home-gateway').first().focus();
        assert.equal(await page.locator('.home-gateway').first().evaluate(node => getComputedStyle(node).outlineStyle), 'solid');
        await page.locator('.home-gateway').first().blur();
      }
      const cards = await page.locator('.home-gateway').evaluateAll(nodes => nodes.map(node => {
        const bounds = node.getBoundingClientRect();
        return { x: Math.round(bounds.x), y: Math.round(bounds.y), width: bounds.width, height: bounds.height };
      }));
      const columns = new Set(cards.map(card => card.x)).size;
      assert.equal(columns, 2, `columnas a ${width}px`);
      if (width < 768) {
        assert.equal(new Set(cards.slice(0, 3).map(card => card.x)).size, 1, 'Store debe ocupar una columna');
        assert.equal(new Set(cards.slice(3).map(card => card.x)).size, 1, 'Odyssey debe ocupar una columna');
        assert.deepEqual(cards.slice(0, 3).map(card => card.y), cards.slice(3).map(card => card.y), 'las dos columnas deben tener tres filas alineadas');
        assert.ok(await page.locator('.home-gateway-cta').evaluateAll(nodes => nodes.every(node => node.getBoundingClientRect().height >= 44)));
      } else {
        assert.ok(cards.every(card => card.width / card.height > (width >= 1024 ? 2.1 : 1.4)), 'tarjetas de escritorio alargadas');
      }
      const clothingFits = await page.locator('.home-gateway-clothing .home-gateway-title').evaluate(node => node.getBoundingClientRect().right <= node.closest('.home-gateway').getBoundingClientRect().right);
      assert.ok(clothingFits, `título de ropa a ${width}px`);
      const homeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.locator('img[loading="lazy"]').evaluateAll(async images => {
        await Promise.all(images.map(async image => {
          image.loading = 'eager';
          try { await image.decode(); } catch { /* reported by the HTTP and image audits */ }
        }));
      });
      await page.screenshot({ path: path.join(output, `home-${width}.png`), fullPage: true, animations: 'disabled' });
      if (width === 390) {
        assert.equal(await page.locator('.home-featured-card').count(), 3);
        await page.locator('.home-motion-toggle').click();
        assert.equal(await page.locator('.home-motion-toggle').getAttribute('aria-pressed'), 'true');
        await page.locator('.home-motion-toggle').click();
        assert.equal(await page.locator('.home-motion-toggle').getAttribute('aria-pressed'), 'false');
      }
      await page.goto(base + '/store/', { waitUntil: 'domcontentloaded' });
      await page.locator('.hero-image').evaluate(image => image.decode());
      if (width === 320 || width === 1024) {
        const categoryImages = page.locator('.category-button[data-category]:not([data-category="all"]) .category-image');
        await categoryImages.evaluateAll(async images => Promise.all(images.map(async image => {
          image.loading = 'eager';
          await image.decode();
        })));
        assert.equal(await categoryImages.count(), 3);
        assert.ok(await categoryImages.evaluateAll((images, mobile) => images.every(image => image.currentSrc.includes(mobile ? '-mobile.webp' : '-desktop.webp')), width < 768));
      }
      const storeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (width <= 390) {
        await page.locator('#menu-toggle').click();
        assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'true');
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#menu-toggle').getAttribute('aria-expanded'), 'false');
      }
      await page.screenshot({ path: path.join(output, `store-${width}.png`), fullPage: false, animations: 'disabled' });
      if (width === 390) {
        await page.locator('.product-card').first().scrollIntoViewIfNeeded();
        await page.locator('.product-card__image').first().evaluate(image => image.decode());
        await page.locator('.product-card').first().screenshot({ path: path.join(output, 'store-product-390.png') });
        await page.locator('.store-motion-toggle').click();
        assert.equal(await page.locator('.store-motion-toggle').getAttribute('aria-pressed'), 'true');
        await page.locator('.store-motion-toggle').click();
        assert.equal(await page.locator('.store-motion-toggle').getAttribute('aria-pressed'), 'false');
      }
      await page.locator('.product-card').first().getByRole('button', { name: /Añadir a solicitud/ }).click();
      await page.goto(base + '/store/checkout.html', { waitUntil: 'domcontentloaded' });
      assert.equal(await page.locator('#order-layout').isVisible(), true);
      const checkoutOverflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      await page.screenshot({ path: path.join(output, `checkout-${width}.png`), fullPage: width === 390 || width === 1440, animations: 'disabled' });
      if (width === 390) {
        await page.goto(base + '/store/producto.html?id=suplemento-003', { waitUntil: 'domcontentloaded' });
        await page.locator('.detail-media img').evaluate(image => image.decode());
        assert.ok(await page.locator('#product-detail h1').isVisible());
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.screenshot({ path: path.join(output, 'product-detail-390.png'), fullPage: true, animations: 'disabled' });
      }
      await page.goto(base + '/pages/odyssey/entrenamientos.html', { waitUntil: 'domcontentloaded' });
      await page.locator('.ody-program-card').first().waitFor();
      const odysseyOverflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      await page.screenshot({ path: path.join(output, `odyssey-${width}.png`), fullPage: false, animations: 'disabled' });
      if (width === 390) {
        await page.locator('.ody-program-card').first().scrollIntoViewIfNeeded();
        await page.locator('.ody-plan-cover').first().evaluate(image => image.decode());
        await page.locator('.ody-program-card').first().screenshot({ path: path.join(output, 'odyssey-card-390.png') });
        await page.locator('.ody-motion-toggle').click();
        assert.equal(await page.locator('.ody-motion-toggle').getAttribute('aria-pressed'), 'true');
        await page.locator('.ody-motion-toggle').click();
        assert.equal(await page.locator('.ody-motion-toggle').getAttribute('aria-pressed'), 'false');
      }
      findings.push({ width, columns, homeOverflow, storeOverflow, checkoutOverflow, odysseyOverflow, errors });
      await page.close();
    }
    const reduced = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    await reduced.goto(base + '/', { waitUntil: 'domcontentloaded' });
    assert.equal(await reduced.locator('.home-motion-toggle').isVisible(), false);
    await reduced.goto(base + '/store/', { waitUntil: 'domcontentloaded' });
    assert.equal(await reduced.locator('.store-motion-toggle').isVisible(), false);
    await reduced.goto(base + '/pages/odyssey/entrenamientos.html', { waitUntil: 'domcontentloaded' });
    assert.equal(await reduced.locator('.ody-motion-toggle').isVisible(), false);
    await reduced.close();
    fs.writeFileSync(path.join(output, 'findings.json'), JSON.stringify(findings, null, 2));
    console.log(JSON.stringify(findings, null, 2));
    assert.ok(findings.every(item => item.homeOverflow <= 0 && item.storeOverflow <= 0 && item.checkoutOverflow <= 0 && item.odysseyOverflow <= 0));
    assert.ok(findings.every(item => item.errors.length === 0));
    console.log('Capturas y revisión responsive terminadas.');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
