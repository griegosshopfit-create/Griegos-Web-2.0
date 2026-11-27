# GRIEGOS WEB 2.0 · QA de fase 1.5

Fecha: 25 de noviembre de 2026. Pruebas locales; sin commit, push, despliegue ni mensajes WhatsApp reales.

## A. Entorno de pruebas

- `EACCES` se reprodujo al enlazar o consultar puertos de `127.0.0.1` dentro del sandbox. Un servidor mínimo y la consulta HTTP devolvieron 200 al ejecutarlos fuera de esa restricción. No se encontró un puerto ocupado; no se cambiaron permisos globales.
- `scripts/dev-server.cjs` enlaza solo `127.0.0.1` y acepta puerto efímero (`0`), cuyo valor real muestra en consola.
- Playwright y su Chromium se instalaron y declararon en `package.json` y `package-lock.json`. Las pruebas usan HTTP local y no dependen de Edge ni de `file://`.

## B. Visual y accesibilidad

- Revisados 360, 390, 768, 1024 y 1440 px con Chromium. No hubo desbordamiento horizontal ni errores HTTP locales en Inicio, Store, checkout y Odyssey.
- El hero original permanece. Los seis portales usan los WebP individuales y los iconos SVG del paquete `GRIEGOS-PORTALES-RECURSOS.zip`; fotos, títulos, iconos, bordes y CTA son independientes. En escritorio son tarjetas horizontales; en móvil, Store y Odyssey ocupan dos columnas de tres tarjetas. Los efectos de zoom, flecha y borde ocurren solo al interactuar. Se conservaron los seis destinos originales.
- Menú móvil, enlace de salto por teclado, foco visible de portales, aparición al desplazarse y preferencia de movimiento reducido aprobados. Los controles de movimiento se ocultan cuando se pausa.
- Evidencias: `tmp/qa-2026-11-26/portals-390.png`, `portals-1440.png`, `store-product-390.png`, `odyssey-card-390.png` y capturas de Inicio, Store, checkout y Odyssey en los cinco anchos.

## C. Store

- 64 productos con IDs únicos, precio USD e imagen; disponibilidad explícita «por confirmar». No se crearon referencias ni existencias.
- Categorías, subcategorías, búsqueda, ordenación y estado vacío de ropa deportiva aprobados.
- Carrito: añadir, aumentar, reducir, quitar, persistencia tras recargar y resumen aprobados.
- Checkout: seis métodos de pago, recogida gratuita, domicilio, zona fuera de tarifa, Guanabo a 1,75 USD con subtotal de 100 USD y envío gratuito con 125 USD aprobados. El umbral es estrictamente **mayor que 100 USD**.
- La URL y el texto WhatsApp se verificaron con `window.open` interceptado. No se envió ningún mensaje ni se confirmó pedido.

## D. Odyssey

- 25 programas, cinco recursos de Academy y cinco de nutrición. Filtros, 35 fichas, portadas y descargas HTTP 200 aprobados.
- 35 PDF (101 páginas) con texto extraíble y portada renderizada; 35 portadas de 1200×900 y 35 variantes móviles de 600×450. El registro separado está en `ODYSSEY-DOCUMENTOS-PENDIENTES.md`.
- Las 12 calculadoras producen resultados en navegador; entradas fuera de límites generan errores. Se comprobaron operaciones representativas de IMC, Mifflin–St Jeor, Epley, energía, ritmo y tiempo. Ninguna fórmula cambió.
- Una referencia errónea de Epley apuntaba a un informe clínico ajeno; se corrigió a un estudio sobre validación de ecuaciones 1RM.
- Nueve URLs externas de fuentes se revisaron: seis abrieron contenido verificable; una ficha de PubMed y dos páginas de PMC limitaron la lectura automatizada. Su destino se identificó por búsqueda, pero su apertura completa queda pendiente de comprobación manual.

## E. Seguridad y exportación

- `npm test`: pasó. Auditoría estática: 22 HTML, 11 CSS, 597 referencias y 64 productos.
- HTTP: 227 rutas/recursos devolvieron 200; cuatro rutas inexistentes o restringidas devolvieron 404.
- Sintaxis: 37 archivos JavaScript correctos. `git diff --check`: sin errores. Consola de las rutas funcionales: sin excepciones.
- `npm run test:visual`: pasó cinco anchos. `npm run test:export`: 276 archivos públicos, 21,51 MiB; incluye PDF/portadas y excluye `admin/`, `.git`, temporales, secretos por nombre, generadores y pruebas internas.
- Búsqueda de patrones de clave privada, contraseña y API key en el paquete público: sin coincidencias. Esta revisión no es una auditoría de seguridad externa.

## Archivos intervenidos en esta fase

- Entorno y pruebas: `.gitignore`, `package.json`, `package-lock.json`, `scripts/dev-server.cjs`, `scripts/check-local-routes.cjs`, `scripts/test-store-checkout.cjs`, `scripts/test-store-functional.cjs`, `scripts/test-odyssey-sport.cjs`, `scripts/test-odyssey-calculators.cjs`, `scripts/test-visual.cjs`, `scripts/test-public-export.cjs`.
- Interfaz y documentos: `styles/home.css`, `styles/store.css`, `styles/odyssey-atmosphere.css`, `scripts/home-motion.js`, `scripts/store-motion.js`, `scripts/odyssey/motion.js`, `scripts/odyssey/main.js`, `data/odyssey/calculators.js`, `scripts/audit-odyssey-assets.cjs`.
- Generación y exportación: `scripts/generate_odyssey_covers.py`, `scripts/generate_academy_pdfs.py`, `scripts/review-odyssey-pdfs.py`, `scripts/build-public.cjs`, `assets/academy/covers/` (70 imágenes), `assets/academy/pdfs/` (35 PDF), este informe y `ODYSSEY-DOCUMENTOS-PENDIENTES.md`.

## Pendientes para la fase administrativa y publicación

- Confirmar con GRIEGOS precios, disponibilidad real, tarifas, sedes, medios de pago y tipo de cambio vigente. No hay inventario ni ventas verificados.
- Revisar editorialmente los 35 PDF y sus fuentes con un profesional competente antes de publicarlos como material educativo definitivo.
- La integración real de WhatsApp, operaciones de pago, logística y backend administrativo no se probó por alcance. Las pruebas locales no bastan para declarar producción.
- Comprobar manualmente la apertura de las tres fuentes externas limitadas por controles antibot antes de publicar.

## Repetición

`npm ci`, `npx playwright install chromium`, `npm test`, `npm run test:visual`, `npm run test:export`. Las pruebas con navegador/HTTP requieren que el entorno permita el enlace local en `127.0.0.1`.
