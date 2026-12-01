# PASO 9 — Despliegue y caché

Fecha: 1 de diciembre de 2026.
Estado: **checklist preparado**. No se desplegó nada ni se hizo ninguna acción en Cloudflare.

## Qué pedía el paso 9

Del `Pasos para el backend.txt`:

> Verificar despliegue y caché en cada cambio. Flujo: cambio local → commit → push → Cloudflare Pages Success. Confirmar que el archivo público cambió: abrir .../data/products.json o config.json en incógnito. Probar en otro dispositivo/red: lo que funciona con caché local puede fallar en móvil. Forzar recarga cuando haya dudas (Ctrl+F5 / cerrar navegador móvil).

## Flujo recomendado

1. Cambio local.
2. Pruebas locales.
3. `git add` + `git commit`.
4. `git push`.
5. **⚠️ Cloudflare Pages**: esperar deploy “Success”.
6. **⚠️ Cloudflare Workers**: si cambió el Worker/API, `wrangler deploy` y verificar `/api/health`.
7. Verificar en incógnito.
8. Verificar en móvil/otra red.

## Qué se despliega dónde

| Parte | Dónde | Qué dispara actualización |
| --- | --- | --- |
| Frontend público (`public`/raíz estática servida por Pages) | **⚠️ Cloudflare Pages** | Push al repo conectado o deploy manual en Pages. |
| API/Admin Worker (`worker/`) | **⚠️ Cloudflare Workers** | `wrangler deploy` (o CI si lo configuras). |
| Datos publicados del catálogo | **D1** | Acción “Publicar” en el admin. No requiere push a GitHub. |

## Checklist de caché

- El Worker responde JSON con `Cache-Control: no-store` y `X-Content-Type-Options: nosniff`.
- Los scripts públicos servidos por Worker (`/data/products.js`, `/scripts/config.js`, etc.) también van con `no-store`.
- Aun así, el navegador/CDN/dispositivo puede retener recursos estáticos de Pages. Por eso:
  - Probar en incógnito.
  - Probar en móvil u otra red.
  - Forzar recarga (Ctrl+F5 / recarga dura).
  - Si un cambio no aparece, distinguir: **¿se guardó en D1? ¿se publicó? ¿se desplegó el Worker? ¿se desplegó Pages?**

## ⚠️ IDs / datos que me tienes que dar cuando lo subas

Cuando hagas el despliegue en Cloudflare, pásame estos datos para dejar el checklist final cerrado:

- URL pública de Pages (ej. `https://griegos.pages.dev` o dominio propio).
- URL pública del Worker (ej. `https://griegos-api.<subdominio>.workers.dev`).
- `database_id` real de D1 `griegos-db`.
- `id` real del KV `griegos-store-cart`.
- Si configuraste Access: `ACCESS_TEAM_DOMAIN` (no el secreto completo sensible si no quieres, solo confirmar que está puesto), y el AUD de la aplicación Access.
- Confirmación de que `wrangler deploy` terminó OK y de que Pages terminó en “Success”.

## Comandos de verificación (cuando ya esté desplegado)

```powershell
node scripts/check-worker-health.mjs https://<TU-WORKER>/api/health
curl https://<TU-WORKER>/api/products
curl https://<TU-WORKER>/api/config
```

Y en navegador/incógnito:

- `https://<TU-PAGES>/`
- `https://<TU-PAGES>/store/index.html`
- `https://<TU-WORKER>/data/products.js`
