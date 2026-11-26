const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const engine = require('./odyssey/calculator-engine.js');
const { startServer } = require('./dev-server.cjs');

assert.ok(Math.abs(engine.bmi(70, 175) - 22.857142857) < 1e-6);
assert.equal(engine.resting(70, 175, 30, 'male'), 1648.75);
assert.equal(engine.epley(100, 5), 100 * (1 + 5 / 30));
assert.equal(engine.epley(100, 1), 100);
assert.equal(engine.macroEnergy(125, 275, 66), 2194);
assert.equal(engine.pace(5, 30), 6);
assert.equal(engine.time(10, 5.5), 55);
assert.throws(() => engine.bmi(0, 175));
assert.throws(() => engine.macros(2000, 70, 40));

(async () => {
  const server = startServer(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/pages/odyssey/calculadoras.html`, { waitUntil: 'domcontentloaded' });
    const forms = page.locator('form[data-calculator]');
    assert.equal(await forms.count(), 12);
    for (const id of await forms.evaluateAll(nodes => nodes.map(node => node.dataset.calculator))) {
      const form = page.locator(`form[data-calculator="${id}"]`);
      await form.getByRole('button', { name: 'Calcular' }).click();
      assert.equal(await form.locator('.ody-error').isVisible(), false, `${id}: error de cálculo`);
      assert.equal(await form.locator('.ody-result').isVisible(), true, `${id}: sin resultado`);
    }
    const imc = page.locator('form[data-calculator="imc"]');
    assert.match(await imc.locator('.ody-result').textContent(), /22,86/);
    await imc.locator('[name="weight"]').fill('0');
    await imc.getByRole('button', { name: 'Calcular' }).click();
    assert.equal(await imc.locator('.ody-error').isVisible(), true);
    assert.equal(await imc.locator('.ody-result').isVisible(), false);
    await imc.getByRole('button', { name: 'Limpiar resultado' }).click();
    assert.equal(await imc.locator('.ody-error').isVisible(), false);
    assert.deepEqual(errors, []);
    console.log('Odyssey: 12 calculadoras en navegador y fórmulas puras representativas verificadas.');
  } finally {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
