# Pendientes

Dudas de la investigación y decisiones que quedan por revisar. 30-11-2026.

## Para revisar antes de publicar

### Promesas

- **Programa del PP.** El PDF se sirve desde `programaelectoralpp.com`, una web propia del partido enlazada desde la portada de pp.es. Se toma como oficial por ese enlace.
- **Promesas que no dependen del Gobierno.** Se mantienen si están en el programa, como «procesar a Sánchez por lo de Ceuta» de Vox (p. 7, tipo `resultado`). El criterio: si un partido promete algo que no está en su mano, el fallo es haberlo prometido, y la promesa se evalúa igual que las demás (decisión de @cvfidel07, 30-11-2026).
- **Clasificación por temáticas.** Algunas asignaciones son discutibles y los dos agentes las han resuelto de forma parecida, pero no idéntica:
  - **Sedición:** está en Modelo territorial en los dos partidos.
  - **Prohibición del burka:** Cultura e identidad.
  - **Derogar las leyes de género de Vox:** Seguridad y justicia.
  - **Ley Trans del PP:** Familia y política social.
  - **Pacto del Agua del PP:** Energía.

  Ninguno de los dos programas tiene una temática de infraestructuras: sus medidas han quedado descartadas o repartidas.
- **Cupo.** Se han publicado 60 promesas del PP y 59 de Vox. En el PP, el cupo dejó fuera medidas relevantes de inmigración y exterior (ver `promesas-descartadas-pp.md`).

### Indicadores

- **Democracy Index (EIU): no creado.**
  - El informe 2025 (publicado el 06-04-2026) solo se descarga con un formulario de registro en <https://www.eiu.com/n/campaigns/democracy-index-2025/>.
  - La prensa da cifras distintas: Newtral 8,20 (puesto 22) y Vozpópuli 8,1 (puesto 21).
  - Para añadirlo, hay que descargar el informe, tomar la puntuación de España de la tabla por países y crear `data/indicadores/democracy-index.json`, con la base del informe publicado antes del 30-11-2026.
- **Revisión de los datos de 2026 (próxima sesión).** Casi todo 2026 lo gestionó el Gobierno anterior y muchos indicadores tienen datos de 2025. @cvfidel07 hará en otra sesión, de forma controlada, una actualización de ciertos datos para tener los de 2026. En ella se resuelven también el IDH y la inflación (abajo).
- **Índice de Desarrollo Humano.** La base es 0,918 (2023), el último dato publicado a 30-11-2026. El PNUD publica el informe 2026 el 1-12-2026 y revisa toda la serie: 2023 pasa a 0,922 y 2025 da 0,926. La comparación entre base y actual mezclará dos ediciones del informe; se explicará en la nota del indicador cuando se actualice.
- **Inflación (IPC).** La base es el indicador adelantado de noviembre (4,1 %). El dato definitivo de noviembre sale a mediados de diciembre y puede ser distinto, pero la base no cambia. El de octubre, definitivo, fue del 4,9 %.
- **Emisiones de gases de efecto invernadero.** La base es el avance de MITECO para 2025 (270,74 Mt). La API apunta a Eurostat, que hoy llega a 2024. Hasta que Eurostat publique 2025, la revisión semanal avisará de que el periodo de la API no es posterior. Entonces el valor actual pasará a ser el definitivo.
- **Fechas de publicación aproximadas** (lo dice la nota de cada uno): deuda pública, prima de riesgo, paro juvenil, Global Peace Index, Índice de Igualdad de Género y tasa de criminalidad. En los indicadores del INE y del Banco de España que se actualicen solos, la API no da la fecha de publicación y se usa la del día en que se detecta el dato nuevo.
- **Orden dentro de cada temática:** alfabético. Si se prefiere un orden editorial (PIB primero, por ejemplo), hay que añadir un campo `orden`.

### Análisis semanal

- **Volumen del prefiltro.** En la semana del 22 al 28-11-2026 hubo 572 disposiciones y 185 superaron el umbral, de las que se analizan las 100 primeras. Muchas son convenios y títulos de FP que comparten palabras clave con las promesas. Tras las primeras ejecuciones, hay que medir cuánto gasta del límite de Claude Pro y ajustar `--umbral` o `--maximo` en el workflow, o las `palabrasClave` de las promesas más ruidosas.
- **Sección V del BOE.** Se revisa solo la V.B (otros anuncios oficiales); la V.A (contratación) y la V.C (particulares) no.
- **Claude Code Action.** Comprobado con su documentación del 30-11-2026:
  - `workflow_dispatch` no aparece documentado de forma expresa, aunque la acción admite «cualquier evento» con `prompt`;
  - las ejecuciones programadas se atribuyen a quien cambió por última vez la línea del `cron`.

## Copias de los programas

@cvfidel07 descargó los dos PDF el 1-12-2026 por si los partidos los retiran de sus webs. Están fuera del repositorio, en la raíz de `F:DEV`:

| Partido | Archivo | Tamaño | SHA-256 |
| --- | --- | --- | --- |
| PP | `programa-electoral.pdf` | 12,3 MB | `ae0c35d7ef3faf540acaa79d47abbe3ae2bf56a3a755c4e78a8f5bf3ea49789c` |
| Vox | `Programa-completo-A5-1.pdf` | 14,5 MB | `065abf6720be2f7b19b8e911920c2ee2ce5c2059d0ae8bf09770bc790ed11b65` |

Si alguna dirección de `data/partidos/*.json` deja de funcionar, se suben al repositorio (por ejemplo, a `public/programas/`) y se cambia `programa.url` para que apunte a la copia, con una nota en la metodología de que es una copia del original. Las páginas citadas en las promesas no cambian.

## Logos

- PP: <https://commons.wikimedia.org/wiki/File:Logo_del_PP_(2022).svg>
- Vox: <https://commons.wikimedia.org/wiki/File:VOX_logo.svg> (dominio público)

Los dos SVG se han comprobado: sin `<script>` ni manejadores de eventos. El color de Vox (`#5AC035`) sale del propio logo; no se ha podido contrastar con su web, que bloquea las descargas automáticas.
