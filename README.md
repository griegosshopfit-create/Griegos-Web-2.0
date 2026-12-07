# GRIEGOS FITNESS ECOSYSTEM

Sitio existente de GRIEGOS Store y GRIEGOS Odyssey. El acceso comercial genera una **solicitud por WhatsApp**, no una venta ni un pago confirmado.

## Desarrollo local

Requiere Node.js y npm. Instalar dependencias con `npm ci`; iniciar el servidor local con `node scripts/dev-server.cjs` y abrir la dirección que imprima. Las rutas públicas se construyen con HTML, CSS y JavaScript existentes; no hay un framework de interfaz.

Pruebas: `npm test`, `npm run test:visual` y `npm run test:export`. La suite visual necesita Chromium de Playwright (`npx playwright install chromium`). La exportación pública se escribe en `tmp/`, excluye `admin/` y no despliega nada.

## Fuentes de datos

- `data/products.js`: 64 productos y variantes; disponibilidad pública «Consultar disponibilidad».
- `scripts/config.js`: contactos, redes, categorías, métodos de pago, tarifas por zona y reglas de entrega.
- `data/odyssey/`: calculadoras, programas, nutrición, recursos y ejercicios.

El panel en `admin/` prepara y publica revisiones de cinco documentos a través de `worker/`. La API requiere Cloudflare Access y D1. El panel no está activado en la web pública mientras falte la cuenta Cloudflare correcta y sus recursos. Los archivos de la antigua demostración con productos ficticios fueron retirados. `node scripts/build-worker-assets.cjs` prepara un paquete local que incluye `admin/`; **nunca debe desplegarse como sitio estático sin el Worker protegido**.

## Estado y entrega

Leer [estado de entrega](docs/ESTADO-2026-12-07.md), [activación del panel](docs/ADMIN-DESPLIEGUE.md), [revisión legal pendiente](docs/REVISION-LEGAL.md), [conciliación provisional de inventario](INVENTARIO-PROVISIONAL-CONCILIACION.md) y [hallazgos previos](QA-FINAL-POLISH.md). Los informes históricos pueden contener estados ya superados; el documento de estado fechado es la referencia más reciente.
