const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const { startServer } = require('./dev-server.cjs');

const routes = [
  ['inicio', '/'], ['store', '/store/'], ['producto', '/store/producto.html?id=suplemento-003'],
  ['checkout', '/store/checkout.html'], ['odyssey', '/pages/odyssey/'],
  ['calculadoras', '/pages/odyssey/calculadoras.html'],
  ['entrenamientos', '/pages/odyssey/entrenamientos.html'],
  ['nutricion', '/pages/odyssey/nutricion.html'],
  ['academy', '/pages/odyssey/academy.html'],
  ['programa', '/pages/odyssey/programa.html?id=fuerza-inicial'],
  ['recurso', '/pages/odyssey/recurso.html?area=academy&id=progresion-con-control'],
  ['nosotros', '/nosotros/'], ['contacto', '/contacto/'],
  ['informacion', '/informacion/']
];
const label = process.env.GRIEGOS_DESIGN_CAPTURE || 'review';
const output = path.resolve(__dirname, `../tmp/qa-design-${label}-2026-11-27`);

(async () => {
  const server = startServer(0);
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const base = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    fs.mkdirSync(output, {recursive: true});
    browser = await chromium.launch({headless: true});
    const findings = [];
    for (const width of [390, 1440]) {
      const context = await browser.newContext({viewport: {width, height: 900}, reducedMotion: 'reduce'});
      await context.addInitScript(() => {
        try { localStorage.setItem('griegos_store_cart_v1', JSON.stringify([{id:'suplemento-003',quantity:1}])); } catch {}
      });
      for (const [name, route] of routes) {
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('response', response => {
          if (response.url().startsWith(base) && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
        });
        await page.goto(base + route, {waitUntil: 'domcontentloaded'});
        await page.locator('img[loading="lazy"]').evaluateAll(async images => {
          await Promise.all(images.map(async image => { image.loading = 'eager'; try { await image.decode(); } catch {} }));
        });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        await page.screenshot({path: path.join(output, `${name}-${width}.png`), fullPage: true, animations: 'disabled'});
        findings.push({name, width, overflow, errors});
        await page.close();
      }
      await context.close();
    }
    fs.writeFileSync(path.join(output, 'findings.json'), JSON.stringify(findings, null, 2));
    console.log(`${findings.length} vistas capturadas en ${output}`);
    console.log(JSON.stringify(findings.filter(item => item.overflow > 0 || item.errors.length), null, 2));
    if (findings.some(item => item.overflow > 0 || item.errors.length)) process.exitCode = 1;
  } finally {
    await browser?.close(); server.closeAllConnections(); server.close();
  }
})().catch(error => {console.error(error); process.exitCode = 1;});
