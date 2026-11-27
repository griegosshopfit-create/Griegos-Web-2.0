const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { startServer } = require("./dev-server.cjs");

(async () => {
  const server = startServer(0);
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const route = pathname => new URL(pathname, base).href;
  let browser;
  try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto(route("/store/index.html"), { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".product-card");
  assert.equal(await page.locator(".product-card").count(), 12);
  if (process.env.GRIEGOS_CAPTURE) {
    fs.mkdirSync(path.resolve(__dirname, "../tmp/visual-check"), { recursive: true });
    await page.screenshot({ path: path.resolve(__dirname, "../tmp/visual-check/store-mobile.png"), fullPage: true });
  }

  const firstThree = await page.locator(".product-card__title").evaluateAll(nodes =>
    nodes.slice(0, 3).map(node => node.textContent.trim())
  );
  assert.ok(firstThree.some(name => /Nutrex.*60 Servicios/i.test(name)));
  assert.ok(firstThree.some(name => /Bolso Deportivo/i.test(name)));
  assert.ok(firstThree.some(name => /Pomo de Agua SPORTS Azul/i.test(name)));
  if (process.env.GRIEGOS_CAPTURE) {
    await page.locator("#tienda").scrollIntoViewIfNeeded();
    await page.waitForFunction(() =>
      [...document.querySelectorAll(".product-card__image")]
        .every(image => image.complete && image.naturalWidth > 0)
    );
    await page.locator("#tienda").screenshot({
      path: path.resolve(__dirname, "../tmp/visual-check/catalog-mobile.png")
    });
  }
  while (await page.locator("#show-more-products").isVisible()) {
    await page.locator("#show-more-products").click();
  }
  assert.equal(await page.locator(".product-card").count(), 64);

  const products = page.locator(".product-card");
  assert.equal(await page.locator(".product-card__stock--pending").count(), 64);
  await products.filter({ hasText: "Creatina Monohidratada Nutrex – 300 g" })
    .getByRole("button", { name: /Añadir a solicitud/ }).click();
  assert.equal(await page.locator("#cart-overlay").isVisible(), false);
  await products.filter({ hasText: "Bolso Deportivo Multifuncional" })
    .getByRole("button", { name: /Añadir a solicitud/ }).click();
  await page.locator("#cart-trigger").click();
  const plus = page.getByRole("button", { name: /Aumentar cantidad de Creatina Monohidratada Nutrex/ });
  await plus.click();
  await plus.click();
  assert.match(await page.locator("#cart-count").textContent(), /4/);
  await page.getByRole("button", { name: /Finalizar pedido/ }).click();
  await page.waitForURL(/checkout\.html/);

  assert.equal(await page.locator("#lines li").count(), 2);
  assert.deepEqual(
    await page.locator("#payment option").evaluateAll(nodes => nodes.slice(1).map(node => node.textContent.trim())),
    ["USD · efectivo", "CUP · efectivo", "CUPT · transferencia", "EURO", "ZELLE", "USDT"]
  );
  assert.equal(await page.locator("#destination").count(), 1);
  const zones = await page.locator("#destination option").allTextContents();
  for (const name of ["Virgen del Camino", "San Miguel", "Cotorro", "Luyanó", "Lawton", "Víbora"])
    assert.equal(zones.filter(zone => zone.trim() === name).length, 1, name);
  assert.equal(zones.some(zone => zone.includes(" y Cotorro") || zone.includes(" y Víbora")), false);
  assert.equal(await page.locator("#customer-municipality").count(), 0);

  await page.locator("#buyer").fill("Cliente de prueba");
  await page.locator("#phone").fill("+53 5 123 4567");
  await page.locator("#destination").selectOption({ label: "Vedado" });
  await page.locator("#address").fill("Dirección de prueba 123");
  await page.locator("#payment").selectOption("cup-transfer");
  assert.equal((await page.locator("#ship").textContent()).trim(), "0.00 USD");
  assert.equal((await page.locator("#total").textContent()).trim(), "105.00 USD");
  if (process.env.GRIEGOS_CAPTURE) {
    await page.screenshot({ path: path.resolve(__dirname, "../tmp/visual-check/checkout-mobile.png"), fullPage: true });
  }
  await page.evaluate(() => {
    window.open = url => { window.__openedForTest = url; return null; };
  });
  await page.getByRole("button", { name: /Continuar en WhatsApp/ }).click();
  const prepared = new URL(await page.evaluate(() => window.__openedForTest));
  const message = prepared.searchParams.get("text");
  assert.match(message, /GRIEGOS FITNESS SHOP/);
  assert.match(message, /Teléfono de contacto · \+53 5 123 4567/);
  assert.match(message, /CUPT · transferencia/);
  assert.match(message, /Vedado/);
  assert.match(message, /105\.00 USD/);
  assert.match(message, /Tasa de cambio a confirmar por WhatsApp/);
  assert.match(message, /Disponibilidad, pago y entrega pendientes de confirmación/);

  await page.goto(route("/pages/odyssey/entrenamientos.html"));
  await page.waitForSelector(".ody-program-card");
  assert.equal(await page.locator(".ody-program-card").count(), 25);
  await page.goto(route("/pages/odyssey/academy.html"));
  await page.waitForSelector(".ody-program-card");
  assert.equal(await page.locator(".ody-program-card").count(), 5);
  await page.goto(route("/pages/odyssey/nutricion.html"));
  await page.waitForSelector(".ody-program-card");
  assert.equal(await page.locator(".ody-program-card").count(), 5);
  await page.goto(route("/pages/odyssey/programa.html?id=hipertrofia-inicio"));
  const pdfLink = page.getByRole("link", { name: "Descargar PDF" });
  assert.equal(await pdfLink.count(), 1);
  assert.equal((await page.request.get(await pdfLink.getAttribute('href'))).status(), 200);

  assert.deepEqual(errors, []);
  console.log("Pedido Store y catálogos ODYSSEY verificados en navegador.");
  } finally {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
