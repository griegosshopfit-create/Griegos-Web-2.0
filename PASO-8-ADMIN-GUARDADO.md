# PASO 8 — Flujo de guardado/admin

Fecha: 1 de diciembre de 2026.
Estado: **implementado para la arquitectura D1 de este proyecto**. No se hizo ninguna acción en Cloudflare.

## Qué pedía el paso 8

Del `Pasos para el backend.txt`:

> Configurar el flujo de guardado/admin con GitHub correctamente. Usar GitHub Personal Access Token clásico con scope repo para escribir vía API. Verificar credenciales ante Bad credentials: token expirado, revocado, mal copiado o tipo incorrecto (fine-grained puede fallar según configuración). Guardar con SHA del archivo: al actualizar contenido por GitHub API, leer SHA actual antes de hacer PUT. Mostrar errores claros en UI: facilita distinguir fallo de token, permisos, red o despliegue.

## Adaptación a la arquitectura GRIEGOS 2.0

Este proyecto **no guarda contenido en GitHub desde el admin**. Guarda en D1 mediante el Worker. Por eso el equivalente de los controles del txt es:

| Txt (GitHub) | GRIEGOS 2.0 (D1) |
| --- | --- |
| PAT clásico con scope repo | Cloudflare Access + `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ADMIN_EMAILS` |
| Bad credentials / token expirado | 401/403 con mensaje claro en UI; 503 si falta configuración |
| SHA del archivo antes de PUT | `expectedVersion` en PUT/publish (concurrencia optimista) |
| Guardado en GitHub vs desplegado en Pages | **Guardar borrador** (D1 draft, no público) vs **Publicar** (D1 published, público) |
| Errores claros en UI | `admin/js/control.js` distingue red, 401/403, 409, 503 y error genérico |

## Cambios realizados

Archivo: `admin/js/control.js`

- Errores de red: “No se pudo conectar con el servidor...”
- 401/403: acceso/sesión de Cloudflare Access.
- 409: conflicto de versión; recargar antes de guardar/publicar.
- 503: servicio no disponible; revisar D1/Access/variables.
- Publicación: mensaje explícito de que se publicó en D1 y que la caché/despliegue puede requerir recarga/verificación.

## Flujo real del admin

1. Login/identidad: `GET /api/admin/session` (Access).
2. Leer documentos: `GET /api/admin/documents/:key`.
3. Guardar borrador: `PUT /api/admin/documents/:key` con `{ expectedVersion, draft }`.
4. Publicar: `POST /api/admin/documents/:key/publish` con `{ expectedVersion }`.
5. Auditoría: `GET /api/admin/history`.

## ⚠️ Configuración Cloudflare requerida para que funcione

No configuré nada en línea. Para que el admin funcione en producción:

- **⚠️ Cloudflare Zero Trust Access**: proteger `/admin/*` y `/api/admin/*` en el dominio del Worker.
- **⚠️ Secretos del Worker**:
  ```powershell
  wrangler secret put ACCESS_TEAM_DOMAIN
  wrangler secret put ACCESS_AUD
  wrangler secret put ADMIN_EMAILS
  ```
- **⚠️ D1 remota** creada, migrada y con datos iniciales si la base está vacía.
- **⚠️ Desplegar Worker** después de configurar bindings/secretos.

## Prueba mínima recomendada tras despliegue

- Entrar a `/admin` con usuario autorizado.
- Editar un precio de prueba, guardar borrador, recargar y confirmar que sigue.
- Publicar, abrir la tienda en incógnito y confirmar el cambio.
- Probar usuario no autorizado → debe ser bloqueado por Access/401.
- Probar conflicto: abrir dos pestañas, guardar en una, guardar en la otra → debe mostrar conflicto de versión.
