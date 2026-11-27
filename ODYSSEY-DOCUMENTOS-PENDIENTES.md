# Odyssey: registro de documentos

Fecha de QA: 25 de noviembre de 2026.

## Por generar o recuperar

Ninguno para las tres bibliotecas actuales. Los 35 documentos enlazados existen, se extrajo texto de todas sus páginas y se renderizó su portada. `scripts/audit-odyssey-assets.cjs` falla si falta una portada o un PDF publicado.

## Entregados

- **Entrenamientos:** 25 PDF en `assets/academy/pdfs/programas/`. Cinco programas por objetivo: fuerza, híbrido, hipertrofia, pérdida de peso y recomposición.
- **Academy para entrenadores:** cinco PDF en `assets/academy/pdfs/entrenadores/` (`adherencia-comunicacion`, `evaluacion-entrenador`, `negocio-entrenador`, `programacion-entrenador`, `tecnica-feedback`).
- **Nutrición:** cinco PDF en `assets/academy/pdfs/alimentacion/` (`alimentacion-fuerza`, `alimentacion-hibrida`, `alimentacion-hipertrofia`, `alimentacion-perdida`, `alimentacion-recomposicion`).
- **Imágenes:** una portada específica y una variante móvil por PDF, 70 JPG en `assets/academy/covers/`.

Los textos proceden de `data/odyssey/`; la generación no introdujo fórmulas nuevas. La comprobación técnica de los PDF no sustituye una revisión editorial y profesional del contenido antes de publicar.
