# Recorrido del C.C. Buenaventura

`recorrido-locales.csv` tiene los 36 locales que hoy están en OpenStreetMap y 40 filas vacías (`NUEVO-01`…) para los que falten. Ábrelo en Google Sheets (Archivo → Importar) y llénalo desde el teléfono mientras caminas.

## Cómo recorrer

1. Empieza por una entrada y sigue un solo sentido, piso por piso. Anota todos los locales, incluidos los cerrados y los vacíos.
2. Si un local de la lista ya no existe, pon `estado = cerró` y no borres la fila.
3. Si el local está vacío, usa una fila `NUEVO`, con `estado = disponible` y el número de local. A la junta le sirve.
4. Toma una foto de cada fachada de frente, horizontal, sin personas de cerca. Nómbrala con el `id` de la fila (por ejemplo `osm-7423778657.jpg` o `NUEVO-03.jpg`).
5. Pide permiso antes de anotar el WhatsApp del encargado y marca `autoriza_publicar`.

## Qué poner en cada columna

| Columna | Valores |
|---|---|
| estado | `abierto` · `cerró` · `disponible` · `nuevo` |
| nombre_en_letrero | Solo si es distinto al de OSM |
| nivel | `PB` · `Piso 2` · `Exterior` |
| referencia_ubicacion | Cómo lo explicaría alguien: "al lado de Cinex", "frente a la escalera", "pasillo de los bancos" |
| numero_local | Tal como aparece en la puerta (ej. `A-177`) |
| whatsapp / telefono | Con código: `+58 414 1234567` |
| instagram | Usuario sin `@` |
| horario_* | `9:00-18:00`, o `cerrado` |
| metodos_pago | Separados por `;`: `pago móvil; punto; divisas; zelle; cashea; binance; efectivo bs` |
| que_vende | Palabras que la gente buscaría, separadas por `;`: `fundas; cargadores; protector de pantalla` |
| delivery | `sí` · `no` |
| foto_fachada | `sí` · `no` |
| nombre_contacto | Nombre de la persona encargada, para el seguimiento (no se publica) |
| autoriza_publicar | `sí` · `no`. Sin un `sí`, no se publica su WhatsApp ni su foto |
| interes_plan_pago | `sí` · `no` · `tal vez` |
| notas | Lo que sea útil |

Las filas que dicen "contacto tomado de internet: verificar" ya traen un teléfono o un Instagram: confírmalos en persona.

Al terminar, exporta como CSV (Archivo → Descargar → .csv) y guárdalo aquí con el mismo nombre. La página lo lee al cargar:

- `cerró`: el local sale del directorio. `disponible`: no se muestra como comercio.
- Las filas `NUEVO` con nombre entran al directorio. Como no tienen coordenadas, no aparecen en el mapa; por eso `referencia_ubicacion` es clave.
- `que_vende` y `metodos_pago` alimentan el buscador: quien busque "vitaminas" o "zelle" encuentra el local.
- El WhatsApp y la foto solo se muestran con `autoriza_publicar = sí`. Las fotos van en `recorrido/fotos/<id>.jpg`.
