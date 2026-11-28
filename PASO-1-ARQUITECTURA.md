# PASO 1 — Arquitectura del backend GRIEGOS 2.0

Fecha: 28 de noviembre de 2026.
Estado: decisión de arquitectura. **No crea recursos en Cloudflare, no despliega y no modifica el código existente.**
Fuente: `Pasos para el backend.txt`, paso 1 («Definir la arquitectura desde el inicio»).

## 1. Decisión general

| Capa | Destino | Contenido | Responsabilidad |
| --- | --- | --- | --- |
| Web pública | Cloudflare Pages, directorio `public/` | HTML, CSS, JS de navegador, imágenes y PDF públicos | Mostrar catálogo, Odyssey y editorial. **No contiene el panel.** |
| API y panel | Cloudflare Worker (`worker/index.mjs`) | `/api/*` y `/admin/*` | Único punto de escritura y de lectura autorizada del catálogo publicado. |
| Datos publicables | Cloudflare D1 (`site_documents`, `site_audit`) | Borrador, revisión publicada e historial | **Fuente de verdad** de lo que ve el visitante. |
| Carrito | Cloudflare KV (`CART_KV`) | Carritos por sesión | Persistir carrito sin una clave global compartida. |
| Acceso al panel | Cloudflare Access + verificación JWT en el Worker | Identidad del administrador | Proteger `/admin/*` y **toda** escritura. |
| GitHub | Repositorio `griegosshopfit-create/Griegos-Web-2.0` | Código fuente y revisiones | Control de versiones. **No es la fuente de verdad del catálogo en producción.** |

**Nota sobre el txt:** los pasos 7 y 8 describen una implementación anterior donde el panel guardaba en GitHub/JSON. En este proyecto ya existe un Worker con D1, borrador/publicación y auditoría, y el panel ya llama a `/api/admin/*`. Para no repetir el error de «el admin lee de un sitio y la tienda de otro», adoptamos D1 como única fuente de edición y lectura pública. GitHub queda solo como historial del código.

### Por qué Pages y Worker separados

- Pages sirve contenido estático rápido y barato; el panel y las escrituras nunca se publican ahí (`scripts/build-public.cjs` ya excluye `admin/`).
- El Worker mantiene el panel en `/admin/*` bajo Access y resuelve las peticiones `/api/*` con el mismo origen, como ya espera `admin/js/control.js` (`fetch('/api/admin/...')`).
- La tienda cargará los datos publicados desde el Worker en tiempo de ejecución (paso 6), sin depender de un nuevo despliegue de Pages para cada cambio de precio.

## 2. Estructura de carpetas objetivo

```
Griegos-Web-2.0/
├── public/            # se generará desde el repo; es lo que se sube a Pages
├── worker/            # API + panel; se despliega con wrangler (paso 2)
│   └── migrations/    # D1: documentos y auditoría (paso 3)
├── admin/             # fuente del panel; la sirve el Worker, NO Pages
├── data/              # semilla/fallback de catálogo y bibliotecas
├── scripts/           # lógica de navegador y scripts de auditoría/build
├── styles/            # estilos públicos
├── assets/            # imágenes y PDF
└── PASO-1-ARQUITECTURA.md
```

Hoy `scripts/build-public.cjs` exporta a `tmp/public-export-*`. En un paso posterior se hará que el destino determinista sea `public/`; en este paso solo se decide la separación, no se cambia el script.

## 3. Endpoints definidos antes de integrar

Superficie acordada. Los formatos exactos de request/response se detallarán en el paso 4, no ahora.

| Método | Ruta | Uso | Acceso |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Comprobar que el Worker responde | Público |
| `GET` | `/api/products` | Catálogo publicado (solo revisión publicada) | Público |
| `GET` | `/api/config` | Configuración comercial publicada (contactos, tarifas, métodos de pago) | Público |
| `GET` | `/api/cart` | Leer el carrito de la sesión | Público, sesión |
| `POST` | `/api/cart` | Guardar/reemplazar el carrito de la sesión | Público, sesión |
| `DELETE` | `/api/cart` | Vaciar el carrito de la sesión | Público, sesión |
| `POST` | `/api/order` | Preparar la solicitud de pedido (texto/enlace de WhatsApp) | Público |
| `GET` | `/data/products.js`, `/data/odyssey/*.js`, `/scripts/config.js` | Compatibilidad temporal: el Worker también puede servir estos documentos desde D1 | Público |
| `GET` | `/api/admin/session` | Identidad del administrador | Access |
| `GET` | `/api/admin/documents` | Lista de documentos y versiones | Access |
| `GET` | `/api/admin/history` | Auditoría reciente | Access |
| `POST` | `/api/admin/bootstrap` | Importación inicial solo con D1 vacía | Access |
| `GET`, `PUT` | `/api/admin/documents/:key` | Leer/guardar borrador (`products`, `config`, `programs`, `nutrition`, `resources`) | Access |
| `POST` | `/api/admin/documents/:key/publish` | Publicar la revisión validada | Access |
| `GET` | `/admin/*` | Interfaz del panel (`noindex, nofollow`) | Access |

Regla: `/api/products` y `/api/config` leen `published_json`. Ningún endpoint público lee `draft_json`.

## 4. Fuente de verdad y reglas de datos

1. **D1 manda.** `site_documents.published_json` es la única fuente de lo que ve el visitante.
2. **El Worker no tiene catálogo hardcodeado.** Solo contiene código, validación y acceso a D1.
3. **Los archivos del repo son semilla/fallback.** `data/products.js`, `scripts/config.js` y `data/odyssey/*.js` sirven para el bootstrap inicial y como respaldo si la API no responde (paso 6). El panel **nunca** los edita.
4. **Borrador ≠ publicación.** El panel guarda en `draft_json`; solo «Publicar revisión» copia a `published_json` y registra actor/fecha en `site_audit`.
5. **IDs estables.** No se pueden retirar IDs publicados: protegen carritos y enlaces existentes (`worker/validate.mjs` ya lo valida).
6. **Sin stock publicado.** Hasta conciliar GSF1/GSF2 se muestra «Consultar disponibilidad»; no se publican cantidades ni estados por sede (`INVENTARIO-PROVISIONAL-CONCILIACION.md`).
7. **Precios en USD.** Tasas de cambio y mensajería se confirman en el checkout; no se inventan tasas.
8. **KV por sesión desde el diseño.** Clave `cart:<sessionId>` (cookie de sesión), nunca una única clave global para todos los visitantes.

## 5. Lo que NO se hace en este paso

Para avanzar sin perder el orden:

- No se crea `wrangler.toml` ni se despliega el Worker (paso 2).
- No se crean los namespaces D1/KV ni las migraciones (paso 3).
- No se definen los formatos completos de payloads ni validaciones nuevas (paso 4).
- No se configura CORS (paso 5).
- No se conecta la tienda ni el carrito a la API (paso 6).
- No se cambia `admin/`, `scripts/cart.js` ni `scripts/checkout.js`.
- No se hace commit/push ni se toca Cloudflare (paso 9).

## 6. Vista previa del despliegue (solo informativa)

Cuando lleguemos a los pasos 2 y 9, el flujo será:

- **GitHub:** el repo ya apunta a `https://github.com/griegosshopfit-create/Griegos-Web-2.0.git`. Los cambios se suben con commit + push.
- **Pages:** proyecto conectado a la rama principal, con `public/` como directorio de salida. El panel no va aquí.
- **Worker:** `worker/index.mjs` desplegado con `wrangler`, con bindings `DB` (D1), `CART_KV` (KV) y las variables de Access (`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `ADMIN_EMAILS`).
- **Access:** aplicación protegiendo `/admin/*` y validación del token dentro del Worker para cada escritura.

Los comandos exactos y las comprobaciones se harán en su paso correspondiente.
