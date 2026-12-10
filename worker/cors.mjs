// CORS para el Worker público. Solo orígenes conocidos: Pages de producción
// y orígenes locales de desarrollo/pruebas.

const PAGES = /^https:\/\/([a-z0-9-]+\.)?griegos[-a-z0-9]*\.pages\.dev$/i;
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

export function allowedOrigin(request) {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  if (PAGES.test(origin) || LOCAL.test(origin)) return origin;
  return null;
}

export function corsHeaders(request) {
  const origin = allowedOrigin(request);
  if (!origin) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Admin-Key',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  };
}

export function withCors(response, request) {
  const headers = corsHeaders(request);
  if (!headers) return response;
  const merged = new Headers(response.headers);
  for (const [key, value] of Object.entries(headers)) {
    if (key === 'Vary') {
      const current = merged.get('Vary');
      if (!current) merged.set('Vary', value);
      else if (!current.toLowerCase().includes('origin')) merged.set('Vary', `${current}, ${value}`);
    } else {
      merged.set(key, value);
    }
  }
  return new Response(response.body, { status: response.status, headers: merged });
}

export function preflight(request) {
  const headers = corsHeaders(request);
  if (!headers) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers });
}
