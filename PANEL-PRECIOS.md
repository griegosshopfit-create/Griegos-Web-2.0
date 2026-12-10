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

## Secretos del Worker

En Cloudflare: **Workers & Pages → tu Worker → Settings → Variables and Secrets → Add**

| Nombre | Tipo | Valor |
| --- | --- | --- |
| `GITHUB_TOKEN` | Secret | token de GitHub con **Contents: Read and write** sobre `griegosshopfit-create/Griegos-Web-2.0` |
| `ADMIN_KEY` | Secret | clave larga para entrar al panel (ver más abajo) |

Después, **Deploy** del Worker. Sin `GITHUB_TOKEN` el panel no puede leer ni guardar.
Sin `ADMIN_KEY` funciona, pero avisa de que está abierto.

## Proteger el panel con clave (recomendado)

Sin clave, cualquiera que tenga la URL puede cambiar precios. Para cerrarlo:

1. Cloudflare → Workers & Pages → tu Worker → Settings → Variables and Secrets → Add.
2. Tipo **Secret**, nombre `ADMIN_KEY`, valor: una clave larga (40 caracteres aleatorios).
3. **Deploy**.
4. Abre el panel: pedirá la clave. Se guarda solo en esa pestaña y el botón **Salir** la borra.
5. `/api/health` debe mostrar `"adminKey":true`.

El `GITHUB_TOKEN` no sirve como clave del panel y no debe escribirse nunca en el
navegador. La clave se compara en el Worker con SHA-256, no viaja en el HTML.

## Desplegar

1. Subir el commit a `main` (GitHub Desktop → **Push origin**).
2. Cloudflare compila y despliega el Worker (Workers Builds) o, si no está conectado,
   usar **Deployments → Deploy** del último commit en el dashboard.
3. Abrir la URL y comprobar `/api/health`.

## Verificar en 10 segundos

1. `https://griegos-web-2-0.griegoss.workers.dev/api/health`
   Debe responder `{"status":"ok",...,"githubToken":true,"adminKey":true}`.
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
node scripts/embed-admin.cjs --check
node scripts/test-panel-flow.cjs
node --test worker/test-admin-panel.mjs
```

## Si el navegador dice «no se puede acceder al sitio»

Eso ocurre antes de que el panel cargue: es DNS/red, no el panel. Comprueba:

- Que la URL sea exactamente la del Worker (`workers.dev`), sin `/admin` duplicado.
- Que el Worker siga desplegado y activo en Cloudflare.
- Que la red no bloquee `*.workers.dev` (probar con datos móviles).
