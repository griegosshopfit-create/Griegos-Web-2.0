# Activación del panel GRIEGOS en Cloudflare

Estado: preparación local. **No se ha creado D1, Access ni Worker en una cuenta externa.** La conexión disponible el 7 de diciembre de 2026 apunta a una cuenta distinta de la elegida por el propietario para GRIEGOS. Esta guía se ejecutará solo después de verificar la cuenta correcta.

## Arquitectura implementada

- `worker/index.mjs`: sirve `/api/admin/*` y los cinco documentos públicos; exige identidad validada para cada ruta `admin/` y cada operación administrativa.
- `worker/access.mjs`: verifica firma, emisor, audiencia, vencimiento y correo permitido del JWT de Cloudflare Access. Sin configuración responde 503; sin sesión responde 401. No hay contraseña local ni bypass de demostración.
- `worker/validate.mjs`: limita estructura y precios, conserva IDs de productos publicados, rechaza stock público no conciliado y valida contactos, redes y tarifas.
- `worker/migrations/0001_documents.sql`: documentos borrador/publicados y registro de actor, acción y fecha.
- `admin/`: editor con importación inicial única, borradores, publicación explícita, historial reciente y campos visuales para precios, destacados, contactos, redes y zonas de mensajería. El resto puede editarse como JSON sujeto a validación del servidor.

## Preparación en la cuenta correcta

1. Comprobar identidad de la conexión Cloudflare y listar los proyectos, dominios, bases D1 y políticas Access ya existentes. Reutilizar recursos GRIEGOS si existen; evitar duplicados. Confirmar qué correo(s) administrarán el sitio. La cuenta de alojamiento no se asume como única cuenta administradora.
2. Configurar una aplicación Cloudflare Access que cubra `/admin`, `/admin/*` y `/api/admin/*`, con una política que solo permita los administradores aprobados. Obtener el team domain y el AUD de esa aplicación.
3. Crear o seleccionar una base D1 para GRIEGOS y aplicar `worker/migrations/0001_documents.sql` una sola vez. Hacer copia de seguridad antes de modificar una base existente.
4. Configurar un Worker con Static Assets y enlaces `ASSETS` y `DB`. Las rutas siguientes **deben ejecutar el Worker antes del servidor de archivos**: `/admin`, `/admin/*`, `/api/*`, `/data/products.js`, `/scripts/config.js`, `/data/odyssey/programs.js`, `/data/odyssey/nutrition.js`, `/data/odyssey/resources.js`. Sin esta regla, el HTML administrativo podría servirse sin pasar por la verificación del Worker.
5. Configurar `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` y `ADMIN_EMAILS` en el entorno del Worker. No poner esos valores ni tokens privados en el código público. `ADMIN_EMAILS` es una lista separada por comas de los correos autorizados. No se ha elegido todavía esa lista definitiva.
6. Ejecutar `node scripts/build-worker-assets.cjs` para preparar un paquete temporal con páginas públicas y los tres archivos vigentes de `admin/`. El paquete es para el Worker protegido; nunca desplegarlo como sitio estático independiente. El código Worker es el punto de entrada de servidor y no se copia dentro de `admin/`.

La configuración de compilación y despliegue de Cloudflare queda pendiente de elegir y probar contra la cuenta correcta. El proyecto actual no tiene `cloudflare.config.ts` ni archivo Wrangler; no se debe lanzar un despliegue improvisado de solo recursos porque dejaría el panel fuera de la protección prevista. La [documentación de Static Assets](https://developers.cloudflare.com/workers/static-assets/binding/) explica el enlace `ASSETS` y la prioridad de rutas; la [documentación de Access para Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) explica el control de acceso, y [Cloudflare CLI](https://developers.cloudflare.com/cf/projects/) describe la construcción y despliegue actuales.

## Pruebas exigidas antes de activar

1. Sin sesión: `/admin/`, `/admin/js/control.js` y `/api/admin/documents` deben rechazar el acceso. Un correo no permitido también debe quedar fuera.
2. Con sesión autorizada: importar los cinco documentos públicos una sola vez y confirmar 64 productos con los mismos IDs, precios y «Consultar disponibilidad». No importar columnas de stock del listado provisional.
3. Editar un precio y un teléfono en borrador. Comprobar que Store y Contacto públicos **no cambian** hasta pulsar «Publicar revisión».
4. Publicar y verificar el cambio público, el mensaje de checkout, el carrito existente y el registro de actor/fecha. Rechazar versiones obsoletas, datos malformados, stock y origen externo.
5. Comprobar con móvil y escritorio todas las rutas públicas, red, consola, HTTPS, cabeceras, política de caché y URL de WhatsApp. Verificar que abrir WhatsApp no vacía el carrito ni registra una venta.
6. Publicar en el dominio final solo después de la revisión comercial y legal documentada. La página `informacion/` sigue marcada como borrador y `noindex` mientras falten datos del titular.

Las pruebas locales `node --test worker/test.mjs`, `npm run test:admin`, `npm run test:worker-assets` y `npm run test:export` cubren lógica y empaquetado, **no sustituyen** las pruebas anteriores con Cloudflare real.
