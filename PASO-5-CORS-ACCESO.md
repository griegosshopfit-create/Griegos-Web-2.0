# PASO 5 — CORS y acceso desde el frontend

Fecha: 1 de diciembre de 2026.
Estado: **implementado y verificado en local**. No se desplegó nada ni se hizo ninguna acción en Cloudflare.

## Qué pedía el paso 5

Del archivo `Pasos para el backend.txt`:

> Habilitar CORS en el Worker para el dominio de Pages (`https://griegos.pages.dev`) y pruebas necesarias. Responder correctamente `OPTIONS`/preflight si hay requests con JSON. Verificar desde móvil/incógnito, no solo desde la laptop con caché.

## Archivos de este paso

| Archivo | Estado | Contenido |
| --- | --- | --- |
| `worker/cors.mjs` | **Creado** | Lista blanca de orígenes, cabeceras CORS, `preflight()` y `withCors()`. |
| `worker/index.mjs` | **Modificado** | Responde `OPTIONS` en `/api/*` antes de la lógica de ruta; envuelve todas las respuestas con CORS; pasa `request` a `withSession`. |
| `worker/contract.mjs` | **Modificado** | Cookie de sesión cross-origin: usa `SameSite=None; Secure` cuando la petición trae `Origin` distinto al origen del Worker. |
| `scripts/test-worker-api.mjs` | **Modificado** | Casos de CORS, preflight, origen bloqueado, localhost, preview de Pages y error con CORS. |
| `PASO-5-CORS-ACCESO.md` | **Creado** | Este documento. |

---

## Orígenes permitidos

Solo estos orígenes reciben cabeceras CORS:

| Origen | Motivo |
| --- | --- |
| `https://griegos.pages.dev` | Frontend público en Cloudflare Pages. |
| `https://*.griegos.pages.dev` | Previews de Pages (pruebas necesarias). |
| `http://localhost:<puerto>` | Desarrollo local. |
| `http://127.0.0.1:<puerto>` | Desarrollo local. |

Cualquier otro `Origin` **no** recibe `Access-Control-Allow-Origin`. Un preflight desde un origen no permitido responde `403` sin cabeceras CORS.

## Preflight / OPTIONS

- Cualquier `OPTIONS` a una ruta `/api/*` se responde con **204** si el origen está permitido.
- Cabeceras devueltas: `Access-Control-Allow-Origin`, `Access-Control-Allow-Credentials: true`, `Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS`, `Access-Control-Allow-Headers: Content-Type`, `Access-Control-Max-Age: 86400`, `Vary: Origin`.
- El preflight se atiende antes de la lógica normal de la ruta, para que el navegador no quede bloqueado antes de enviar el JSON real.

## Cabeceras CORS en respuestas normales

`handle()` envuelve toda respuesta con `withCors()`. Si el origen está permitido, se añaden las cabeceras CORS y `Vary: Origin`. Esto cubre respuestas 200, 201, 400, 404, 405, 415, 500, etc., de modo que el frontend pueda leer el JSON de error.

## Cookie de sesión cross-origin

El carrito usa la cookie `griegos_session`. Para que funcione desde `https://griegos.pages.dev` hacia el Worker en otro origen:

- Mismo origen / sin `Origin` cross-site: `SameSite=Lax` (+ `Secure` si HTTPS).
- Cross-origin con origen permitido: `SameSite=None; Secure`.

`SameSite=None` requiere `Secure`; por eso se fuerza `Secure` en ese caso. Esto es necesario para que el navegador envíe la cookie en peticiones `fetch`/XHR cross-site del paso 6.

## Verificación local ejecutada

### Pruebas automatizadas

```powershell
npm run test:worker-api
npm run test:worker-cart
```

Resultado:

```text
OK contrato API: productos, carrito, pedido, CORS y preflight.
OK carrito: clave por sesión, KV simulado y fallback en memoria.
```

Casos añadidos de CORS: origen permitido, credenciales, `Vary: Origin`, OPTIONS 204, métodos/cabeceras permitidas, cookie `SameSite=None; Secure` en cross-origin, origen malicioso sin CORS, origen malicioso en preflight → 403, localhost permitido, preview `*.griegos.pages.dev` permitido, respuesta 400 con cabeceras CORS.

### Compilación

```text
wrangler deploy --dry-run
Total Upload: 32.00 KiB / gzip: 9.22 KiB
Bindings: env.CART_KV, env.DB
```

### HTTP real con `wrangler dev --local`

```text
OPTIONS /api/cart
  Origin: https://griegos.pages.dev
  Access-Control-Request-Method: POST
  Access-Control-Request-Headers: Content-Type
-> 204
   Access-Control-Allow-Origin: https://griegos.pages.dev
   Access-Control-Allow-Credentials: true
   Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS
   Access-Control-Allow-Headers: Content-Type
   Access-Control-Max-Age: 86400
   Vary: Origin

GET /api/products
  Origin: https://griegos.pages.dev
-> 200
   Access-Control-Allow-Origin: https://griegos.pages.dev
   Access-Control-Allow-Credentials: true
   Set-Cookie: griegos_session=...; Path=/; HttpOnly; SameSite=None; Secure
   Vary: Origin
```

También se comprobó que el dry-run compila con los bindings `env.DB` y `env.CART_KV`. No se dejó ningún proceso `wrangler dev` corriendo.

## ⚠️ Lo que requiere Cloudflare / verificación en línea

No hice ninguna de estas acciones. Te aviso antes de que las hagas:

- **⚠️ Desplegar el Worker** (`wrangler deploy`) para que el CORS esté activo en la URL pública del Worker. Sin desplegar, Pages no puede usarlo.
- **⚠️ Verificar desde móvil/incógnito** contra el Worker desplegado y la URL de Pages: el paso lo pide explícitamente. Desde aquí solo pude verificar en local con `curl` y `wrangler dev --local`.
- **⚠️ Si usas un dominio propio de Pages distinto de `griegos.pages.dev`**, hay que añadirlo a la lista blanca en `worker/cors.mjs` antes de desplegar.
- Los secretos de Access (`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ADMIN_EMAILS`) siguen pendientes del paso de publicación/configuración de admin; sin ellos `/api/admin/*` y `/admin/*` responden 503. Eso no es parte del CORS público.

## Lo que no se hizo

- No se conectó el frontend a la API (paso 6).
- No se cambió `API_BASE` en la tienda ni se añadió `griegos:data-ready`.
- No se desplegó el Worker ni se tocó Cloudflare.
- No se publicó stock ni disponibilidad.

## Siguiente paso

Paso 6: integrar frontend con backend de forma robusta (centralizar `API_BASE`, cargar datos con fallback, no pisar config, sincronizar `griegos:data-ready`). Ese paso también es principalmente código local; el despliegue final sigue siendo ⚠️ en línea.
