// Verifica /api/health en local (handler) o en una URL pública (deploy real).
// Uso:
//   node scripts/check-worker-health.mjs
//   node scripts/check-worker-health.mjs https://griegos-api.TU-SUBDOMINIO.workers.dev/api/health
import { handle } from '../worker/health.mjs';

const target = process.argv[2];

async function check(label, responsePromise) {
  try {
    const response = await responsePromise;
    const body = await response.json().catch(() => null);
    if (!response.ok || body?.status !== 'ok')
      throw new Error(`HTTP ${response.status} · ${JSON.stringify(body)}`);
    console.log(`OK ${label}: HTTP ${response.status} · ${JSON.stringify(body)}`);
  } catch (reason) {
    console.error(`FALLO ${label}: ${reason.message}`);
    process.exitCode = 1;
  }
}

if (target) {
  await check(target, fetch(target, { headers: { Accept: 'application/json' } }));
} else {
  await check('local', Promise.resolve(handle(new Request('https://worker.local/api/health'))));
}
