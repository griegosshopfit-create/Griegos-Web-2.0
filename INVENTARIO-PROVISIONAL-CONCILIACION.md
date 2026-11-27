# Conciliación provisional del listado entregado por GRIEGOS

Recibido en esta conversación el 27 de noviembre de 2026. El propietario aclaró las columnas: **nombre / peso / precio / stock total / Este / Oeste**. No indicó la fecha del conteo ni la unidad del peso. Decidió mostrar al público **«Consultar disponibilidad»** hasta activar el panel administrativo. No se publican cifras de stock ni se bloquean solicitudes por este listado.

## Análisis de la fuente

- 170 líneas; 152 tienen nombre de producto. Las filas vacías no se importaron.
- 78 filas con último valor igual a cero. Tres tallas de «Faja Corsé» no tienen precio.
- Seis filas no cumplen `stock total = Este + Oeste`: Guantillas Negro M; creatina Nutrex 200 servicios; creatinas ON 60 y 120 servicios; Whey Six Star 18 servicios Chocolate; Glucosamine with Chondroitin NOW 90 cápsulas.
- «Toalla Fitness Negro 110×25 cm» tiene Oeste `-1`. No se utiliza esa cifra.
- El catálogo existente agrupa ciertos productos por color, mientras el listado separa tallas y presentaciones. No se sumaron tallas ni se crearon nuevas fichas sin identificador, fotografía y correspondencia verificados.

## Precios incorporados al catálogo actual

Se actualizaron **19 precios USD** de correspondencia suficientemente clara, conservando cada ID y fotografía. Los importes siguen sujetos a confirmación en el checkout y pueden cambiar antes de habilitar el panel.

| Referencia del catálogo | Antes | Listado |
| --- | ---: | ---: |
| Creatina ON 60 servicios (`suplemento-001`) | 25 | 30 |
| Creatina ON 120 servicios (`suplemento-002`) | 45 | 50 |
| Creatina Nutrex 200 servicios (`suplemento-004`) | 54 | 55 |
| Whey Six Star 18 servicios (`suplemento-019`) | 40 | 45 |
| Centrum Men 100 / 200 (`suplemento-007`, `-008`) | 18 / 36 | 20 / 35 |
| Centrum Women 100 / 200 (`suplemento-009`, `-010`) | 18 / 32 | 20 / 35 |
| Colágeno AllMax 44 servicios (`suplemento-011`) | 35 | 40 |
| L-Carnitina Nutrex 120 cápsulas (`suplemento-013`) | 27 | 30 |
| Omega 3 NOW 200 cápsulas (`suplemento-016`) | 28 | 26 |
| Pomos SPORTS azul, negro y rojo (`accesorio-pendiente-005`, `-006`, `-007`) | 14 cada uno | 15 cada uno |
| Amino Energy Blue Raspberry / Fruit Fusion | 30 cada uno | 25 cada uno |
| Citrato de magnesio NOW 120 cápsulas | 24 | 25 |
| Outrage Blue Raspberry / Fruit Punch | 25 cada uno | 30 cada uno |

## Correspondencias que requieren revisión

- Whey Gold Standard Chocolate del catálogo no identifica si es 22 o 28 servicios; el listado les asigna 45 y 65 USD. No se cambió su precio de 60 USD.
- «Pistola de masaje · 5 cabezales» y «Pistola ... +4 accesorios» podrían ser presentaciones distintas. Se conserva el precio previo de 35 USD hasta identificar la fotografía.
- «Cinturón GRIEGOS» del catálogo no corresponde inequívocamente a Basic o PRO del listado; no se modificó.
- Guantillas, fajas y rodilleras requieren variantes de talla separadas antes de gestionar stock. Algunas fotografías del catálogo representan un color, mientras el listado usa combinaciones de colores.
- Hay referencias del listado que todavía no tienen ficha o imagen verificadas en la web. No se agregaron productos nuevos por nombre solamente.

## Paso administrativo posterior

Importar la fuente a un borrador del panel, asignar ID estable a cada combinación real de modelo, color, talla y presentación, corregir los balances por sede y registrar fecha/actor de revisión. Solo entonces publicar disponibilidad. El catálogo público conserva «Consultar disponibilidad» y WhatsApp sigue siendo una solicitud, no una venta confirmada.
