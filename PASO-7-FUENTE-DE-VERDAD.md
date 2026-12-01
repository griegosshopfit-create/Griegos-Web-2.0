# PASO 7 — Fuente de edición vs. fuente de lectura pública

Fecha: 1 de diciembre de 2026.
Estado: **verificado en la arquitectura actual**. No se requiere despliegue ni acciones en Cloudflare para este paso.

## Qué pedía el paso 7

Del `Pasos para el backend.txt`:

> Separar “fuente de edición” de “fuente de lectura pública”. Admin debe leer la fuente de verdad donde se guardan los cambios (en nuestro caso, GitHub/JSON del repo), no un catálogo hardcodeado del Worker. Lección importante: el admin “perdía” cambios porque recargaba desde el Worker viejo; se corrigió priorizando GitHub al editar. Evitar duplicidad: si el Worker tiene catálogo hardcodeado y el sitio usa JSON, se desincronizan. Ideal: una sola fuente o sincronización clara.

## Decisión aplicada en este proyecto

En GRIEGOS 2.0 la **fuente de verdad es D1** (`site_documents.published_json` / `draft_json`), no GitHub/JSON en producción. El panel ya existe y ya usa `/api/admin/*`; por eso no se adoptó el flujo antiguo de guardar en GitHub para contenido.

| Capa | Fuente | Notas |
| --- | --- | --- |
| **Edición (admin)** | D1 vía `/api/admin/documents/:key` | Lee borrador/publicado, guarda con `expectedVersion`, publica con auditoría. |
| **Lectura pública** | D1 vía `/api/products`, `/api/config`, `/data/products.js`, `/data/odyssey/*.js`, `/scripts/config.js` | El Worker sirve desde `published_json`. |
| **Frontend** | API primero cuando hay `API_BASE`/local Worker; fallback a archivos estáticos locales | `scripts/data-loader.js` no pisa datos válidos con respuestas malas. |
| **Repo GitHub** | Código y semilla/fallback | `data/products.js`, `scripts/config.js`, `data/odyssey/*.js` son baseline/semilla, no la fuente viva de producción. |

## Auditoría realizada

- `worker/index.mjs` **no** contiene catálogo hardcodeado de productos; lee D1 con `publishedDocument()` y consultas SQL.
- `worker/validate.mjs` solo define el contrato/validación y rutas públicas de documentos.
- `admin/js/control.js` carga/guarda/publica vía `/api/admin/*` (D1). El bootstrap usa globals locales solo para importar en una **base vacía**.
- La web pública no lee del admin; lee de endpoints públicos/D1.

## Resultado

No hay duplicidad activa tipo “Worker hardcodeado vs JSON del repo” en la ruta de producción. La regla operativa es:

> **Editar en admin → guardar borrador en D1 → publicar en D1 → la web pública lee la revisión publicada.**

## ⚠️ Nota de operación

- Si editas los archivos `data/products.js` o `scripts/config.js` en el repo, eso **no** actualiza la D1 de producción. Para producción, usa el panel admin o un seed controlado en una base vacía.
- ⚠️ No ejecutar el seed remoto sobre una base con datos reales del panel.
