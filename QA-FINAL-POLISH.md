# GRIEGOS WEB 2.0 · auditoría y preparación para producción

## Fase 0 · estado inicial (26 de noviembre de 2026)

- Raíz real: este directorio, con `index.html`, `store/`, `academy/` y `pages/odyssey/`. Sitio estático en HTML, CSS y JavaScript sin framework; `package.json` solo declara Playwright para pruebas.
- Git: rama `main`, con numerosas modificaciones y archivos sin seguimiento anteriores a este trabajo. No se restauraron ni sobrescribieron. El archivo `assets/banners/portada.hero.png` figura eliminado previamente; el hero actual utiliza otros recursos.
- Fuente pública: `data/products.js` (64 referencias, precio USD e ID), `scripts/config.js` (contactos, dos sedes, métodos de pago y tarifas), `data/odyssey/` (25 programas, 5 guías de nutrición, 5 recursos Academy y 12 calculadoras). `admin/` contiene una demostración con datos ficticios, excluida de la exportación pública.
- Rutas: inicio, Store, checkout, información comercial, contacto, nosotros, califícanos, alias `academy/` y siete páginas `pages/odyssey/`. Los scripts de navegación y UI están en `scripts/`; los estilos en `styles/`; imágenes en `assets/`.
- Pruebas iniciales: `npm test` pasó fuera del sandbox. Comprobó 22 HTML, 11 CSS, 599 referencias locales, 225 rutas HTTP, 64 productos, 35 recursos Odyssey, carrito/checkout y 12 calculadoras. Dentro del sandbox el enlace HTTP local dio `EACCES`; es una restricción del entorno, no un error de la web.

## Hallazgos y criterios de aceptación

1. **Bloqueo comercial:** precios, existencias, tarifas, contactos y medios de pago del archivo local requieren confirmación del propietario antes de producción. El estado `por_confirmar` evita atribuir stock real. Criterio: no declarar compra confirmada ni cantidad disponible sin fuente administrada.
2. **Carrito:** el vaciado completo no solicita confirmación; el límite de unidades solo puede aplicarse cuando exista inventario fiable. Criterio: confirmar vaciado, conservar variantes por ID y persistencia entre páginas.
3. **Checkout:** funciona, pero usa un estilo aislado y carece de copia de la solicitud. Criterio: identidad Store, validación clara en español, resumen correcto y mismo texto para WhatsApp y portapapeles.
4. **Catálogo:** los productos son referencias separadas; no hay fichas individuales ni fuente de inventario por sede. Criterio: ficha dinámica reutilizando catálogo y sin inventar datos.
5. **Odyssey:** `pages/odyssey/entrenamientos.html` anuncia tres programas mientras los datos contienen 25; nutrición anuncia tres y contiene cinco. El generador `scripts/build-odyssey-pages.cjs` contiene plantillas antiguas y puede sobrescribir páginas actuales si se ejecuta. Criterio: contadores desde los datos y generador corregido o retirado tras comparar salidas.
6. **Marca:** Inicio y Store aún llaman “Academy” a la división educativa que desemboca en Odyssey. Criterio: aclarar nombres visibles preservando rutas públicas existentes.
7. **Legal y administración:** `informacion/` se identifica como borrador; `admin/` es demostración, no backend autenticado. Criterio: mantener ambos fuera de toda afirmación de cumplimiento o gestión real.

## Alcance de la revisión visual

Las capturas previas conservadas en `tmp/qa-2026-11-26/` muestran inicio, Store, checkout y Odyssey. Las capturas aportadas por el propietario en esta conversación documentan objetivos visuales, no el estado ejecutado. La comparación final debe usar nuevas capturas locales y mantener el hero y las fotografías aprobadas.

## Fases 1–4 · cambios ejecutados

- Tokens de capas y ancho de lectura añadidos al sistema CSS existente. Checkout ahora importa `main.css`, usa la tipografía de titulares y acentos de Store y conserva textos legibles en los campos. El carrito pide confirmación antes de vaciar todos los productos y anuncia mejor el botón «Eliminar» a lectores de pantalla.
- El checkout valida campos obligatorios en español, desactiva dirección para recogida y construye un único texto para WhatsApp y «Copiar solicitud». Incluye ID de referencia, cantidades, precios, subtotal, mensajería, total estimado, comprador, modalidad/sede o dirección y método de pago. Abrir WhatsApp no vacía el carrito ni confirma la venta.
- La ficha `store/producto.html` se genera dinámicamente desde `data/products.js`, con foto, marca, nombre, descripción, precio, disponibilidad, variantes explícitas y referencias relacionadas. Se agruparon solo las cuatro almohadillas para barra identificadas como el mismo modelo; cada color conserva su ID, imagen y precio. El enlace «Ver detalles» sale de las tarjetas existentes.
- La portada conserva el hero y seis portales, añade una barra de confianza, tres destacados obtenidos de `featured` en el catálogo y FAQ sin testimonios ni métricas inventadas. La categoría de ropa explica que aún no tiene referencias. El control de movimiento ahora puede reanudarse tras la pausa.

## Fases 5–8 · cambios y límites

- Odyssey usa superficies grafito y negro mineral con acento oro antiguo menos dominante. Los cuatro portales ya utilizaban fotografías editoriales, por lo que se conservaron. El selector de nutrición/Academy ahora se llena con las categorías realmente publicadas; el contador se deriva de la lista filtrada. Se retiraron las cifras fijas contradictorias de introducciones y plantillas de mantenimiento.
- Las 25 portadas de programas actuales siguen siendo similares y azules. Se documentaron cinco familias opcionales en `RECURSOS-VISUALES-PENDIENTES.md`; ninguna URL o imagen inexistente se insertó. No se cambiaron fórmulas deportivas ni se creó almacenamiento de datos corporales.
- La arquitectura de administración ya está propuesta en `ADMIN-FASE-2-ARQUITECTURA.md`. El panel `admin/` sigue siendo demostración con datos ficticios y se excluye de la exportación pública. No se creó backend ni autenticación aparente.
- `informacion/index.html` continúa como borrador legal/comercial y conserva `noindex`; el checkout y la ficha dinámica también usan `noindex` mientras no exista una estrategia SEO y dominio aprobados. No se añadieron datos estructurados de precios, stock ni opiniones. La exportación auditada excluye `admin/`, generadores y archivos privados por nombre.

## Fase 9 · pruebas de aceptación

| Comprobación | Resultado |
| --- | --- |
| `npm test` | Correcto: 23 HTML, 12 CSS, 618 referencias locales; 227 recursos/rutas HTTP; 64 productos; 35 recursos Odyssey; 12 calculadoras; carrito, checkout, filtros, fichas y PDF. |
| `npm run test:polish` | Correcto: ficha dinámica, 4 variantes de almohadilla, persistencia, cancelación/confirmación del vaciado, copia de la solicitud, validación y filtro de nutrición. |
| `npm run test:visual` | Correcto en 320, 360, 375, 390, 430, 768, 1024, 1440 y 1920 px: cero desbordamientos y errores HTTP locales en páginas comprobadas. Capturas en `tmp/qa-final-2026-11-26/`. |
| `npm run test:export` | Correcto: 295 archivos públicos, 35 PDF y 70 portadas; `admin/` y archivos privados excluidos. |
| Comparación visual | Antes: `tmp/qa-2026-11-26/checkout-390.png`, `home-390.png` y `odyssey-card-390.png`; después: equivalentes en `tmp/qa-final-2026-11-26/`, más `product-detail-390.png`. Checkout gana identidad Store; inicio gana destacados/FAQ; Odyssey reduce el marrón. |
| Sin verificar | Envío/recepción reales por WhatsApp Web, escritorio y móvil; calidad de red limitada y Core Web Vitals en dispositivos reales; auditoría externa de seguridad y accesibilidad; lectura editorial/profesional de 35 PDF. |

## Fase 10 · bloqueos y decisiones del propietario

### Archivos de esta intervención

- Creados: `QA-FINAL-POLISH.md`, `RECURSOS-VISUALES-PENDIENTES.md`, `store/producto.html`, `scripts/product-detail.js`, `scripts/home-featured.js`, `scripts/test-final-polish.cjs`, `styles/product-detail.css`.
- Actualizados: `index.html`, `store/index.html`, `store/checkout.html`, `data/products.js`, `scripts/products.js`, `scripts/cart.js`, `scripts/checkout.js`, `scripts/odyssey/resources-ui.js`, `scripts/home-motion.js`, `scripts/store-motion.js`, `scripts/odyssey/motion.js`, `scripts/build-odyssey-pages.cjs`, `scripts/catalog-audit.cjs`, `scripts/test-visual.cjs`, `package.json`, `styles/main.css`, `styles/home.css`, `styles/checkout.css`, `styles/odyssey-atmosphere.css`, `pages/odyssey/entrenamientos.html`, `pages/odyssey/nutricion.html`, `academy/training/index.html`, `academy/planes/index.html`, `academy/nutrition/index.html`.

**No está lista para producción.** Antes de publicar hay que confirmar los 64 precios, disponibilidad por sede, tarifas y cobertura, teléfonos de destino, métodos de pago y condiciones de cambio; aprobar textos de privacidad y condiciones comerciales; revisar recursos deportivos y fuentes; y decidir hosting/dominio y backend administrativo. La compra sigue siendo una solicitud sujeta a confirmación. No existe inventario sincronizado ni procesamiento de pagos.

La arquitectura visible propuesta es GRIEGOS → Store y Odyssey → Calculadoras, Entrenamientos, Nutrición y Academy. Se cambiaron etiquetas visibles de acceso, manteniendo las rutas `academy/` como alias existentes. Aprobar cualquier cambio de URL pública antes de ejecutarlo. No ejecutar `scripts/build-odyssey-pages.cjs` sin comparar sus salidas: mantiene plantillas antiguas y podría sustituir páginas con mejoras actuales.

## Despliegue y mantenimiento (sin ejecutar)

1. Confirmar datos comerciales, textos legales, derechos de imagen y contenido educativo; resolver los bloqueos anteriores.
2. Ejecutar `npm ci`, `npx playwright install chromium`, `npm test`, `npm run test:visual` y `npm run test:export` en un entorno con localhost. Revisar las capturas y la carpeta de exportación informada por el último comando.
3. Definir hosting y dominio. Configurar HTTPS, cabeceras de seguridad, caché/compresión y rutas de error según ese proveedor; validar sitio exportado en un entorno privado antes de cualquier despliegue público. Entonces definir canónicas, sitemap y robots del dominio real.
4. Mantener `data/products.js` como fuente pública hasta que un backend autenticado sustituya su publicación. Actualizar por ID sin inventar stock; probar carrito, precios y tarifas después de cada cambio. Mantener `admin/` fuera de exportaciones hasta contar con acceso y validación de escritura en servidor.

## Actualización · 27 de noviembre de 2026

Esta sección registra la iteración de análisis, consulta, ejecución y comprobación posterior al informe anterior. Las cifras de pruebas de esta sección sustituyen a las del 26 de noviembre cuando difieran.

### Análisis y consulta resuelta

- El propietario aclaró el listado provisional: nombre, peso, precio, stock total, Este y Oeste. Decidió publicar solo «Consultar disponibilidad» hasta activar el panel. La conciliación y las excepciones están en `INVENTARIO-PROVISIONAL-CONCILIACION.md`.
- Se detectaron enlaces «Ver detalles» y flechas repetidas, una página de contacto genérica y zonas de mensajería agrupadas pese a compartir solo la tarifa. Se preservaron el logo, las portadas, las fotografías y la separación azul Store / dorado Odyssey.
- El propietario pidió teléfono de contacto o de quien recibe, retirar «Califícanos», incorporar Facebook e Instagram y separar cada zona en el formulario. No se encontró una URL pública inequívoca para la página de Facebook a partir del nombre facilitado.

### Ejecución

- Se incorporaron 19 precios USD con correspondencia clara al catálogo de 64 productos; no se trasladaron cantidades ni se atribuyó stock por sede. Las correspondencias ambiguas permanecen pendientes.
- Las tarjetas de producto ahora abren la ficha desde foto y nombre; el botón principal prepara la solicitud. Se retiró el texto redundante «Ver detalles» y las flechas de texto repetidas. El enlace desde la ficha vuelve al carrito abierto.
- El checkout exige un teléfono válido de 8 a 15 dígitos, admite el número de quien recibe y lo incluye en el mensaje de WhatsApp y en «Copiar solicitud».
- Contacto usa tres tarjetas de acción con botones de alto contraste, texto en negrita y destinos de WhatsApp ya configurados. Incluye iconos propios para Facebook e Instagram. Facebook abre una búsqueda por el nombre facilitado; Instagram usa la URL construida con `@griegosshop`. La titularidad y accesibilidad externa de ambos perfiles no se pudo confirmar.
- «Califícanos» desaparece de la navegación y de la exportación pública. El archivo local se conserva para no destruir trabajo previo. El alias público `academy/` mantiene su ruta y muestra Odyssey como división educativa.
- Las tarifas agrupadas de Virgen del Camino, San Miguel, Cotorro, Luyanó, Lawton y Víbora se separaron en `scripts/config.js` sin alterar sus importes. Los selectores de checkout se generan de esa única fuente.
- Se corrigió un carácter suelto al final de la página de nutrición.

### Comprobación e iteración

| Prueba final | Resultado |
| --- | --- |
| `npm test` | Correcto: 23 HTML, 12 CSS, 612 referencias locales, 226 rutas/recursos HTTP, 64 productos, 35 recursos Odyssey, 12 calculadoras y flujo Store/checkout. |
| `npm run test:visual` | Correcto en 320, 360, 375, 390, 430, 768, 1024, 1440 y 1920 px para inicio, Store, checkout y Odyssey; sin desbordamientos ni errores detectados. |
| Barrido visual | 28 capturas posteriores de 14 rutas en 390 y 1440 px; sin desbordamientos ni errores HTTP locales. Contacto se comprobó también a 320 px en navegador. |
| `npm run test:export` | 294 archivos públicos; 35 PDF y 70 portadas. Excluye `admin/`, `calificanos/` y archivos privados. |
| Municipios separados | Seis opciones independientes presentes una sola vez; tarifas Este 5.00 USD y Oeste 3.75 USD verificadas en la calculadora. |
| `git diff --check` | Se retiraron dos líneas con espacios finales; las advertencias de conversión CRLF/LF no representan errores de contenido. |

Comparación visual local: `tmp/qa-design-before-2026-11-27/contacto-390.png` y `tmp/qa-design-after-2026-11-27/contacto-390.png`; equivalentes a 1440 px y capturas de inicio, Store, ficha, checkout, Odyssey, calculadoras, entrenamientos, nutrición, Academy, Nosotros e Información. Se inspeccionaron las superficies principales y se corrigieron las flechas sobrantes de Contacto y el carácter final de Nutrición.

Archivos principales de esta iteración: `contacto/index.html`, `styles/ecosystem.css`, `store/checkout.html`, `scripts/checkout.js`, `scripts/config.js`, `data/products.js`, `scripts/products.js`, `scripts/cart.js`, `scripts/build-public.cjs`, `scripts/test-commercial-rules.cjs`, `scripts/test-store-checkout.cjs`, `scripts/test-final-polish.cjs`, rutas de navegación y este informe. Capturas y manifiesto del inventario son nuevos artefactos locales.

### Pendiente para producción

El flujo comercial y la navegación principal se verificaron localmente, pero **la web aún no se declara lista para producción**. El panel `admin/` sigue siendo una demostración sin backend ni autenticación; faltan conciliación de inventario y precios ambiguos, confirmación de vigencia de tarifas y métodos de pago, revisión/aceptación de textos legales, dominio y hosting reales, URL directa de Facebook, comprobación de titularidad de Instagram y prueba de recepción real de WhatsApp. Tampoco se verificaron Core Web Vitals con red limitada, auditoría externa de seguridad/accesibilidad ni revisión profesional de todos los contenidos deportivos y PDF. No se realizó despliegue público.
