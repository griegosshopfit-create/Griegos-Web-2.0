// Worker mínimo del paso 2: solo comprueba que el Worker responde.
// Se sustituirá por worker/index.mjs cuando se conecten D1/KV y Access.

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  }
});

export function handle(request) {
  const path = new URL(request.url).pathname;
  if (path === '/api/health' && request.method === 'GET')
    return json({ status: 'ok', worker: 'griegos-api', phase: 2 });
  return json({ error: 'Ruta no encontrada.' }, 404);
}

export default { fetch: handle };
