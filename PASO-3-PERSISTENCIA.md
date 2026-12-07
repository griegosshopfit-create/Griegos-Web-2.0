# PASO 3 — Configurar la persistencia (D1 + KV)

Fecha: 28 de noviembre de 2026.
Estado: **configurado y verificado en local.** Los IDs de los recursos en `wrangler.toml` son marcadores de posición; faltan las acciones en Cloudflare que se indican más abajo.

## Cambios en el proyecto

| Archivo | Cambio |
| --- | --- |
| `wrangler.toml` | `main` apunta ahora a `worker/index.mjs` (Worker completo). Añade binding `DB` (D1 `griegos-db`, con `migrations_dir = "worker/migrations"`) y binding `CART_KV` (KV). |
| `worker/cart.mjs` | Helpers de persistencia del carrito: clave por sesión, validación y fallback en memoria solo cuando no hay KV. |
| `scripts/seed-d1.cjs` | Genera el SQL de bootstrap desde los 5 documentos públicos actuales, por trozos para evitar `SQLITE_TOOBIG`. |
| `scripts/test-worker-cart.mjs` | Prueba local del carrito: clave por sesión, KV simulado y fallback. |
| `package.json` | Scripts `d1:seed` y `test:worker-cart`. |
| `.gitignore` | `.wrangler/` ya estaba añadido en el paso 2; no se sube el estado local. |

## Datos cargados en D1 local

| Documento | Contenido |
| --- | --- |
| `products` | **64 productos** (IDs, nombres, precios USD, imágenes, categorías, marcas). Sin cantidades de stock. |
| `config` | Configuración comercial: contactos, categorías, métodos de pago, tarifas, mensajes. |
| `programs` | 25 programas de entrenamiento. |
| `nutrition` | 5 planes de nutrición. |
| `resources` | 5 recursos de Academy. |

También se registró un evento `bootstrap` en `site_audit` con actor `bootstrap-local`.

Comprobación real: con `wrangler dev --local`, `GET /data/products.js` devolvió `window.GRIEGOS_PRODUCTS = [...]` con **64 IDs** leyendo desde D1, no desde el archivo estático.

## Formato del carrito (definido en este paso)

- Clave: `cart:<sessionId>`, con `sessionId` de 8 a 128 caracteres `[A-Za-z0-9_-]`.
- Valor: `{ "items": [{ "id", "quantity", "name", "price", "image", "category" }], "updatedAt": "ISO" }`.
- **Nunca una clave global**: dos sesiones distintas no comparten carrito (probado en `test-worker-cart.mjs`).
- Si `env.CART_KV` no existe, se usa un `Map` en memoria solo para desarrollo/pruebas. En producción sin KV el carrito no persistiría entre requests; por eso el binding es obligatorio antes de desplegar.
- La cookie de sesión y los endpoints `/api/cart` se implementan en los pasos 4 y 6.

## ⚠️ ACCIONES EN LÍNEA (las tienes que hacer tú en Cloudflare)

Te aviso aquí, como pediste. No las he ejecutado porque Wrangler no está autenticado en esta sesión.

1. **Iniciar sesión**
   ```powershell
   wrangler login
   wrangler whoami
   ```
   Confirma que es la cuenta donde quieres GRIEGOS.

2. **Crear el namespace KV** ⚠️ EN LÍNEA
   ```powershell
   wrangler kv namespace create griegos-store-cart
   ```
   Copia el `id` que te devuelva y pégalo en `wrangler.toml`, en `[[kv_namespaces]]` donde ahora dice `00000000-0000-0000-0000-000000000000`.

3. **Crear la base D1** ⚠️ EN LÍNEA
   ```powershell
   wrangler d1 create griegos-db
   ```
   Copia el `database_id` y pégalo en `wrangler.toml`, en `[[d1_databases]]`.

4. **Aplicar la migración en remoto** ⚠️ EN LÍNEA
   ```powershell
   wrangler d1 migrations apply griegos-db --remote
   ```

5. **Importar los documentos iniciales en remoto** ⚠️ EN LÍNEA (solo si la base está vacía)
   ```powershell
   node scripts/seed-d1.cjs
   wrangler d1 execute griegos-db --remote --file=tmp/seed-documents.sql
   ```
   El SQL empieza con `DELETE FROM site_documents;` y `DELETE FROM site_audit;`. **No lo ejecutes sobre una base que ya tenga datos reales del panel.**

6. **Desplegar el Worker** ⚠️ EN LÍNEA
   ```powershell
   wrangler deploy
   node scripts/check-worker-health.mjs https://griegos-api.<TU-SUBDOMINIO>.workers.dev/api/health
   ```

Nota: las variables de Cloudflare Access (`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ADMIN_EMAILS`) **no** se configuran en este paso. Sin ellas `/api/admin/*` y `/admin/*` responderán 503; eso se resuelve en el paso 5 con `wrangler secret put`.

## Verificación local ejecutada

- `node scripts/test-worker-cart.mjs` → OK (sesiones aisladas, sin clave global, fallback en memoria).
- `node scripts/seed-d1.cjs` → 5 documentos, 64 productos.
- `wrangler d1 migrations apply griegos-db --local` → migración aplicada.
- `wrangler d1 execute griegos-db --local --file=tmp/seed-documents.sql` → 24 sentencias correctas.
- Consulta D1: `products` → `json_array_length(published_json) = 64`.
- `wrangler deploy --dry-run` → bindings `env.DB` y `env.CART_KV` detectados, 19.24 KiB.
- `wrangler dev --local` → `/api/health` 200 y `/data/products.js` 200 con 64 IDs desde D1.

Si necesitas reconstruir la base local: ejecuta de nuevo los comandos de migración y seed con `--local`. El estado vive en `.wrangler/`, ignorado por Git.

## Lo que NO se hizo

- No se crearon recursos reales en Cloudflare; los IDs siguen siendo placeholders.
- No existen todavía los endpoints `/api/products`, `/api/cart` ni `/api/order` (paso 4).
- No se conectó la tienda ni el carrito del navegador a la API (paso 6).
- No se configuraron Access, CORS ni Pages.
- No se importaron cantidades de stock; la disponibilidad sigue siendo «Consultar disponibilidad».

## Siguiente paso

Paso 4: diseñar el contrato completo de la API (formatos exactos de request/response y validación de payloads), incluyendo `/api/products`, `/api/cart` y `/api/order`.
