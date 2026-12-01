# PASO 4 — Contrato de la API (formatos exactos y validación)

Fecha: 28 de noviembre de 2026.
Estado: **implementado y verificado en local**. No se hizo nada en Cloudflare ni en línea.

## Qué pedía el paso 4

Del archivo `Pasos para el backend.txt`:

> Documentar formato exacto de requests/responses. Validar payloads: tuvimos 400 en `/api/cart` porque el frontend no enviaba `{ items: [...] }` como esperaba el Worker. Mantener consistencia: mismo shape de datos en frontend, admin y backend. Probar con casos reales: agregar, actualizar, vaciar carrito y crear orden.

Las cuatro cosas quedaron cubiertas.

## Archivos de este paso

| Archivo | Estado | Contenido |
| --- | --- | --- |
| `worker/contract.mjs` | **Creado** | Sesión/cookie, normalización del carrito, validación del pedido y construcción del enlace de WhatsApp. |
| `worker/index.mjs` | **Modificado** | Nuevos endpoints públicos `/api/products`, `/api/config`, `/api/cart` (GET/POST/DELETE) y `/api/order` (POST), más el helper `publishedDocument()`. |
| `scripts/test-worker-api.mjs` | **Creado** | 20 aserciones con casos reales contra el `handle` del Worker. |
| `package.json` | **Modificado** | Script `test:worker-api`. |
| `PASO-4-CONTRATO-API.md` | **Creado** | Este documento. |

No se tocó el panel `admin/`, ni el frontend, ni los datos originales. La integración es el paso 6.

---

## Convenciones generales

- Base: la misma del Worker, p. ej. `http://127.0.0.1:8787`.
- Todas las respuestas son JSON con `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store` y `X-Content-Type-Options: nosniff`.
- Errores: siempre `{"error":"<mensaje>"}` con el código HTTP adecuado.
- Los cuerpos POST deben enviar `Content-Type: application/json`. Si no, **415**.
- Límite de cuerpo: 900000 bytes. Si se supera, **413**.
- Los datos se leen **siempre** de `site_documents.published_json` en D1. El catálogo hardcodeado del Worker no se usa para estos endpoints.
- Precios y nombres **nunca** se toman del navegador: se toman del catálogo publicado. El cliente solo envía `id` y `quantity`.

### Sesión

- Cookie: `griegos_session`, `HttpOnly`, `SameSite=Lax`, `Path=/` y `Secure` cuando la URL es HTTPS.
- Si no viene cookie o viene una inválida, el Worker genera una con `crypto.randomUUID()` y la devuelve en `Set-Cookie`.
- La clave en KV es `cart:<sessionId>`. Nunca existe una clave global.

---

## `GET /api/products`

Respuesta `200`:

```json
{
  "products": [ { "id": "suplemento-001", "name": "...", "price": 30, "image": "...", "category": "suplementos" } ],
  "count": 64,
  "version": 1,
  "publishedAt": "2026-11-28T00:00:00.000Z"
}
```

## `GET /api/config`

Respuesta `200`:

```json
{
  "config": { "brand": { "name": "GRIEGOS" }, "contacts": { "orders": "5353012721" }, "delivery": { "branches": [ ... ] }, "paymentMethods": [ ... ] },
  "version": 1,
  "publishedAt": "2026-11-28T00:00:00.000Z"
}
```

## `GET /api/cart`

Sin cuerpo. Respuesta `200`:

```json
{
  "items": [],
  "subtotal": 0,
  "updatedAt": "2026-11-28T17:27:01.903Z"
}
```

Si no hay carrito para la sesión, `items` es `[]` y `subtotal` es `0`.

## `POST /api/cart`

Cuerpo aceptado (**shape exacto**):

```json
{ "items": [ { "id": "suplemento-001", "quantity": 2 } ] }
```

Cuerpo rechazado (el error documentado en el `txt`):

```json
{ "productos": [ { "id": "suplemento-001", "quantity": 1 } ] }
```

→ `400 {"error":"El cuerpo debe ser { items: [...] }."}`

Respuesta `200`:

```json
{
  "items": [
    { "id": "suplemento-001", "quantity": 2, "name": "Creatina Micronizada Optimum Nutrition (ON)", "price": 30, "image": "...", "category": "suplementos" }
  ],
  "subtotal": 60,
  "updatedAt": "2026-11-28T17:26:48.923Z"
}
```

Validaciones:

| Regla | Error |
| --- | --- |
| El cuerpo debe ser un objeto con `items` como lista | 400 «El cuerpo debe ser { items: [...] }.» |
| Máximo 50 referencias distintas | 400 «Máximo 50 referencias por carrito.» |
| Cada item debe ser un objeto | 400 «Cada item debe ser un objeto.» |
| El `id` debe existir en el catálogo publicado | 400 «Producto no encontrado: <id>» |
| `quantity` entero entre 1 y 99 | 400 «Cantidad no válida para <id>.» |
| IDs repetidos | Se **fusionan** sumando cantidades; no se rechazan. |

`subtotal = Σ(price × quantity)`, redondeado a 2 decimales.

## `DELETE /api/cart`

Sin cuerpo. Borra la clave `cart:<sessionId>`. Respuesta `200`:

```json
{ "items": [], "subtotal": 0, "updatedAt": "2026-11-28T17:27:01.903Z" }
```

## `POST /api/order`

Cuerpo:

```json
{
  "items": [ { "id": "suplemento-001", "quantity": 2 } ],
  "customer": { "name": "Ana Pérez", "phone": "5353012721" },
  "delivery": { "mode": "delivery", "address": "Calle 1", "zoneName": "Miramar" },
  "payment": { "methodId": "usd" }
}
```

Para recogida en sede, `delivery` cambia a:

```json
{ "mode": "pickup", "branchId": "oeste" }
```

Sedes válidas según `scripts/config.js`: `oeste`, `este`.
Métodos de pago válidos: `usd`, `cup-cash`, `cup-transfer`, `eur`, `zelle`, `usdt`.

Respuesta `201`:

```json
{
  "orderId": "GRG-MX0OMYCB-864673",
  "status": "pending_confirmation",
  "createdAt": "2026-11-28T17:26:48.923Z",
  "items": [ { "id": "suplemento-001", "quantity": 2, "name": "...", "price": 30, "image": "...", "category": "..." } ],
  "totals": { "subtotal": 60, "shipping": null, "total": null, "requiresConfirmation": true },
  "whatsappUrl": "https://wa.me/5353012721?text=..."
}
```

Validaciones adicionales:

| Regla | Error |
| --- | --- |
| Al menos un producto | 400 «El pedido necesita al menos un producto.» |
| `customer.name` de 1 a 120 caracteres | 400 «Escribe el nombre del cliente.» |
| `customer.phone`: 8–20 caracteres `+`, dígitos, espacios, `.`, `-`, `(` y `)` con al menos 8 dígitos | 400 «Teléfono no válido.» |
| `delivery.mode` es `delivery` o `pickup` | 400 «Modalidad de entrega no válida.» |
| Dirección de 1 a 300 caracteres (modo `delivery`) | 400 «Escribe la dirección de entrega.» |
| `zoneName` máximo 80 caracteres | Se recorta a 80. |
| `branchId` debe estar en `config.delivery.branches` | 400 «Sede de recogida no válida.» |
| `payment.methodId` debe estar en `config.paymentMethods` | 400 «Método de pago no válido.» |

El mensaje de WhatsApp incluye los productos con precios en USD, el subtotal, los datos del cliente y la frase:

> Disponibilidad, pago y entrega pendientes de confirmación por GRIEGOS.

Es decir: **no se publica stock ni disponibilidad confirmada**. El estado del pedido siempre es `pending_confirmation` y `shipping`/`total` quedan `null` hasta que GRIEGOS confirme.

---

## Errores completos

| Código | Cuándo |
| --- | --- |
| 400 | Payload con shape incorrecto, producto inexistente, cantidad inválida, datos de cliente/entrega/pago inválidos. |
| 404 | Documento no publicado en D1, o ruta `/api/*` desconocida. |
| 405 | Método no permitido para esa ruta. |
| 415 | Falta `Content-Type: application/json`. |
| 413 | Cuerpo mayor a 900000 bytes. |
| 500 | Error inesperado (se registra en `console.error` como `public_api_error`). |
| 503 | Falta el binding `DB`. |

---

## Pruebas ejecutadas

### 1. Unitarias / contrato

```powershell
npm run test:worker-api
```

Resultado:

```text
OK contrato API: productos, carrito (agregar/leer/actualizar/vaciar/aislar) y pedido con WhatsApp.
```

Cubre: `/api/health`, `/api/products` (64), `/api/config`, shape malo → 400, agregar, `Set-Cookie`, leer, actualizar, IDs repetidos, producto inexistente, aislamiento entre sesiones, vaciar, crear pedido 201, teléfono inválido, método de pago inválido y sede inválida.

### 2. HTTP real con `wrangler dev --local`

```text
GET  /api/products                 -> 200, count=64, version=1
GET  /api/config                   -> 200, brand=GRIEGOS
POST /api/cart (shape malo)        -> 400 {"error":"El cuerpo debe ser { items: [...] }."}
POST /api/cart                     -> 200, items=1, subtotal=60, Set-Cookie
GET  /api/cart (misma sesión)      -> 200, items=1, subtotal=60
POST /api/order                    -> 201, status=pending_confirmation, whatsappUrl=wa.me/...
GET  /api/cart (sesión B nueva)    -> 200, items=0, subtotal=0
DELETE /api/cart (sesión A)        -> 200, items=[], subtotal=0
GET  /api/cart (sesión A tras borrar) -> 200, items=0, subtotal=0
```

Nota: al probar desde PowerShell, `--data` con comillas dobles rompe el JSON antes de llegar al Worker (aparece `{"error":"JSON inválido."}`). No es un fallo del código: hay que usar `--data-binary @archivo.json` con el archivo en UTF-8 sin BOM, o usar `fetch` desde Node. Las pruebas automatizadas usan `Request` y pasan.

### 3. Compilación

```text
wrangler deploy --dry-run
Total Upload: 30.00 KiB / gzip: 8.71 KiB
Bindings detectados: env.CART_KV (KV), env.DB (D1)
```

### 4. Base de datos local

Tras detener el servidor, se verificó de nuevo:

```text
SELECT key, json_array_length(published_json) AS items FROM site_documents WHERE key = 'products';
-> products | 64
```

El estado local en `.wrangler/` se conservó (está ignorado por Git).

---

## ⚠️ Cloudflare

**No hay nada que hacer en Cloudflare en este paso.** Todo fue local: `wrangler dev --local`, `deploy --dry-run` y pruebas con `Request`. No se crearon recursos, no se desplegó nada y Wrangler sigue sin autenticar.

Las acciones en línea siguen siendo las mismas del `PASO-3-PERSISTENCIA.md` y se harán cuando decidas publicar. El siguiente paso que sí toca Internet es el **5 (CORS/Access)**.

## Lo que aún no se hizo

- No se conectó la tienda ni el carrito del navegador a estos endpoints (paso 6).
- No se habilitó CORS ni se responden peticiones `OPTIONS` (paso 5).
- No se configuraron los secretos de Access; `/api/admin/*` y `/admin/*` siguen devolviendo 503 (paso 5).
- No se publicó stock ni disponibilidad.

## Siguiente paso

Paso 5: manejar CORS y acceso desde el frontend (dominio de Pages `https://griegos.pages.dev`), responder `OPTIONS` y verificar desde móvil/incógnito. Ahí sí habrá configuración en Cloudflare; te lo avisaré con ⚠️ antes de tocar nada en línea.
