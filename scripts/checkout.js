(() => {
  "use strict";
  const config = window.GRIEGOS_CONFIG;
  const cart = window.GRIEGOS_CART;
  const calc = window.GRIEGOS_CALCULATORS;
  const get = id => document.getElementById(id);
  const form = get("order-form");
  const money = n => n.toFixed(2) + " USD";
  const range = (a, b) => a.toFixed(2) + "–" + money(b);
  const destination = get("destination"), branch = get("branch"), payment = get("payment");
  form.noValidate = true;
  for (const [side, tariffs] of Object.entries(config.delivery.shipping.tariffs)) {
    const group = document.createElement("optgroup");
    group.label = side === "este" ? "La Habana · Este" : "La Habana · Oeste";
    for (const tariff of tariffs) {
      const option = new Option(tariff.zone, tariff.zone);
      option.dataset.side = side;
      group.append(option);
    }
    destination.append(group);
  }
  destination.add(new Option("Otra zona · consultar mensajería", "other"));
  for (const b of config.delivery.branches) branch.add(new Option(b.name + " · " + b.municipality, b.id));
  for (const method of config.paymentMethods) payment.add(new Option(method.name, method.id));

  function quote() {
    const pickup = form.elements.mode.value === "pickup";
    const option = destination.selectedOptions[0];
    const items = cart.getItems();
    const totals = calc.calculateTotal({items, deliveryMode:pickup ? "pickup" : "delivery",
      branchId:pickup ? branch.value : option?.dataset.side, zoneName:pickup ? "" : destination.value});
    const detail = totals.shippingDetails;
    let shipping = destination.value === "other" ? "A coordinar" : "Elige tu zona";
    let total = "—";
    if (totals.totalAvailable) {
      shipping = money(totals.shipping);
      total = money(totals.total);
    } else if (Number.isFinite(detail.minPrice)) {
      shipping = range(detail.minPrice, detail.maxPrice);
      total = range(totals.subtotalAfterDiscount + detail.minPrice, totals.subtotalAfterDiscount + detail.maxPrice);
    } else if (destination.value === "other") {
      total = money(totals.subtotalAfterDiscount) + " + envío";
    }
    return {items, totals, pickup, shipping, total};
  }
  function render() {
    const {items, totals, pickup, shipping, total} = quote();
    get("order-layout").hidden = !items.length;
    get("empty").hidden = !!items.length;
    get("delivery-fields").hidden = pickup;
    get("pickup-fields").hidden = !pickup;
    for (const field of [destination,get("address")]) {field.disabled = pickup; field.required = !pickup;}
    branch.disabled = !pickup; branch.required = pickup;
    get("sub").textContent = money(totals.subtotal);
    get("discount-row").hidden = !totals.discount;
    get("discount").textContent = "−" + money(totals.discount);
    get("ship").textContent = shipping; get("total").textContent = total;
    get("lines").replaceChildren(...items.map(item => {
      const li = document.createElement("li"), label = document.createElement("span");
      const units = document.createElement("small"), amount = document.createElement("strong");
      label.textContent = item.name; units.textContent = item.quantity + " × " + money(item.price);
      label.append(units); amount.textContent = money(item.price * item.quantity); li.append(label, amount); return li;
    }));
    get("prepared").hidden = true; get("prepared").removeAttribute("href");
    get("request-feedback").textContent = "";
  }
  const requiredMessages = {
    buyer: "Escribe tu nombre para preparar la solicitud.",
    phone: "Escribe un teléfono de contacto o de quien recibe.",
    destination: "Selecciona un municipio o zona de entrega.",
    address: "Escribe la dirección de entrega.",
    branch: "Selecciona la sede de recogida.",
    payment: "Selecciona un método de pago."
  };
  form.addEventListener("input", event => {
    if (event.target.setCustomValidity) event.target.setCustomValidity("");
  });
  form.addEventListener("input", render);
  function prepareRequest() {
    const {items, totals, pickup, shipping, total} = quote();
    if (!items.length) { render(); return null; }
    for (const field of [get("buyer"),get("phone"),destination,get("address"),branch,payment]) {
      if (field.value.trim()) field.setCustomValidity("");
      if (!field.disabled && !field.value.trim()) {
        field.setCustomValidity(requiredMessages[field.id]);
        field.reportValidity(); field.focus(); return null;
      }
    }
    const phone = get("phone");
    const digits = phone.value.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 15 || !/^\+?[\d\s().-]+$/.test(phone.value.trim())) {
      phone.setCustomValidity("Escribe un teléfono válido de 8 a 15 dígitos.");
      phone.reportValidity(); phone.focus(); return null;
    }
    const method = calc.getPaymentMethod(payment.value);
    if (!method || !form.reportValidity()) return null;
    const lines = ["*GRIEGOS FITNESS SHOP*", "_Solicitud de pedido_", "", "*Productos*"];
    for (const i of items) lines.push(i.name + " (ref. " + i.id + ")", i.quantity + " × " + money(i.price) + "  ·  " + money(i.quantity * i.price));
    lines.push("", "Subtotal · " + money(totals.subtotal));
    if (totals.discount) lines.push("Descuento · −" + money(totals.discount));
    lines.push("Mensajería · " + shipping, "*Total estimado · " + total + "*", "", "*Entrega y pago*",
      "Cliente · " + get("buyer").value.trim(), "Teléfono de contacto · " + phone.value.trim(), pickup ? "Recogida · " + branch.selectedOptions[0].text : "A domicilio · " + destination.selectedOptions[0].text);
    if (!pickup) lines.push("Dirección · " + get("address").value.trim());
    lines.push("Pago · " + method.name);
    if (method.currency !== "USD") lines.push("Tasa de cambio a confirmar por WhatsApp.");
    lines.push("", "Disponibilidad, pago y entrega pendientes de confirmación por GRIEGOS.");
    const url = new URL("https://wa.me/" + config.contacts.orders);
    url.searchParams.set("text", lines.join("\n"));
    const link = get("prepared"); link.href = url.href; link.hidden = false;
    return { url: url.href, text: lines.join("\n") };
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    const request = prepareRequest();
    if (request) window.open(request.url, "_blank", "noopener,noreferrer");
  });
  get("copy-request").addEventListener("click", async () => {
    const request = prepareRequest();
    if (!request) return;
    try {
      await navigator.clipboard.writeText(request.text);
      get("request-feedback").textContent = "Solicitud copiada. Revísala antes de enviarla.";
    } catch {
      get("request-feedback").textContent = "No se pudo copiar automáticamente. Usa el enlace para abrir la solicitud preparada.";
    }
  });
  function boot() {
    window.GRIEGOS_PRODUCTS_MODULE.init();
    window.addEventListener("griegos:cart-updated", render);
    cart.init();
  }
  function start() {
    if (!document.querySelector('script[src*="data-loader"]')) window.GRIEGOS_DATA_READY = window.GRIEGOS_DATA_READY || true;
    if (window.GRIEGOS_DATA_READY) return boot();
    document.addEventListener('griegos:data-ready', boot, { once: true });
    setTimeout(() => { if (!window.GRIEGOS_PRODUCTS_MODULE?.getAll?.().length) boot(); }, 4000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
