# PASO 2 — Crear y desplegar el Worker correctamente

Fecha: 28 de noviembre de 2026.
Estado: **preparado y verificado en local; no desplegado.** Wrangler indicó `You are not authenticated`, así que el despliegue real queda pendiente de tu login.

## Archivos creados o modificados

| Archivo | Cambio |
| --- | --- |
| `wrangler.toml` | Configuración del Worker: `name = "griegos-api"`, `main = "worker/health.mjs"`, `compatibility_date = "2026-11-20"`. Sin bindings ni secretos. |
| `worker/health.mjs` | Worker mínimo: responde `/api/health` y 404 para todo lo demás. |
| `scripts/check-worker-health.mjs` | Verifica el handler en local o una URL pública desplegada. |
| `package.json` | Scripts `worker:dev`, `worker:deploy` y `worker:health`. |
| `.gitignore` | Se añadió `.wrangler/` para no subir el estado temporal de `wrangler dev`. |

## Verificación realizada

1. `wrangler deploy --dry-run --outdir …` → correcto, `0.80 KiB`, `No bindings found`.
2. `node scripts/check-worker-health.mjs` → `OK local: HTTP 200 · {"status":"ok","worker":"griegos-api","phase":2}`.
3. `wrangler dev --local --ip 127.0.0.1 --port 8787` + peticiones HTTP reales:
   - `GET /api/health` → `200 OK` con JSON y cabeceras `no-store` / `nosniff`.
   - `GET /no-existe` → `404 Not Found` con JSON.

### Conflicto de configuración detectado y corregido

Con `compatibility_date = "2026-11-28"` el servidor local fallaba:

> This Worker requires compatibility date "2026-11-28", but the newest date supported by this server binary is "2026-11-20".

Se ajustó a `2026-11-20`, la fecha máxima admitida por el binario de Wrangler 4.162.0 instalado. Esto es exactamente el tipo de fallo de configuración que el paso 2 pide revisar antes de desplegar.

## Cómo desplegarlo (cuando inicies sesión)

Desde la carpeta `C:\Users\tuane\OneDrive\Documentos\Griegos 2.0\Griegos-Web-2.0`:

```powershell
wrangler login
wrangler whoami
wrangler deploy
```

Wrangler mostrará la URL pública, con este formato:

```text
https://griegos-api.<TU-SUBDOMINIO>.workers.dev
```

**No basta con que diga «deploy exitoso».** Comprueba la URL pública:

```powershell
node scripts/check-worker-health.mjs https://griegos-api.<TU-SUBDOMINIO>.workers.dev/api/health
curl.exe -i https://griegos-api.<TU-SUBDOMINIO>.workers.dev/api/health
```

Y ábrela también en incógnito y desde el móvil, como indica el txt del paso 2.

Notas:

- En esta máquina Wrangler está en `C:\Users\tuane\AppData\Roaming\npm\wrangler.cmd` si el comando `wrangler` no está en el PATH.
- Si el nombre `griegos-api` ya está ocupado en tu cuenta, cambia `name` en `wrangler.toml` y vuelve a desplegar.
- Para ver logs en vivo: `wrangler tail griegos-api`.

## Lo que NO se hizo en este paso

- No se crearon D1 ni KV (paso 3).
- No se configuraron `DB`, `CART_KV`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` ni `ADMIN_EMAILS`.
- `main` sigue apuntando al Worker mínimo; **no** se desplegó `worker/index.mjs`.
- No se tocó Pages, CORS, el panel ni el carrito.

## Siguiente paso

Paso 3: crear la persistencia (KV para carrito y D1 para documentos), añadir los bindings y cambiar `main` a `worker/index.mjs`.
