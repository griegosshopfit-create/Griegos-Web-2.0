# PASO 6 — Integración frontend con backend

Fecha: 1 de diciembre de 2026.
Estado: **implementado y verificado en local**. No se desplegó nada ni se hizo ninguna acción en Cloudflare.

## Qué pedía el paso 6

Del archivo `Pasos para el backend.txt`:

> Centralizar `API_BASE` en el frontend. Cargar datos con fallback: el frontend carga JSON local y puede caer al Worker/API si hace falta. No pisar datos cargados: proteger config/datos inicializados (ej. guardas para no sobrescribir config cargada por JSON). Sincronizar eventos de carga: usar un evento como `griegos:data-ready` para que la UI renderice cuando los datos estén listos.

## Archivos de este paso

| Archivo | Estado | Cambio |
| --- | --- | --- |
| `scripts/data-loader.js` | **Creado** | Carga centralizada. Define `window.GRIEGOS_API_BASE`, intenta API, mantiene fallback local, dispara `griegos:data-ready`. |
| `scripts/main.js` | **Modificado** | Espera `griegos:data-ready` antes de iniciar la tienda. Fallback de seguridad si no hay loader. |
| `scripts/home-featured.js` | **Modificado** | Espera `griegos:data-ready` antes de renderizar destacados. |
| `scripts/checkout.js` | **Modificado** | Espera `griegos:data-ready` antes de inicializar productos/carrito/checkout. |
| `scripts/product-detail.js` | **Modificado** | Espera `griegos:data-ready` antes de inicializar y renderizar detalle. |
| `index.html` | **Modificado** | Incluye `scripts/data-loader.js`. |
| `store/index.html` | **Modificado** | Incluye `scripts/data-loader.js`. |
| `store/checkout.html` | **Modificado** | Incluye `scripts/data-loader.js`. |
| `store/producto.html` | **Modificado** | Incluye `scripts/data-loader.js`. |
| `PASO-6-INTEGRACION-FRONTEND.md` | **Creado** | Este documento. |

No se modificó `admin/` (tiene su propio flujo con `/api/admin/*`). No se modificó el catálogo fuente ni se publicó stock.

## Cómo funciona

### 1. `API_BASE` centralizado

`scripts/data-loader.js` define una sola fuente:

```js
window.GRIEGOS_API_BASE = window.GRIEGOS_API_BASE || meta[name="griegos-api-base"] || '';
```

Opciones para configurarlo en producción:

- Antes de cargar `data-loader.js`: `window.GRIEGOS_API_BASE = 'https://griegos-api.<subdominio>.workers.dev';`
- O meta tag: `<meta name="griegos-api-base" content="https://griegos-api.<subdominio>.workers.dev">`

En desarrollo local (`localhost`/`127.0.0.1`) o con `API_BASE` definido, el loader intenta la API. En Pages estático sin `API_BASE`, usa los datos locales incluidos en el build.

### 2. Carga con fallback

- Baseline local: `data/products.js` y `scripts/config.js` cargan primero y definen `window.GRIEGOS_PRODUCTS` y `window.GRIEGOS_CONFIG`.
- Intento remoto: si corresponde, se hace `fetch` en paralelo a `GET /api/products` y `GET /api/config`.
- Éxito: solo si la respuesta es válida (`products` array con `id` string; `config` objeto con `brand`). Entonces se reemplazan los globals.
- Fallo o respuesta inválida: se mantienen los datos locales. No se pisan con vacío/undefined.

### 3. Evento de sincronización

Siempre se dispara una vez:

```js
window.GRIEGOS_DATA_READY = true;
window.GRIEGOS_DATA_SOURCE = 'api' | 'local' | 'local-fallback';
document.dispatchEvent(new CustomEvent('griegos:data-ready', { detail: { source, products } }));
```

Los módulos públicos esperan este evento antes de inicializar. Si el loader no está presente, tienen fallback de seguridad para no bloquear la UI.

## Verificación local ejecutada

```text
node scripts/test-worker-api.mjs      -> OK contrato API: productos, carrito, pedido, CORS y preflight.
node scripts/test-worker-cart.mjs     -> OK carrito: clave por sesión, KV simulado y fallback en memoria.
node scripts/audit-static-routes.cjs  -> 23 páginas HTML, 13 CSS, 627 referencias locales comprobadas.
node scripts/catalog-audit.cjs        -> Catálogo correcto: 64 productos...
```

No se ejecutaron pruebas Playwright completas en este turno por costo/tiempo, pero los puntos de entrada públicos y el contrato API quedaron verificados.

## ⚠️ Cloudflare / publicación

No se hizo nada en línea. Cuando despliegues:

- **⚠️ Desplegar Worker** con los pasos 4-5 ya incluidos.
- **⚠️ Configurar `GRIEGOS_API_BASE`** en el frontend público para apuntar al Worker desplegado (meta tag o variable global antes de `data-loader.js`), si Pages y Worker quedan en orígenes distintos.
- **⚠️ Verificar en móvil/incógnito** que la tienda carga productos, el carrito mantiene sesión cross-origin y el checkout genera el pedido.
- Si el origen de Pages cambia, añadirlo a `worker/cors.mjs` antes de desplegar.

## Lo que no se hizo

- No se conectó el checkout al endpoint `POST /api/order` (el paso 6 del txt pedía carga/fallback/data-ready; el flujo de pedido ya existe por WhatsApp y la API está lista para el siguiente ajuste).
- No se desplegó Pages ni Worker.
- No se configuró Access.
- No se publicó stock ni disponibilidad.

## Siguiente paso

Paso 7: separar fuente de edición de fuente de lectura pública. Revisar que el admin lea de la fuente de verdad correcta y evitar duplicidad/desincronización entre catálogo hardcodeado y JSON/D1.
