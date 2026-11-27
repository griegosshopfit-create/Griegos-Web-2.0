# GRIEGOS ADMIN · decisión de arquitectura antes de conectar datos

Fecha: 26 de noviembre de 2026. Documento de preparación local; no crea recursos externos ni publica el panel.

## Estado comprobado

- La copia local no contiene configuración `wrangler.*` ni un backend administrativo. `admin/index.html` se presenta como demostración; `admin/js/products.js` usa seis productos y existencias ficticios, con cambios temporales en memoria.
- El catálogo público usa 64 IDs existentes en `data/products.js`. La web pública se exporta sin `admin/`.
- La cuenta Cloudflare conectada tiene cinco Workers y un proyecto Pages, ninguno llamado GRIEGOS. No tiene bases D1. Esto no prueba que GRIEGOS no exista en otra cuenta o proveedor.

## Arquitectura recomendada si esta cuenta alojará GRIEGOS

1. **Worker con Static Assets:** sirve la web y expone `/api/*` en el mismo origen. Mantiene las rutas públicas existentes.
2. **D1:** guarda productos, versiones borrador/publicada y un registro auditable. El ID actual del producto será la clave; ninguna importación debe alterar precios o crear existencias. La primera importación se compara contra los 64 registros actuales antes de activarse.
3. **Cloudflare Access + validación del token en el Worker:** protege `/admin/*` y **cada** operación de escritura. La interfaz existente no debe publicarse ni volverse funcional hasta que este control esté probado.
4. **R2 solo cuando se habiliten cargas desde el panel:** las imágenes y PDF existentes pueden seguir como recursos estáticos. Al agregar cargas, D1 guardará metadatos y R2 el archivo, con tipos y tamaños permitidos.
5. **Publicación explícita:** guardar borrador, validar, publicar revisión y registrar actor/fecha. `GET /api/catalog` solo lee la revisión publicada; una escritura en borrador no modifica la tienda. La actualización pública se comprueba sin editar HTML ni desplegar de nuevo.

## Primer bloque implementable

- Definir migraciones D1 para productos, revisiones y auditoría; inventario y pedidos quedan en tablas separadas para evitar cantidades ficticias.
- Crear API de lectura pública del catálogo y API administrativa de borradores/publicación con validación en servidor.
- Sustituir los seis datos de demostración del panel por un estado vacío real y una lectura autorizada. No importar inventario desde Excel sin reconciliación por sede GSF1/GSF2.
- Probar localmente autenticación denegada, cambios en borrador, publicación, rollback y lectura pública con los 64 IDs intactos.

## Decisión necesaria antes de conectar servicios

Confirmar si la cuenta Cloudflare conectada es el destino de GRIEGOS y si se autoriza crear recursos de prueba en ella. La elección puede afectar facturación, permisos y la ubicación de datos. Si el hosting real es otro, se adapta el diseño antes de crear D1 o configurar autenticación.

Referencias oficiales: [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/), [precios Workers](https://developers.cloudflare.com/workers/platform/pricing/), [precios D1](https://developers.cloudflare.com/d1/platform/pricing/), [precios R2](https://developers.cloudflare.com/r2/pricing/), [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/applications/configure-apps/self-hosted-apps/).
