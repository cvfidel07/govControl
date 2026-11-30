# govControl — Plan de implementación

30 nov 2026 · @cvfidel07 · Estado: listo para ejecutar; las decisiones de la [especificación](especificacion.md) están cerradas

Este documento es el prompt de trabajo: lo ejecuta Claude Code entero, de principio a fin, abierto en `F:\DEV\govControl`. Cada fase termina con una comprobación. Si alguna falla, se corrige antes de pasar a la siguiente.

## Instrucciones para quien ejecuta

- Lee primero [especificacion.md](especificacion.md) entera. Es la fuente de verdad. Si algo de este plan la contradice, manda la especificación.
- Copia los patrones de `F:\DEV\fgcEventWeb`, que es la misma pila y el mismo proceso. Ábrelo en modo lectura para consultar:
  - `src/config/index.ts` y `src/config/schema.ts`: carga de JSON con `import.meta.glob` y validación Zod con errores legibles por archivo;
  - `src/layouts/Base.astro` y `src/styles/global.css`: estructura de tokens CSS;
  - `.github/workflows/validar-config.yml`: CI en pull requests;
  - `server/github.ts`: apertura de pull requests por API;
  - `README.md`: tono y estructura de la documentación.
- **No inventes datos.** Ninguna promesa sin página del programa oficial y ningún valor de indicador sin fuente y periodo. Si un dato no se puede verificar, se deja fuera y se anota en `docs/pendientes.md`.
- Las decisiones van detrás de configuración, para poder cambiarlas sin reescribir código:
  - D1: el modo de análisis lo decide el secreto que exista (`CLAUDE_CODE_OAUTH_TOKEN`, `ANTHROPIC_API_KEY` o ninguno), y el modelo es una variable del workflow (por defecto `claude-opus-5-5`);
  - D3: un parámetro `pesoEnTramite` en `src/config/site.ts`, a 0.
- El análisis con Claude **no usa el SDK**: lo hace la Claude Code Action (`anthropics/claude-code-action`) en el workflow. Antes de escribir el workflow, consulta su documentación actual (entradas, permisos y cómo pasar el modelo y el token de la suscripción).
- Se hace **todo de una vez**, en una sola rama. @cvfidel07 lo revisa al final.
- Todo el texto de la web, el código (nombres de dominio), los comentarios y la documentación van en español, igual que en `fgcEventWeb`.
- No hagas commit, push ni cambios en GitHub o Cloudflare sin preguntar. Al terminar, resume lo hecho y lo que queda para @cvfidel07 ([Fase 9](#fase-9--pasos-manuales-de-cvfidel07)).
- Las fases 2 y 3 (investigación) son las más largas y se pueden paralelizar con subagentes: uno por partido para las promesas y uno por bloque de temáticas para los indicadores. Cada subagente devuelve JSON con fuentes, y el agente principal valida y revisa una muestra a mano.

## Fase 0 — Estructura del proyecto

Archivos que se crean (la licencia MIT ya existe):

```
.gitattributes        * text=auto eol=lf
.gitignore            node_modules/ dist/ .astro/ .env .env.* .dev.vars .wrangler/ .revision/
.node-version         24
package.json          name "govcontrol", type module, scripts dev/build/preview/check/revision
astro.config.mjs      site: "https://govcontrol.pages.dev"
tsconfig.json         extends astro/tsconfigs/strict
wrangler.toml         name "govcontrol", pages_build_output_dir "dist", compatibility_date actual
README.md             qué es, cómo editar los datos, desarrollo, flujo semanal, licencia
```

- Dependencias: `astro`, `@fontsource-variable/source-serif-4` y `@fontsource-variable/inter` (o Public Sans).
- Dependencias de desarrollo: `@astrojs/check`, `typescript`, `wrangler` y `tsx` (para los scripts). Usa las últimas versiones estables y ejecuta `npm install`.
- Scripts:
  - `"revision:preparar": "tsx scripts/revision-semanal.ts preparar"`;
  - `"revision:aplicar": "tsx scripts/revision-semanal.ts aplicar"`;
  - `"check": "astro check && tsc -p scripts"` (con su propio `scripts/tsconfig.json`).

**Comprobación:** `npm run build` genera `dist/` con una página vacía.

## Fase 1 — Modelo de datos y validación

1. `src/datos/schema.ts`: esquemas Zod de partido, temática, promesa, evidencia, indicador, gobierno y revisión, exactamente como en la especificación. Reglas:
   - `id` de promesa con el formato `<partido>-<tematica-corta>-NNN`, único en todo el repo;
   - una evidencia es de `clase` `boe` (con `boe` y `url` de `boe.es`) o `noticia` (con `medio` y `url`);
   - `estado: "cumplida"` exige al menos una evidencia; si el `tipo` es `normativa` o `presupuestaria`, al menos una de clase `boe`;
   - `estado: "incumplida"` exige `justificacion`;
   - `tipo: "resultado"` puede llevar además `indicador` (id de un indicador existente) como referencia;
   - fechas ISO;
   - los periodos de los indicadores siguen el formato `AAAA`, `AAAA-MM`, `AAAA-T[1-4]`, `AAAA-S[12]` o `AAAA-MM-DD`;
   - `sentido` es `sube-mejor`, `baja-mejor` o `neutro`.
2. `src/datos/index.ts`: carga con `import.meta.glob` y acumula los errores de todos los archivos. Si hay alguno, lanza uno solo que liste archivo y campo, como en `fgcEventWeb`. También comprueba las referencias cruzadas: temática existente, partido existente e indicador existente. Exporta:
   - `partidos`, `tematicas`, `promesasPorPartido` y `indicadoresPorTematica`;
   - `resumenPartido(id)` → `{ total, cumplidas, enTramite, pendientes, incumplidas, porcentaje }`, con `pesoEnTramite` de `src/config/site.ts`.
3. `scripts/comprobar-base.ts`: compara los `data/indicadores/*.json` con la versión de `origin/main` y falla si cambia el bloque `base` de un indicador que ya existía. Se usa en CI.
4. Datos de ejemplo mínimos para desarrollar la UI: 2 partidos, 3 temáticas, 4 promesas por partido (marcadas `"ejemplo": true`) y 3 indicadores. **Se borran en la fase 2.**

**Comprobación:** `npm run build` pasa. Rompe un archivo a propósito y comprueba que el error dice qué archivo y qué campo.

## Fase 2 — Investigación: promesas de PP y Vox

1. Localiza el **programa electoral oficial** de cada partido para las generales del 29-N-2026 en su web oficial, en PDF. Guarda en `data/partidos/<id>.json` el título, la URL y la fecha. Si existen, también el resumen oficial de medidas o los «compromisos». Si no encuentras el programa de 2026, para y avisa: no uses el de 2023.
2. Define `data/tematicas.json` a partir de los dos programas. Usa una lista común a ambos partidos, de unas 12 a 15 temáticas, por ejemplo:
   - Economía y fiscalidad;
   - Empleo y pensiones;
   - Vivienda;
   - Sanidad;
   - Educación;
   - Familia y política social;
   - Inmigración;
   - Seguridad y justicia;
   - Instituciones y regeneración;
   - Modelo territorial;
   - Energía y medio ambiente;
   - Campo y mundo rural;
   - Defensa y exterior;
   - Cultura e identidad.
3. Extrae las promesas con los criterios de «Qué cuenta como promesa» de la especificación: solo medidas concretas y verificables, con texto literal y página. Clasifica el `tipo` y añade 3–6 `palabrasClave` y los ministerios probables (`departamentos`) para el prefiltro.
4. Selección por relevancia (D10): de todas las verificables, publica las más relevantes en el contexto actual (debate público, peso en la campaña y en el programa, impacto). Escribe el criterio, idéntico para los dos partidos, para la página de metodología. Lista las descartadas en `docs/promesas-descartadas-<partido>.md`, con su página y el motivo.
5. Revisión de calidad:
   - aplica el mismo criterio de extracción a los dos partidos;
   - no dupliques promesas dentro de un mismo partido;
   - revisa a mano una muestra del 10 % comparándola con el PDF;
   - anota en `docs/pendientes.md` las dudas de clasificación.
6. Todas las promesas empiezan en `pendiente`.

**Comprobación:** build correcto y un recuento por partido y temática en el resumen final.

## Fase 3 — Investigación: indicadores y valor base

1. Para cada indicador de la tabla de la especificación, confirma la serie exacta, la URL pública, si tiene API (INE `servicios.ine.es/wstempus`, Eurostat, Banco de España, Banco Mundial, REE…) y el código de la serie.
2. Rellena `base` con el último dato publicado a 30-11-2026 (D5). Es definitivo desde ya: no hay base provisional. Cada valor necesita periodo y fecha de publicación, `actual` empieza igual que `base` y `historico` empieza con ese mismo dato.
3. Los que no tengan API llevan `"api": null` y una `nota` sobre cómo actualizarlos (D4).
4. Añade los indicadores relevantes que falten, con la misma ficha completa, y quita los que no tengan una fuente fiable.

**Comprobación:** build correcto y ningún indicador sin `fuente.url`.

## Fase 4 — Interfaz

Componentes Astro, sin framework de cliente:

| Componente | Qué hace |
| --- | --- |
| `layouts/Base.astro` | `<head>` con meta y Open Graph, script en línea del tema (lee `localStorage` y `prefers-color-scheme` antes de pintar), cabecera, pie |
| `Cabecera.astro` | Nombre de la web, `MedidorPartido` de cada partido, fecha de la última revisión, botón de tema. Fija y compacta al hacer scroll en el móvil |
| `MedidorPartido.astro` | Logo, anillo o barra SVG con el % en el color del partido y `title`/tooltip con el desglose. Enlaza a `#promesas-<partido>` |
| `SeccionPromesas.astro` | Barra de filtros (todas, cumplidas, en trámite, pendientes, incumplidas; expandir/contraer todo) y un `<details id="promesas-<partido>">` por partido |
| `BloqueTematica.astro` | `<details>` con «X de N cumplidas» en el `<summary>` |
| `Promesa.astro` | Icono y texto de estado, texto de la promesa, «Programa, p. N ↗», evidencias con enlace (BOE o noticia, distinguidas) y fecha |
| `SeccionIndicadores.astro` | `<details>` por temática con tabla de indicadores |
| `FilaIndicador.astro` | Base, actual, variación (en pp si la unidad es %, si no en % relativo) coloreada según `sentido`, fuente |
| `pages/index.astro` | Ancla y pestaña «Promesas» e «Indicadores» |
| `pages/metodologia.astro` | Principios editoriales, criterios de extracción y de estado, fórmula del %, definición del valor base, flujo semanal, fuentes y aviso de independencia |

- `src/scripts/ui.ts`: cambio de tema; filtros (muestran u ocultan con un atributo `data-estado`); al llegar con un `#promesas-<partido>` (o al hacer clic en el medidor), abre ese `<details>` y baja hasta él.
- `src/styles/global.css`:
  - tokens `--bg`, `--surface`, `--text`, `--text-muted`, `--rule`, `--accent`, `--ok`, `--warn`, `--bad` para `:root[data-theme="light"]` y `[data-theme="dark"]`;
  - colores de los partidos en `--pp` y `--vox`, desde `data/partidos`;
  - cifras con `font-variant-numeric: tabular-nums`;
  - sobria: filetes de 1 px, sin sombras ni degradados.
- Logos: en `public/logos/`, en SVG si es posible, con la fuente anotada en `docs/pendientes.md` (D7). Si no hay logo, se muestran las siglas en el color del partido.
- Pie: «Código fuente» (enlace al repo), «Licencia MIT», «Metodología», «Última revisión: fecha (enlace a la pull request)» y el aviso de independencia y de marcas.

**Comprobación:**

- `npm run check` sin errores;
- `npm run dev` y revisión visual en los dos temas, en escritorio y en el móvil (usa la skill `run` para lanzar la web y hacer capturas);
- contraste AA comprobado en los colores de estado;
- navegación con teclado por todos los `<details>`.

## Fase 5 — Adaptadores de fuentes de indicadores

`scripts/fuentes/<fuente>.ts`: uno por API (INE, Eurostat, Banco de España, Banco Mundial, REE). Cada uno exporta:

```ts
obtener(serie: string): Promise<{ valor: number; periodo: string; publicado: string } | null>
```

`scripts/actualizar-indicadores.ts` recorre los indicadores con `api` y, si el periodo es nuevo, actualiza `actual` y añade la entrada a `historico`. Nunca toca `base`. Devuelve la lista de cambios para el informe.

**Comprobación:** ejecutarlo en local en modo `--simular`, que muestra los cambios sin escribirlos.

## Fase 6 — Revisión semanal del BOE

`scripts/revision-semanal.ts` tiene dos subcomandos, porque entre ellos corre la Claude Code Action:

**`preparar`**, con las opciones `--desde AAAA-MM-DD --hasta AAAA-MM-DD`. Por defecto va desde el día siguiente al `hasta` del último informe de `data/revisiones/` hasta hoy.

1. **Sumarios:** `GET https://www.boe.es/datosabiertos/api/boe/sumario/AAAAMMDD` con `Accept: application/json`, para cada día. Un 404 significa que ese día no hubo BOE. Quédate con las secciones I (Disposiciones generales) y III (Otras disposiciones), y en la V solo los anuncios de departamentos relevantes.
2. **Prefiltro:** puntuación por coincidencia de departamento y de palabras clave con cada promesa no cumplida. Pasan las disposiciones que superan el umbral, con un máximo configurable (100 por defecto).
3. **Material para el análisis** en `.revision/` (en `.gitignore`):
   - `candidatas/<id>.txt`: el texto de cada candidata (`https://www.boe.es/diario_boe/xml.php?id=<id>`), recortando los anexos largos y avisando del recorte en el informe, nunca en silencio;
   - `catalogo.json`: las promesas pendientes y en trámite (id, texto, tipo);
   - `instrucciones.md`: generado a partir de `docs/criterios-analisis.md` (las reglas de la especificación: cumplir frente a dar un primer paso, no inferir intenciones, citar el texto literal) y el esquema de salida.

**Análisis** (D1), entre los dos subcomandos:

- **Con `CLAUDE_CODE_OAUTH_TOKEN` o `ANTHROPIC_API_KEY`:** la Claude Code Action lee `.revision/instrucciones.md` y escribe `.revision/analisis.json` con este esquema: `{ disposiciones: [{ boe, coincidencias: [{ promesa, estadoPropuesto: "en-tramite" | "cumplida", justificacion, cita, confianza: "alta" | "media" | "baja" }] }] }`. Las herramientas permitidas se limitan a leer y escribir dentro de `.revision/`.
- **Sin ninguno:** `aplicar --sin-claude` no cambia ninguna promesa: lista las candidatas del prefiltro en la pull request, porque con auto-merge sus falsos positivos se publicarían sin revisión.

**`aplicar`**, con la opción `--simular`:

1. Valida `.revision/analisis.json` con Zod. Si no es válido, no aplica ningún cambio de promesas, lo dice en el informe y sigue con los indicadores.
2. Comprueba que cada `promesa` existe y que cada `boe` estaba entre las candidatas.
3. Añade evidencias y cambia estados solo si mejoran y con confianza suficiente («cumplida» con alta, «en trámite» con alta o media): nunca pasa de `cumplida` a otro estado ni marca `incumplida` de forma automática.
4. Ejecuta `actualizar-indicadores`.
5. Escribe `data/revisiones/<fecha>.json` con el rango de fechas, las candidatas y su análisis, los cambios, el modelo usado y la duración.
6. Escribe el **resumen** en Markdown para el cuerpo de la pull request (`.revision/resumen.md`): tabla de promesas cambiadas (partido, promesa, antes → después, prueba con enlace, confianza, justificación), indicadores actualizados e indicadores anuales que toca revisar a mano.

**Comprobación:** ejecutar `preparar` sobre una semana pasada real del BOE, después `aplicar --sin-claude --simular` y, con Claude Code en local (`claude -p` con las mismas instrucciones), `aplicar --simular`. Revisar que las propuestas tienen sentido.

## Fase 7 — GitHub Actions

`.github/workflows/validar-datos.yml`: en cada `pull_request` a `main`, `npm ci`, `npm run build`, `npm run check` y `tsx scripts/comprobar-base.ts`. Usa `actions/checkout` con `fetch-depth: 0` para comparar con `main`.

`.github/workflows/revision-semanal.yml`:

```yaml
on:
  schedule:
    - cron: '0 8 * * 6'        # sábado 08:00 UTC, tras el BOE del sábado y la renovación del límite semanal
  workflow_dispatch:
    inputs:
      desde: { required: false }
      hasta: { required: false }
      modelo: { required: false }
permissions:
  contents: read               # la escritura va con el token de la GitHub App
  id-token: write              # lo pide la Claude Code Action
concurrency: revision-semanal
```

Pasos:

1. checkout;
2. setup-node con `.node-version`;
3. `npm ci`;
4. `actions/create-github-app-token` con los secretos `GOVCONTROL_APP_ID` y `GOVCONTROL_APP_PRIVATE_KEY` (D2);
5. `npm run revision:preparar`;
6. si hay candidatas y existe `CLAUDE_CODE_OAUTH_TOKEN` o `ANTHROPIC_API_KEY`: `anthropics/claude-code-action` con el prompt «sigue `.revision/instrucciones.md`», el token de la suscripción (o la clave), el modelo de la entrada `modelo` o de la variable de repositorio `MODELO_ANALISIS` (por defecto `claude-opus-5-5`) y las herramientas limitadas a `.revision/`. Si fallan las dos, el workflow avisa y sigue sin Claude;
7. `npm run revision:aplicar` (con `--sin-claude` si no hubo análisis);
8. crea la rama `revision/<fecha>`, hace commit con la identidad de la App, abre la pull request con `gh pr create --body-file .revision/resumen.md` y activa el auto-merge con `gh pr merge --auto --squash`, todo con el token de la App. Siempre hay pull request, porque siempre hay informe.

Si los secretos de la App no existen, el workflow termina con un aviso claro en lugar de fallar en silencio.

**Comprobación:** `actionlint` si está disponible, o al menos una revisión cuidadosa del YAML.

## Fase 8 — Documentación y cierre

- `README.md`:
  - qué es;
  - cómo editar datos a mano (tablas de campos como en `fgcEventWeb`);
  - cómo funciona la revisión semanal;
  - secretos y su función;
  - desarrollo local;
  - licencia.
- `docs/pendientes.md`: dudas de la investigación, logos y decisiones aún abiertas.
- Revisión final:
  - `npm run build` y `npm run check` en verde;
  - capturas en los dos temas;
  - ninguna promesa ni indicador de ejemplo en `data/`;
  - `git status` revisado.
- Resume para @cvfidel07 lo hecho, las cifras (promesas por partido, indicadores) y los pasos de la fase 9, y pregunta antes de hacer commit o push.

## Fase 9 — Pasos manuales de @cvfidel07

Una vez subido el primer commit a `main`:

1. **Cloudflare Pages:**
   - Workers & Pages → Create → Pages → Connect to Git → `govControl`;
   - build `npm run build`, salida `dist`, variable `NODE_VERSION` según `.node-version`;
   - proyecto `govcontrol`.
2. **GitHub App** (D2a):
   - Settings → Developer settings → GitHub Apps → New;
   - nombre `govcontrol-bot`, sin webhook;
   - permisos de repositorio: Contents en Read & write y Pull requests en Read & write;
   - instalarla **solo** en `govControl`;
   - guardar el App ID y una clave privada como secretos del repositorio: `GOVCONTROL_APP_ID` y `GOVCONTROL_APP_PRIVATE_KEY`.
3. **Token de la suscripción de Claude:**
   - en tu PC, `claude setup-token` con tu cuenta Pro;
   - guardar el token como secreto del repositorio `CLAUDE_CODE_OAUTH_TOKEN`;
   - **no** crear también `ANTHROPIC_API_KEY`: si existe, tiene preferencia y se cobra por la API.
4. **Protección de rama** (Settings → Rules → Rulesets → New branch ruleset, objetivo `main`, activo):
   - Restrict deletions;
   - Block force pushes;
   - Require a pull request before merging, **sin aprobaciones obligatorias** (si no, el auto-merge no funciona);
   - Require status checks to pass, con el check del job de «Validar datos»;
   - en la lista de bypass, Repository admin solo para pull requests, para poder fusionar las tuyas.
5. **Repositorio y Actions:**
   - Settings → General → Pull Requests → Allow auto-merge;
   - Settings → Actions → General → Workflow permissions en Read repository contents;
   - Fork pull request workflows → Require approval for all outside collaborators.
6. Lanzar `Revisión semanal` a mano (`workflow_dispatch`) para comprobar que abre la pull request y que se fusiona sola.
7. Tras las primeras semanas, mirar en claude.ai qué parte del límite semanal gasta el análisis y, si hace falta, bajar el máximo de candidatas o cambiar `MODELO_ANALISIS` a Sonnet o Haiku.
8. Cuando haya toma de posesión, poner la fecha en `data/gobierno.json`. Es solo informativa: no cambia los valores base.
