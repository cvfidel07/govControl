# govControl

Web pública e independiente que sigue al Gobierno de España salido de las elecciones generales del 29 de noviembre de 2026:

- **Promesas.** Lo que prometieron PP y Vox en sus programas, por temática, y si se han cumplido. Cada promesa cumplida enlaza a la disposición del BOE (o a la noticia) que lo demuestra.
- **Indicadores.** Cómo estaba España el 30-11-2026 (economía, empleo, vivienda, instituciones, convivencia…) y cómo evoluciona, según fuentes oficiales e índices internacionales.

Se actualiza sola cada sábado con una pull request que se fusiona si pasa la validación. La especificación completa está en [docs/especificacion.md](docs/especificacion.md) y los criterios, en la página de metodología de la web.

## Cómo funciona

| Pieza | Qué es |
| --- | --- |
| Web | [Astro](https://astro.build) estático y TypeScript estricto, sin JS de cliente salvo el tema, los filtros y los desplegables |
| Datos | JSON en `data/`, validados con Zod en el build. Un dato mal escrito hace fallar el build con un error que dice qué archivo y qué campo corregir |
| Alojamiento | Cloudflare Pages: cada push a `main` se publica |
| Revisión semanal | GitHub Actions: BOE, prefiltro, análisis con Claude e indicadores. Abre una pull request con auto-merge |

```
data/
  gobierno.json                 fechas de las elecciones y de la base, partidos del Gobierno
  tematicas.json                temáticas de promesas y de indicadores, en orden
  partidos/<id>.json            nombre, color, logo y programa electoral
  promesas/<partido>/<tema>.json  promesas de un partido en una temática
  indicadores/<id>.json         un archivo por indicador
  revisiones/<AAAA-MM-DD>.json  informe de cada revisión semanal
```

## Editar los datos a mano

Todo cambio llega a `main` por pull request. La acción «Validar datos» construye la web, comprueba los tipos y rechaza cualquier cambio en el valor base de un indicador ya publicado.

### Promesa (`data/promesas/<partido>/<tema>.json`)

| Campo | Obligatorio | Qué es |
| --- | --- | --- |
| `id` | sí | `<partido>-<temática corta>-NNN`, p. ej. `pp-eco-003`. La temática corta está en `tematicas.json` |
| `texto` | sí | Texto literal del programa o, si es muy largo, un resumen fiel |
| `literal` | sí | `true` si es literal; `false` si es un resumen |
| `pagina` | sí | Página física del PDF del programa (1 = la primera) |
| `tipo` | sí | `normativa`, `presupuestaria` o `resultado` |
| `estado` | sí | `pendiente`, `en-tramite`, `cumplida` o `incumplida` |
| `evidencias` | sí | Lista de pruebas (ver abajo). Una promesa `cumplida` necesita al menos una, y del BOE si es `normativa` o `presupuestaria` |
| `justificacion` | si es `incumplida` | Por qué se da por incumplida |
| `indicador` | no | Solo en las de tipo `resultado`: id del indicador relacionado |
| `palabrasClave` | sí | 3–6 términos que aparecerían en el título de una disposición del BOE que la cumpla |
| `departamentos` | no | Palabras clave de nombres de ministerio (`Hacienda`, `Interior`…) |
| `actualizado` | sí | Fecha del último cambio (AAAA-MM-DD) |

Evidencia del BOE: `{ "clase": "boe", "boe": "BOE-A-2027-1234", "fecha", "titulo", "url" (de boe.es), "nota", "origen" }`. Evidencia de noticia: `{ "clase": "noticia", "medio", "fecha", "titulo", "url", "nota", "origen" }`. En `origen` va `manual` o `revision-AAAA-MM-DD`.

### Indicador (`data/indicadores/<id>.json`)

| Campo | Obligatorio | Qué es |
| --- | --- | --- |
| `nombre`, `descripcion` | sí, no | Nombre y una frase que explique qué mide |
| `tematica` | sí | Id de `tematicas.json` → `indicadores` |
| `unidad`, `decimales` | sí | `%`, `pb`, `puntos`, `posición`, `escala 1-22`, `€`, `personas`… y decimales que se muestran |
| `sentido` | sí | `sube-mejor`, `baja-mejor` o `neutro` (no se colorea) |
| `variacion` | no | `absoluta` (por defecto; en pp si la unidad es %) o `relativa` (% de cambio, para cantidades) |
| `fuente` | sí | `{ nombre, url, api, factor? }`. `api` es `<adaptador>:<serie>` (`ine`, `eurostat`, `bde`, `ree`, `omie`) o `null` si se actualiza a mano. `factor` multiplica el valor de la API |
| `periodicidad` | sí | `diaria`, `mensual`, `trimestral`, `semestral`, `anual`, `trienal` o `irregular` |
| `base` | sí | `{ valor, periodo, publicado, etiqueta? }`: el último dato publicado a 30-11-2026. **No se cambia nunca** |
| `actual` | sí | El último dato publicado, con el mismo formato |
| `historico` | sí | Todos los datos incorporados, empezando por la base |
| `comprobado` | no | Indicadores sin API: última vez que se comprobó a mano |
| `nota` | no | Aclaraciones de la serie y de cómo se actualiza |

El `periodo` es `AAAA`, `AAAA-MM`, `AAAA-T1`…`T4`, `AAAA-S1`/`S2` o `AAAA-MM-DD`.

**Actualizar a mano un indicador sin API:** cuando la revisión semanal lo avise, mira la nueva edición en su fuente. Si hay dato nuevo, cámbialo en `actual`, añádelo a `historico` y pon la fecha de hoy en `comprobado`. Si no lo hay, actualiza solo `comprobado`.

## Revisión semanal

`.github/workflows/revision-semanal.yml`, los sábados a las 08:00 UTC o a mano desde la pestaña Actions (con `desde`, `hasta` y `modelo` opcionales):

1. `npm run revision:preparar` descarga los sumarios del BOE desde la última revisión y aplica el prefiltro. Deja en `.revision/` el texto de las candidatas, el catálogo de promesas abiertas y las instrucciones para Claude, generadas a partir de [docs/criterios-analisis.md](docs/criterios-analisis.md).
2. La [Claude Code Action](https://github.com/anthropics/claude-code-action) lee ese material y escribe `.revision/analisis.json`.
3. `npm run revision:aplicar` valida el análisis y aplica solo lo que tiene confianza suficiente. Después actualiza los indicadores con API y escribe el informe en `data/revisiones/` y el resumen de la pull request.
4. La GitHub App abre la pull request y activa el auto-merge.

### Secretos y variables (Settings → Secrets and variables → Actions)

| Nombre | Tipo | Para qué |
| --- | --- | --- |
| `GOVCONTROL_APP_ID` | secreto | Id de la GitHub App que abre las pull requests |
| `GOVCONTROL_APP_PRIVATE_KEY` | secreto | Su clave privada |
| `CLAUDE_CODE_OAUTH_TOKEN` | secreto | Token de la suscripción de Claude (`claude setup-token`). Sin coste extra |
| `ANTHROPIC_API_KEY` | secreto | Alternativa de pago al anterior. **No pongas los dos** |
| `MODELO_ANALISIS` | variable | Modelo de Claude; por defecto `claude-opus-5-5` |

Sin ningún secreto de Claude, la revisión funciona solo con el algoritmo: lista las candidatas, pero no cambia promesas.

## Desarrollo

Requiere Node 24 (`.node-version`).

```sh
npm install
npm run dev             # web en local
npm run dev:simulado    # web en local con un histórico INVENTADO de los indicadores, para probar las gráficas
npm run build           # valida los datos y genera dist/
npm run check           # tipos de la web y de los scripts

npm run indicadores -- --simular                 # qué indicadores tienen datos nuevos, sin escribir
npm run revision:preparar -- --desde 2026-11-22 --hasta 2026-11-28
npm run revision:aplicar -- --sin-claude --simular
npm run comprobar-base -- --contra origin/main
npm run limpiar-pruebas -- --simular             # el día de la toma de posesión: ver docs/guia-toma-de-posesion.md
```

Para probar el análisis en local con Claude Code, después de `preparar`:

```sh
claude -p "Sigue al pie de la letra las instrucciones de .revision/instrucciones.md." --allowedTools Read,Glob,Grep,Write
npm run revision:aplicar -- --simular
```

## Configuración y publicación

- [docs/configuracion-github.md](docs/configuracion-github.md): GitHub App, secretos, rulesets y Cloudflare Pages, paso a paso.
- [docs/guia-toma-de-posesion.md](docs/guia-toma-de-posesion.md): qué hacer el día de la toma de posesión, cuando se pasa de `release/0.1` a `main` y se bloquean los valores base.

Hasta la toma de posesión, la web se prueba en `release/0.1`, que es la rama por defecto y la que publica Cloudflare. La revisión semanal abre sus pull requests contra la rama desde la que se ejecuta. Lo que publique el BOE antes de la fecha de `tomaPosesion` de `data/gobierno.json` no cuenta.

## Licencia

[MIT](LICENSE). Los nombres y logotipos de los partidos son marcas de sus titulares y se usan solo con fines informativos.
