# Activación del panel GRIEGOS en Cloudflare

Estado: preparación local. **Este trabajo no ha creado D1, Access ni Worker en una cuenta externa.** La conexión disponible el 7 de diciembre de 2026 apunta a una cuenta distinta de la elegida por el propietario para GRIEGOS. Los identificadores D1/KV de `wrangler.toml` llegaron en commits remotos y no prueban que existan en la cuenta elegida. Esta guía se ejecutará solo después de verificar la cuenta correcta.

## Arquitectura implementada

- `worker/index.mjs`: sirve `/api/admin/*`, `/api/products`, `/api/config`, carrito y solicitud pública, además de los cinco documentos públicos; exige identidad validada para cada ruta `admin/` y cada operación administrativa.
- `worker/access.mjs`: verifica firma, emisor, audiencia, vencimiento y correo permitido del JWT de Cloudflare Access. Sin configuración responde 503; sin sesión responde 401. No hay contraseña local ni bypass de demostración.
- `worker/validate.mjs`: limita estructura y precios, conserva IDs de productos publicados, rechaza stock público no conciliado y valida contactos, redes y tarifas.
- `worker/migrations/0001_documents.sql`: documentos borrador/publicados y registro de actor, acción y fecha.
- `admin/`: editor con importación inicial única, borradores, publicación explícita, historial reciente y campos visuales para precios, destacados, contactos, redes y zonas de mensajería. El resto puede editarse como JSON sujeto a validación del servidor.

## Preparación en la cuenta correcta

1. Comprobar identidad de la conexión Cloudflare y listar los proyectos, dominios, bases D1 y políticas Access ya existentes. Reutilizar recursos GRIEGOS si existen; evitar duplicados. Confirmar qué correo(s) administrarán el sitio. La cuenta de alojamiento no se asume como única cuenta administradora.
2. Configurar una aplicación Cloudflare Access que cubra `/admin`, `/admin/*` y `/api/admin/*`, con una política que solo permita los administradores aprobados. Obtener el team domain y el AUD de esa aplicación.
3. Crear o seleccionar una base D1 para GRIEGOS y aplicar `worker/migrations/0001_documents.sql` una sola vez. Hacer copia de seguridad antes de modificar una base existente.
4. Verificar que los IDs D1/KV de `wrangler.toml` pertenecen a la cuenta elegida y actualizar los enlaces si corresponde. La configuración actual sirve web y panel desde el mismo Worker con `assets.run_worker_first = true`: todas las rutas pasan primero por `worker/index.mjs`, que bloquea `/admin`, `/admin/*` y `/api/admin/*` antes de entregar recursos estáticos.
5. Configurar `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` y `ADMIN_EMAILS` en el entorno del Worker. No poner esos valores ni tokens privados en el código público. `ADMIN_EMAILS` es una lista separada por comas de los correos autorizados. No se ha elegido todavía esa lista definitiva.
6. Ejecutar `npm run worker:build` para generar `dist/worker` con las páginas públicas y los tres archivos vigentes de `admin/`. `dist/` está fuera de Git y solo se reemplaza automáticamente si tiene la marca de paquete generado. Ejecutar `wrangler deploy --dry-run` para verificar el empaquetado; una prueba local no valida los enlaces reales a D1/KV. El paquete es para el Worker protegido; nunca desplegarlo como sitio estático independiente.

La configuración Wrangler existe, pero no se ha contrastado con la cuenta correcta ni desplegado. La [documentación de Static Assets](https://developers.cloudflare.com/workers/static-assets/binding/) explica por qué `run_worker_first` debe estar activado; la [documentación de Access para Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/) describe el control de acceso. Antes del despliegue real, verificar también que el dominio público deseado sirve este mismo Worker y que la cuenta tiene las políticas Access requeridas.

## Pruebas exigidas antes de activar

1. Sin sesión: `/admin/`, `/admin/js/control.js` y `/api/admin/documents` deben rechazar el acceso. Un correo no permitido también debe quedar fuera.
2. Con sesión autorizada: importar los cinco documentos públicos una sola vez y confirmar 64 productos con los mismos IDs, precios y «Consultar disponibilidad». No importar columnas de stock del listado provisional.
3. Editar un precio y un teléfono en borrador. Comprobar que Store y Contacto públicos **no cambian** hasta pulsar «Publicar revisión».
4. Publicar y verificar el cambio público, el mensaje de checkout, el carrito existente y el registro de actor/fecha. Rechazar versiones obsoletas, datos malformados, stock y origen externo.
5. Comprobar con móvil y escritorio todas las rutas públicas, red, consola, HTTPS, cabeceras, política de caché y URL de WhatsApp. Verificar que abrir WhatsApp no vacía el carrito ni registra una venta.
6. Publicar en el dominio final solo después de la revisión comercial y legal documentada. La página `informacion/` sigue marcada como borrador y `noindex` mientras falten datos del titular.

Las pruebas locales `npm test`, `npm run test:worker-assets`, `npm run test:export` y `wrangler deploy --dry-run` cubren lógica y empaquetado, **no sustituyen** las pruebas anteriores con Cloudflare real.
