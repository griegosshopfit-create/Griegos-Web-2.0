# PASO 10 — QA final antes de dar por listo

Fecha: 1 de diciembre de 2026.
Estado: **QA local ejecutado parcialmente**. Las pruebas que dependen de Cloudflare desplegado quedan marcadas como ⚠️ pendientes de tu ejecución.

## Qué pedía el paso 10

Del `Pasos para el backend.txt`:

> Pruebas mínimas imprescindibles antes de dar por listo. API: GET /api/products, GET/POST /api/cart, POST /api/order responden con formato esperado. KV: el carrito persiste entre requests (y entender si es global o por usuario). Frontend: carga catálogo, agrega al carrito, genera pedido/WhatsApp. Admin: login, lectura, edición, guardado en GitHub, despliegue en Pages, reflejo en tienda. Errores: probar token inválido, payload inválido, recurso no disponible y caché vieja.

## Resultados locales (ejecutados)

| Prueba | Resultado | Evidencia |
| --- | --- | --- |
| Contrato API Worker (`/api/products`, `/api/config`, `/api/cart`, `/api/order`, CORS, preflight) | **OK** | `node scripts/test-worker-api.mjs` |
| Carrito KV por sesión, sin clave global, fallback | **OK** | `node scripts/test-worker-cart.mjs` |
| Rutas/anclas estáticas | **OK** | `node scripts/audit-static-routes.cjs` |
| Catálogo 64 productos | **OK** | `node scripts/catalog-audit.cjs` |
| Compilación Worker | **OK** | `wrangler deploy --dry-run` (32.00 KiB / gzip 9.22 KiB, bindings `DB` y `CART_KV`) |
| D1 local con 64 productos | **OK** | consulta local `site_documents/products` |

## Checklist funcional

### API / KV
- [x] `GET /api/products` devuelve 64 productos con `version/publishedAt`.
- [x] `GET /api/config` devuelve config.
- [x] `GET/POST/DELETE /api/cart` usa shape `{ items: [...] }`.
- [x] Payload malo en carrito devuelve 400 claro.
- [x] Carrito aislado por sesión (`cart:<sessionId>`), no global.
- [x] `POST /api/order` valida datos y devuelve `status=pending_confirmation` + `whatsappUrl`.

### Frontend
- [x] `API_BASE` centralizado en `scripts/data-loader.js`.
- [x] Fallback local si la API no responde o responde inválido.
- [x] Evento `griegos:data-ready` sincroniza render.
- [ ] ⚠️ Prueba E2E en navegador real contra Worker desplegado (Pages + Worker).

### Admin
- [x] Admin lee/escribe por `/api/admin/*` (D1), no catálogo hardcodeado del Worker.
- [x] Errores claros para red/401/403/409/503.
- [x] Guardar borrador vs publicar diferenciados.
- [ ] ⚠️ Login Access real en Cloudflare.
- [ ] ⚠️ Editar precio, guardar, publicar, recargar sin perder cambios en remoto.
- [ ] ⚠️ Probar token/sesión inválida, conflicto de versión y caché vieja en remoto.

### Despliegue
- [ ] ⚠️ `wrangler deploy` real OK.
- [ ] ⚠️ Pages deploy Success.
- [ ] ⚠️ Incógnito + móvil/otra red.

## Errores que no se deben repetir (controlados)

- Contrato API: validado y probado; shape incorrecto da 400.
- Fuente de verdad: D1 única para edición/lectura pública; no hay catálogo hardcodeado en Worker.
- Guardado vs publicado: borrador no publica; publicar sí. En D1, no es lo mismo que GitHub/Pages.
- Caché/móvil: pendiente de prueba real en ⚠️ despliegue.
- Carrito global: descartado. Se usa `cart:<sessionId>`.

## ⚠️ Lo que necesito de ti cuando lo subas a Cloudflare

Pásame esto para cerrar la QA final remota:

1. URL del Worker (`https://...workers.dev` o dominio propio).
2. URL de Pages (`https://griegos.pages.dev` o dominio propio).
3. Confirmación de IDs reales puestos en `wrangler.toml`: D1 `database_id` y KV `id`.
4. Confirmación de que existen los secretos: `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ADMIN_EMAILS`.
5. Resultado de:
   - `node scripts/check-worker-health.mjs https://<WORKER>/api/health`
   - una captura/salida de `GET /api/products` mostrando `count: 64`
   - prueba en incógnito de tienda + carrito + checkout
   - prueba de admin: guardar borrador, publicar, recargar

Con eso te digo si queda algún hueco antes de darlo por terminado en producción.
