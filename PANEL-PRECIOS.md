# Panel de precios GRIEGOS

Panel nuevo y autocontenido para cambiar precios. Vive en `admin/productos.html` y el
Worker lo sirve directamente en su propia URL (no depende de Pages ni de bindings de
assets).

## URL

```
https://griegos-web-2-0.griegoss.workers.dev/
```

También responde en `/admin`, `/admin/`, `/admin/index.html`, `/admin/productos.html`
y `/precios`. Todas muestran el mismo panel.

> El panel **no** funciona desde `*.pages.dev`: allí no existe `/api/admin/products`.
> Si se abre desde Pages, muestra una copia local de los 64 productos en modo lectura.

## Requisito único: el secreto GITHUB_TOKEN

En Cloudflare: **Workers & Pages → tu Worker → Settings → Variables and Secrets → Add**

- Tipo: **Secret**
- Nombre: `GITHUB_TOKEN`
- Valor: token de GitHub con permiso **Contents: Read and write** sobre
  `griegosshopfit-create/Griegos-Web-2.0`.

Después, **Deploy** del Worker.

## Desplegar

1. Subir el commit a `main` (GitHub Desktop → **Push origin**).
2. Cloudflare compila y despliega el Worker (Workers Builds) o, si no está conectado,
   usar **Deployments → Deploy** del último commit en el dashboard.
3. Abrir la URL y comprobar `/api/health`.

## Verificar en 10 segundos

1. `https://griegos-web-2-0.griegoss.workers.dev/api/health`
   Debe responder `{"status":"ok",...,"githubToken":true}`.
2. `https://griegos-web-2-0.griegoss.workers.dev/api/admin/diag`
   Debe responder `{"ok":true,"count":64,...}`.

Si el primero da 404, el Worker desplegado no tiene este código.
Si el segundo dice `Falta el secreto GITHUB_TOKEN`, el secreto no está en ese Worker.

## Flujo

1. Abrir el panel.
2. Editar el precio de un producto.
3. Pulsar **Guardar en GitHub**.
4. El Worker lee `data/products.js`, reemplaza el arreglo y hace un commit en `main`.
5. Cloudflare Pages detecta el commit y republica la tienda (1–2 minutos).
6. El panel muestra el enlace al commit para comprobarlo.

El panel conserva acentos y guiones largos (UTF-8), valida precios y detecta ids
duplicados antes de escribir.

## Mantenimiento

El Worker sirve una copia incrustada del panel. Cada vez que se edite
`admin/productos.html` hay que regenerar la copia:

```powershell
node scripts/embed-admin.cjs
```

El script valida que el JavaScript del panel sea sintácticamente correcto, que el HTML
sea UTF-8 y que la copia local de productos tenga los 64 artículos.

Pruebas:

```powershell
node --test worker/test-admin-panel.mjs
```

## Si el navegador dice «no se puede acceder al sitio»

Eso ocurre antes de que el panel cargue: es DNS/red, no el panel. Comprueba:

- Que la URL sea exactamente la del Worker (`workers.dev`), sin `/admin` duplicado.
- Que el Worker siga desplegado y activo en Cloudflare.
- Que la red no bloquee `*.workers.dev` (probar con datos móviles).
