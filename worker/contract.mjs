// Contrato público de la API GRIEGOS.
// Misma forma de datos para Worker, panel y frontend: { items: [...] } en el carrito.

const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const MAX_ITEMS = 50;
const MAX_QUANTITY = 99;
const phonePattern = /^\+?[\d\s().-]{8,20}$/;

export const SESSION_COOKIE = 'griegos_session';
const sessionPattern = /^[A-Za-z0-9_-]{8,128}$/;

export function getSession(request) {
  const header = request.headers.get('Cookie') || '';
  const existing = header.split(';')
    .map(part => part.trim())
    .find(part => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  if (existing && sessionPattern.test(existing)) return { sessionId: existing, isNew: false };
  return { sessionId: crypto.randomUUID(), isNew: true, secure: new URL(request.url).protocol === 'https:' };
}

export function withSession(response, session, request) {
  if (!session.isNew) return response;
  const headers = new Headers(response.headers);
  const origin = request?.headers.get('Origin');
  const crossOrigin = origin && origin !== new URL(request.url).origin;
  // Cross-origin fetch/XHR needs SameSite=None; Secure. SameSite=None requires Secure.
  const sameSite = crossOrigin ? 'None' : 'Lax';
  const secure = session.secure || sameSite === 'None' ? '; Secure' : '';
  headers.append('Set-Cookie', `${SESSION_COOKIE}=${session.sessionId}; Path=/; HttpOnly; SameSite=${sameSite}${secure}`);
  return new Response(response.body, { status: response.status, headers });
}

export const cartSubtotal = items =>
  Number(items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0).toFixed(2));

// Acepta solo { items: [{ id, quantity }] }. El precio se toma del catálogo publicado,
// nunca del navegador. Se fusionan IDs repetidos.
export function normalizeCartItems(input, products) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || !Array.isArray(input.items))
    fail('El cuerpo debe ser { items: [...] }.');
  if (input.items.length > MAX_ITEMS) fail(`Máximo ${MAX_ITEMS} referencias por carrito.`);
  const catalog = new Map(products.map(product => [String(product.id), product]));
  const quantities = new Map();
  for (const raw of input.items) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('Cada item debe ser un objeto.');
    const id = String(raw.id ?? '');
    if (!catalog.has(id)) fail(`Producto no encontrado: ${id || '(sin id)'}`);
    const quantity = Number(raw.quantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY)
      fail(`Cantidad no válida para ${id}.`);
    const next = (quantities.get(id) || 0) + quantity;
    if (next > MAX_QUANTITY) fail(`Cantidad no válida para ${id}.`);
    quantities.set(id, next);
  }
  return [...quantities].map(([id, quantity]) => {
    const product = catalog.get(id);
    return {
      id,
      quantity,
      name: product.name,
      price: product.price,
      image: product.image,
      category: product.category
    };
  });
}

export function validateOrder(input, config, products) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('Cuerpo no válido.');
  const items = normalizeCartItems({ items: input.items }, products);
  if (!items.length) fail('El pedido necesita al menos un producto.');

  const name = String(input.customer?.name ?? '').trim();
  if (!name || name.length > 120) fail('Escribe el nombre del cliente.');
  const customerPhone = String(input.customer?.phone ?? '').trim();
  if (!phonePattern.test(customerPhone) || customerPhone.replace(/\D/g, '').length < 8)
    fail('Teléfono no válido.');

  const mode = input.delivery?.mode;
  if (mode !== 'delivery' && mode !== 'pickup') fail('Modalidad de entrega no válida.');
  const delivery = { mode };
  if (mode === 'delivery') {
    const address = String(input.delivery.address ?? '').trim();
    if (!address || address.length > 300) fail('Escribe la dirección de entrega.');
    delivery.address = address;
    delivery.zoneName = String(input.delivery.zoneName ?? '').trim().slice(0, 80);
  } else {
    const branches = new Set((config.delivery?.branches || []).map(branch => branch.id));
    const branchId = String(input.delivery.branchId ?? '');
    if (!branches.has(branchId)) fail('Sede de recogida no válida.');
    delivery.branchId = branchId;
  }

  const methodId = String(input.payment?.methodId ?? '');
  const methods = new Set((config.paymentMethods || []).map(method => method.id));
  if (!methods.has(methodId)) fail('Método de pago no válido.');

  const subtotal = cartSubtotal(items);
  return {
    items,
    customer: { name, phone: customerPhone },
    delivery,
    payment: { methodId },
    totals: { subtotal, shipping: null, total: null, requiresConfirmation: true }
  };
}

export function buildWhatsappUrl(config, order) {
  const money = value => new Intl.NumberFormat('en-US', {
    style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2
  }).format(value);
  const method = (config.paymentMethods || []).find(item => item.id === order.payment.methodId);
  const lines = [
    '*GRIEGOS FITNESS SHOP*', '_Solicitud de pedido_', '', '*Productos*',
    ...order.items.map(item => `${item.name} (ref. ${item.id})\n${item.quantity} × ${money(item.price)}  ·  ${money(item.price * item.quantity)}`),
    '', `Subtotal · ${money(order.totals.subtotal)}`,
    'Mensajería · A confirmar', '*Total estimado · A confirmar*',
    '', '*Entrega y pago*',
    `Cliente · ${order.customer.name}`,
    `Teléfono de contacto · ${order.customer.phone}`,
    order.delivery.mode === 'pickup'
      ? `Recogida · ${order.delivery.branchId}`
      : `A domicilio · ${order.delivery.address}`,
    `Pago · ${method?.name || order.payment.methodId}`,
    '', 'Disponibilidad, pago y entrega pendientes de confirmación por GRIEGOS.'
  ];
  const url = new URL(`https://wa.me/${config.contacts.orders}`);
  url.searchParams.set('text', lines.join('\n'));
  return url.href;
}
