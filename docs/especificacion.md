# govControl — Especificación

30 nov 2026 · @cvfidel07 · Estado: aprobada, con las decisiones cerradas (ver [Decisiones](#decisiones))

## Resumen

govControl es una web pública, abierta y con licencia MIT que sigue al nuevo Gobierno de España salido de las elecciones generales del 29 de noviembre de 2026. Se presupone una coalición PP + Vox, pero el modelo de datos admite cualquier partido.

La web tiene dos secciones:

1. **Promesas.** Lo que prometieron PP y Vox en sus programas, por partido y por temática, y si se han cumplido. Cada promesa cumplida lleva un tick verde y el enlace a la disposición del BOE que la cumple. En la cabecera, junto al logo de cada partido, un porcentaje muestra cuántas de sus promesas están cumplidas.
2. **Indicadores.** Cómo estaba España antes del nuevo Gobierno (economía, empleo, calidad de vida, libertades, convivencia…) según fuentes oficiales e índices internacionales, y cómo evoluciona.

Las dos secciones se actualizan solas una vez a la semana, cada sábado. Cada actualización llega por una pull request que se fusiona sola si pasa la validación. @cvfidel07 la revisa después y corrige lo que haga falta con otra pull request.

**Objetivos:**

1. Ver de un vistazo el grado de cumplimiento de cada partido.
2. Poder comprobar cada dato: toda promesa cita su página del programa y toda promesa cumplida enlaza a su prueba (el BOE o una noticia).
3. Comparar cada indicador con su valor de partida, que es fijo y no se puede cambiar.
4. Total transparencia: el código, los datos y el historial de cambios están en el repositorio público.
5. Coste 0 USD al mes: alojamiento gratuito y análisis semanal con la suscripción Claude Pro de @cvfidel07 (ver [Coste](#coste)).

## Principios editoriales

Al ser una web sobre política, la credibilidad depende de la neutralidad. Estos principios se publican en la página de metodología y guían todo lo demás:

- **El mismo criterio para todos los partidos.** Mismas reglas de extracción, de estado y de cálculo del porcentaje.
- **Sin opinión.** Las promesas se citan de forma literal o con un resumen fiel, junto a la página del programa. Los textos de la web describen, no valoran.
- **Todo con fuente.** Ninguna promesa sin página del programa, ninguna promesa cumplida sin prueba (disposición del BOE o noticia), ningún indicador sin fuente y fecha.
- **Revisión humana a posteriori.** La revisión semanal se publica sola si pasa la validación. Una persona la revisa después y corrige los errores con una pull request que queda en el historial público (ver [Flujo de actualización](#flujo-de-actualización-semanal)).
- **Correlación no es causalidad.** Los indicadores muestran cómo evoluciona el país durante el mandato, no que el Gobierno sea el único responsable. La web lo dice de forma explícita.
- **Independencia.** Aviso visible de que la web no está afiliada a ningún partido ni institución.

## Alcance

| Entra en v1 | Fuera de v1 |
| --- | --- |
| Promesas de PP y Vox de sus programas para el 29-N | Acuerdo de coalición o de investidura (se puede añadir como tercera fuente más adelante) |
| Estado de cada promesa con evidencias del BOE | Seguimiento de leyes en trámite en el Congreso |
| Indicadores con valor base fijo y valor actual | Gráficas históricas por indicador (los datos se guardan desde el principio para hacerlo después) |
| Revisión semanal automática por pull request con auto-merge | Publicación sin pasar por pull request ni validación |
| Modo claro y oscuro | Traducciones; la web está en español |
| Páginas de metodología y de información | Comentarios, cuentas de usuario, newsletter |

## Sección «Promesas»

### Estructura

```
▸ PP   ██████░░░░ 12 %          (sección expandible por partido)
    ▸ Economía y fiscalidad   3 de 24 cumplidas   (expandible por temática)
        ✔ Deflactar el IRPF…          BOE-A-2027-01234 ↗
        ◐ Reducir el número de ministerios…   (en trámite)
        ○ …
    ▸ Vivienda   0 de 11
▸ Vox  ███░░░░░░░  7 %
```

- Cada partido es una sección desplegable (`<details>`) y, dentro, cada temática también.
- Al pulsar el logo de un partido en la cabecera, la web baja a su sección y la abre.
- Una barra de filtros permite mostrar todos los estados o solo los cumplidos, en trámite o pendientes, y expandir o contraer todo.
- Cada temática muestra su resumen «X de N cumplidas» sin necesidad de abrirla.

### Estados de una promesa

| Estado | Icono | Significado |
| --- | --- | --- |
| `pendiente` | ○ gris | Sin ninguna medida publicada |
| `en-tramite` | ◐ ámbar | Hay un primer paso en el BOE (anteproyecto, real decreto parcial, convocatoria…), pero no se cumple aún |
| `cumplida` | ✔ verde | Una o varias disposiciones del BOE (o, si no hay BOE, noticias) la cumplen por completo |
| `incumplida` | ✕ rojo | Se ha hecho lo contrario o ya es imposible cumplirla. Solo se marca a mano y con justificación |

El estado nunca se transmite solo con el color: siempre va con icono y texto, también por accesibilidad.

### Porcentaje de la cabecera

`% cumplidas = promesas cumplidas / promesas totales del partido`, redondeado a entero. Las promesas totales incluyen las incumplidas, y las que están en trámite no suman (D3). Se calcula en el build, nunca a mano. Junto al logo se muestra como un anillo o una barra que se va llenando con el color del partido. Al pasar el ratón por encima aparece el desglose por estados.

### Qué cuenta como promesa

- Solo las medidas **concretas y verificables** del programa electoral oficial: «bajar el IVA de la luz al 5 %» sí; «impulsar la prosperidad» no.
- De todas las medidas verificables se publican las **más relevantes en el contexto actual** (entre 40 y 60 por partido), con el mismo criterio para los dos partidos. El criterio se publica en la página de metodología. Las medidas que se quedan fuera se listan, con su página y el motivo, en `docs/promesas-descartadas-pp.md` y `docs/promesas-descartadas-vox.md`.
- Cada promesa guarda el texto literal (o un resumen fiel si es muy largo), la página del programa y su tipo:
  - `normativa`: se cumple con una norma o un acto publicado en el BOE;
  - `presupuestaria`: depende de los Presupuestos Generales del Estado (también salen en el BOE);
  - `resultado`: un objetivo medible, como «bajar el paro al 8 %». Su prueba es una noticia o un dato oficial enlazado, igual que las promesas que no pasan por el BOE.
- Las evidencias son de dos clases: `boe` (disposición con su id) o `noticia` (medio y URL). Las promesas `normativa` y `presupuestaria` solo se dan por cumplidas con una evidencia `boe`.
- Las promesas que coinciden en los dos programas se registran en cada partido por separado. La misma disposición del BOE puede cumplir las de ambos.

## Sección «Indicadores»

### Estructura

Tablas por temática, también desplegables. Cada fila tiene esta forma:

| Indicador | Valor base (antes del Gobierno) | Valor actual | Variación | Fuente |
| --- | --- | --- | --- | --- |
| Tasa de paro (EPA) | 10,5 % · T3 2026 | 10,1 % · T1 2027 | ▼ 0,4 pp (mejora) | INE ↗ |

- La variación se colorea según el sentido del indicador (`sube-mejor` o `baja-mejor`): verde si mejora y rojo si empeora, siempre con flecha y texto. Algunos indicadores, como la población extranjera, son `neutro` y no se colorean.
- El valor base y el actual muestran el periodo al que se refieren, no solo la fecha de publicación.
- Bajo la tabla, una nota con la fecha de la última actualización.

### Valor base

- El **valor base** es el último dato publicado a **30 de noviembre de 2026**, el día siguiente a las elecciones. Es una referencia y no se espera a la toma de posesión (D5).
- Se fija una sola vez, al crear el indicador, y no se puede cambiar: la acción de CI falla si una pull request modifica el bloque `base` de un indicador que ya existía.
- Si más adelante se añade un indicador nuevo, su base es el último dato publicado a 30-11-2026, aunque se busque después.

### Indicadores de la v1

Lista inicial. La fase de investigación del [plan de implementación](plan-implementacion.md) confirmó, para cada uno, la fuente exacta, el periodo y si tiene API. La lista vigente, con esos detalles, está en `data/indicadores/`. Diferencias con esta tabla:

- **Democracy Index (EIU):** pendiente. El informe solo se descarga con un formulario de registro y la prensa da cifras distintas (ver `docs/pendientes.md`).
- **Calificación soberana:** un indicador por agencia, en una escala de 1 a 22 (AAA = 22) con la nota como etiqueta.
- **Tasa de criminalidad:** Interior solo publica la tasa de criminalidad convencional (la cibercriminalidad va aparte), así que se usa esa.
- **Periodicidad:** el abandono escolar temprano es anual (el ministerio solo publica medias anuales) y PISA es irregular.
- **Acumulados anuales** (víctimas de violencia de género, llegadas irregulares): se usa el total del último año completo.

| Temática | Indicador | Fuente | Periodicidad | Sentido |
| --- | --- | --- | --- | --- |
| Economía | PIB, variación interanual | INE (Contabilidad Nacional Trimestral) | Trimestral | sube-mejor |
| Economía | PIB per cápita en PPA (UE = 100) | Eurostat | Anual | sube-mejor |
| Economía | Deuda pública (% del PIB) | Banco de España | Trimestral | baja-mejor |
| Economía | Déficit público (% del PIB) | IGAE / Eurostat | Trimestral o anual | baja-mejor |
| Economía | Inflación (IPC, interanual) | INE | Mensual | baja-mejor |
| Economía | Prima de riesgo (bono a 10 años frente a Alemania) | Banco de España / BCE | Diaria (último cierre de la semana) | baja-mejor |
| Economía | Calificación soberana (S&P, Moody's, Fitch, DBRS) | Agencias | Cuando cambia | sube-mejor |
| Empleo | Tasa de paro (EPA) | INE | Trimestral | baja-mejor |
| Empleo | Paro juvenil (menores de 25) | Eurostat | Mensual | baja-mejor |
| Empleo | Afiliados a la Seguridad Social | Ministerio de Inclusión | Mensual | sube-mejor |
| Empleo | Salario medio bruto | INE | Anual | sube-mejor |
| Vivienda | Índice de Precios de Vivienda | INE | Trimestral | neutro |
| Vivienda | Índice de precios del alquiler | INE | Anual | baja-mejor |
| Social | Tasa AROPE (riesgo de pobreza o exclusión) | INE (ECV) | Anual | baja-mejor |
| Social | Índice de Gini | INE / Eurostat | Anual | baja-mejor |
| Social | Tasa de fecundidad | INE | Anual | sube-mejor |
| Social | Índice de Desarrollo Humano | PNUD | Anual | sube-mejor |
| Social | World Happiness Report (puntuación) | WHR | Anual | sube-mejor |
| Sanidad | Espera media para cirugía (días) | Ministerio de Sanidad | Semestral | baja-mejor |
| Sanidad | Esperanza de vida al nacer | INE | Anual | sube-mejor |
| Educación | Abandono escolar temprano | Ministerio de Educación (EPA) | Trimestral | baja-mejor |
| Educación | PISA (media de matemáticas, lectura y ciencias) | OCDE | Trienal | sube-mejor |
| Instituciones | Democracy Index | EIU | Anual | sube-mejor |
| Instituciones | Freedom in the World | Freedom House | Anual | sube-mejor |
| Instituciones | Liberal Democracy Index | V-Dem | Anual | sube-mejor |
| Instituciones | Índice de Percepción de la Corrupción | Transparency International | Anual | sube-mejor |
| Instituciones | Rule of Law Index | World Justice Project | Anual | sube-mejor |
| Libertades | Clasificación mundial de libertad de prensa | RSF | Anual | baja-mejor (posición) |
| Convivencia | Global Peace Index | Institute for Economics & Peace | Anual | baja-mejor |
| Convivencia | Rainbow Map (derechos LGTBI) | ILGA-Europe | Anual | sube-mejor |
| Convivencia | Índice de Igualdad de Género | EIGE | Anual | sube-mejor |
| Convivencia | Víctimas mortales por violencia de género (acumulado anual) | Ministerio de Igualdad | Mensual | baja-mejor |
| Seguridad | Tasa de criminalidad (infracciones por 1.000 habitantes) | Ministerio del Interior | Trimestral | baja-mejor |
| Seguridad | Delitos de odio registrados | Ministerio del Interior | Anual | baja-mejor |
| Inmigración | Población extranjera residente | INE | Trimestral | neutro |
| Inmigración | Llegadas irregulares (acumulado anual) | Ministerio del Interior | Quincenal | neutro |
| Energía y clima | Renovables en la generación eléctrica (%) | Red Eléctrica | Mensual | sube-mejor |
| Energía y clima | Emisiones de gases de efecto invernadero | MITECO / Eurostat | Anual | baja-mejor |
| Energía y clima | Precio medio de la electricidad en el mercado mayorista | OMIE | Mensual | baja-mejor |

Los indicadores que se publican cada año no cambian en la mayoría de las revisiones semanales. La revisión solo actualiza un indicador cuando su fuente ha publicado un dato nuevo, y lo indica en la pull request.

## Flujo de actualización semanal

```
Sábado 08:00 UTC ─ GitHub Actions (cron), después de que se renueve el límite semanal de Claude Pro
  │
  ├─ 1. BOE: descarga los sumarios de domingo a sábado (API de datos abiertos del BOE)
  ├─ 2. Prefiltro por algoritmo: secciones I, III y V.B, palabras clave y departamentos de cada promesa
  ├─ 3. Análisis de cada candidata frente al catálogo de promesas  ← Claude Code Action (D1)
  ├─ 4. Indicadores: consulta las APIs (INE, Eurostat, BdE, Banco Mundial…) y guarda solo los datos nuevos
  ├─ 5. Escribe los cambios en data/ y el informe en data/revisiones/AAAA-MM-DD.json
  └─ 6. Abre la pull request «Revisión semanal AAAA-MM-DD» con un resumen legible y activa el auto-merge
          │
          ├─ La acción «Validar datos» construye la web y comprueba que los valores base no cambian
          ├─ Si pasa, se fusiona sola → Cloudflare Pages publica
          └─ @cvfidel07 la revisa cuando puede y corrige con otra pull request
```

- Se abre una pull request **todas las semanas**, aunque no haya cambios en promesas ni indicadores: siempre lleva al menos el informe de la semana.
- La pull request lista cada cambio: la promesa, el estado anterior y el nuevo, la prueba con su enlace, la justificación y el grado de confianza.
- El BOE se publica de lunes a sábado. La revisión del sábado cubre esa semana, sábado incluido.
- También se puede lanzar a mano (`workflow_dispatch`) con un rango de fechas, para repetir una semana o rellenar un hueco.
- No hay registro aparte de disposiciones revisadas. El informe de cada semana guarda el rango de fechas y el análisis de cada candidata, y la siguiente revisión empieza donde terminó la última.

### Paso 3: análisis (decisión D1)

El algoritmo reduce cientos de disposiciones a unas decenas de candidatas. Después, Claude lee el texto de cada una frente al catálogo de promesas y escribe un JSON con las coincidencias, el estado propuesto, la justificación y la confianza. El script valida ese JSON con Zod antes de aplicar nada.

- Claude se ejecuta con la **Claude Code Action** de GitHub y la suscripción Claude Pro de @cvfidel07 (secreto `CLAUDE_CODE_OAUTH_TOKEN`), sin coste extra.
- Unas instrucciones de análisis versionadas en el repositorio (`docs/criterios-analisis.md`) le marcan las reglas: cumplir frente a dar un primer paso, no inferir intenciones y citar el texto.
- El modelo es configurable. Se empieza con Opus 5.5 y se pasa a Sonnet o Haiku si el gasto del límite semanal es demasiado alto.
- Interruptor: con `CLAUDE_CODE_OAUTH_TOKEN` se usa la suscripción; con `ANTHROPIC_API_KEY` se usa la API de pago; sin ninguno de los dos, solo el algoritmo. Nunca deben existir los dos secretos a la vez.
- **Qué se aplica solo.** Como no hay revisión antes de publicar, solo se aplica de forma automática:
  - «cumplida» con confianza alta;
  - «en trámite» con confianza alta o media.

  El resto de propuestas se lista en la pull request para revisarlas a mano. Nunca se marca `incumplida` ni se deshace un `cumplida` de forma automática. En el modo de solo algoritmo no se cambia ninguna promesa: la pull request solo lista las candidatas, porque sus falsos positivos se publicarían sin revisión.

## Arquitectura técnica

Se sigue el mismo proceso que en FGC España Live (`fgcEventWeb`):

| Pieza | Elección |
| --- | --- |
| Framework | Astro (estático), TypeScript estricto |
| Datos | Archivos JSON en `data/`, validados con Zod (`astro/zod`) en el build. Si un dato está mal, el build falla y dice qué archivo y qué campo corregir |
| Alojamiento | Cloudflare Pages en el plan gratuito, conectado al repositorio. Cada push a `main` se publica y cada rama tiene su URL de preview |
| Funciones de servidor | Ninguna en la v1. La web es 100 % estática y todo se calcula en el build |
| Automatización | GitHub Actions: validación en cada pull request y revisión semanal programada |
| Cambios de datos | Siempre por pull request, igual que los formularios de alta de FGC España Live |

### Modelo de datos

```
data/
  partidos/pp.json                 nombre, siglas, color, logo, programa {título, url, fecha}
  partidos/vox.json
  tematicas.json                   temáticas de promesas (id, corta, nombre) y de indicadores (id, nombre), en orden
  promesas/pp/<tematica>.json      lista de promesas del PP en esa temática
  promesas/vox/<tematica>.json
  indicadores/<id>.json            un archivo por indicador
  gobierno.json                    fecha de la base (2026-11-30), fecha de toma de posesión (informativa), composición
  revisiones/<AAAA-MM-DD>.json     informe de cada revisión semanal: rango, candidatas y su análisis, cambios, modelo usado
```

**Promesa:**

```json
{
  "id": "pp-eco-003",
  "texto": "Deflactar la tarifa del IRPF para compensar la inflación.",
  "literal": true,
  "pagina": 42,
  "tipo": "normativa",
  "estado": "cumplida",
  "evidencias": [
    {
      "clase": "boe",
      "boe": "BOE-A-2027-01234",
      "fecha": "2027-03-14",
      "titulo": "Real Decreto-ley 3/2027, de 13 de marzo, …",
      "url": "https://www.boe.es/diario_boe/txt.php?id=BOE-A-2027-01234",
      "nota": "El artículo 2 actualiza la tarifa en un 4 %.",
      "origen": "revision-2027-03-19"
    }
  ],
  "palabrasClave": ["IRPF", "tarifa", "deflactación"],
  "departamentos": ["Ministerio de Hacienda"],
  "actualizado": "2027-03-19"
}
```

`departamentos` son palabras clave de los nombres de ministerio (p. ej. «Hacienda»), no nombres completos, porque los ministerios cambian de nombre con cada Gobierno. Una evidencia de clase `noticia` lleva `medio`, `fecha`, `titulo`, `url`, `nota` y `origen`, sin `boe`.

**Indicador:**

```json
{
  "nombre": "Tasa de paro (EPA)",
  "tematica": "empleo",
  "unidad": "%",
  "decimales": 2,
  "sentido": "baja-mejor",
  "fuente": { "nombre": "INE", "url": "https://www.ine.es/…", "api": "ine:EPA…" },
  "periodicidad": "trimestral",
  "base": { "valor": 10.45, "periodo": "2026-T3", "publicado": "2026-10-24" },
  "actual": { "valor": 10.12, "periodo": "2027-T1", "publicado": "2027-04-25" },
  "historico": [{ "valor": 10.45, "periodo": "2026-T3", "publicado": "2026-10-24" }]
}
```

Campos opcionales del indicador:

- `descripcion`;
- `variacion`: `"absoluta"` por defecto, o `"relativa"` para cantidades como personas o euros;
- `fuente.factor`: multiplica el valor de la API; por ejemplo, −1 para guardar el déficit en positivo;
- `etiqueta` en cada dato: el texto que se muestra en lugar del número, como la nota de una calificación;
- `comprobado`: la última vez que se comprobó a mano un indicador sin API;
- `nota`.

El esquema completo está en `src/datos/schema.ts`.

`base` es el último dato publicado a 30-11-2026. `"api"` indica qué adaptador de `scripts/fuentes/` lo actualiza. Si es `null`, el indicador se actualiza a mano o con ayuda de Claude (ver D4).

## Diseño

- **Aspecto sobrio**, como Electomanía o la prensa de referencia: tipografía con serifa para los titulares (p. ej. Source Serif 4) y sin serifa para el texto y las tablas (p. ej. Inter o Public Sans), cifras tabulares, filetes finos, mucho espacio en blanco, sin degradados ni sombras llamativas y un ancho máximo de unos 1.100 px.
- **Color:** paleta neutra. Los colores de los partidos aparecen solo en sus logos y barras de progreso. El verde de «cumplida» es un verde de estado que se distingue del verde de Vox (y siempre lleva icono).
- **Modo claro y oscuro:** sigue la preferencia del sistema por defecto, con un botón que lo cambia y lo recuerda en `localStorage`. Un script en línea dentro de `<head>` evita el parpadeo al cargar.
- **Cabecera:** nombre de la web, logo y porcentaje de cada partido (enlazan a su sección) y fecha de la última revisión. En el móvil se compacta en una fila.
- **Navegación:** dos pestañas o anclas principales, «Promesas» e «Indicadores», más el pie con Metodología, Código fuente (GitHub), Licencia MIT y aviso de independencia.
- **Accesibilidad:** contraste AA en los dos modos, `<details>`/`<summary>` nativos, navegable con teclado y estados que no dependen solo del color.
- **Rendimiento:** sin frameworks de cliente. El poco JS que hay (tema, filtros, abrir la sección desde la cabecera) es vanilla.

## Repositorio, seguridad y despliegue

- **Repositorio público** `cvfidel07/govControl`, con licencia MIT.
- **Fase de pruebas.** Hasta la toma de posesión, la web se publica desde `release/0.1`, que es la rama por defecto. Allí los valores base aún se pueden corregir, y la revisión semanal abre sus pull requests contra la rama desde la que se ejecuta. Lo que publique el BOE antes de `tomaPosesion` no cuenta. El paso a `main` se describe en [guia-toma-de-posesion.md](guia-toma-de-posesion.md) y la configuración, en [configuracion-github.md](configuracion-github.md).
- **Protección de `main`** (ruleset de GitHub):
  - se exige pull request y que la acción «Validar datos» pase;
  - no se exigen aprobaciones, para que funcione el auto-merge de las revisiones semanales;
  - se bloquean el force push y el borrado de la rama;
  - solo @cvfidel07 puede saltarse las reglas, y solo para fusionar pull requests.
- **Auto-merge** activado en el repositorio («Allow auto-merge»). La GitHub App lo activa en cada pull request semanal.
- **Permisos de Actions** de solo lectura por defecto (`GITHUB_TOKEN` read-only). Los workflows de pull requests de forks necesitan aprobación.
- **Identidad que abre las pull requests semanales:** una GitHub App propia (D2).
- **Secretos** (en GitHub Actions, nunca en el repo): `GOVCONTROL_APP_ID`, `GOVCONTROL_APP_PRIVATE_KEY` y `CLAUDE_CODE_OAUTH_TOKEN` (o, en su lugar, `ANTHROPIC_API_KEY`).
- **Cloudflare Pages:** proyecto `govcontrol` conectado al repositorio, con build `npm run build`, salida `dist/` y la URL `govcontrol.pages.dev` hasta decidir el dominio (D6).

## Coste

| Concepto | Coste |
| --- | --- |
| Cloudflare Pages (estático, plan gratuito) | 0 USD |
| GitHub Actions (repositorio público) | 0 USD |
| Análisis semanal con Claude (suscripción Claude Pro ya contratada) | 0 USD extra; gasta parte del límite semanal del plan |
| Dominio propio (opcional) | ~10–15 USD al año |

- El análisis corre el sábado por la mañana, justo después de que se renueve el límite semanal, así que no compite con el resto del trabajo de la semana.
- Volumen previsto: hasta 100 disposiciones candidatas por semana, de unos 5.000 tokens cada una. El informe de cada revisión guarda el modelo usado y la duración, y en las primeras ejecuciones se mide qué parte del límite semanal consume. Si es demasiado, se baja el máximo de candidatas o se cambia a Sonnet o Haiku.
- Riesgo: Anthropic ha cambiado varias veces en 2026 las reglas del uso programático de las suscripciones. Si deja de estar permitido, se cambia el secreto por `ANTHROPIC_API_KEY` (del orden de 10–25 USD al mes con Opus 5.5) sin tocar código.

## Decisiones

| # | Pregunta | Decisión |
| --- | --- | --- |
| D1 | ¿Cómo se analiza el BOE? | **Híbrida**: prefiltro por algoritmo y análisis con la Claude Code Action usando la suscripción Pro. Interruptor: suscripción, API de pago o solo algoritmo, según el secreto que exista |
| D2 | ¿Qué identidad abre las pull requests semanales? | **GitHub App propia** instalada solo en este repo: no hace falta otra cuenta, sus tokens duran una hora y sus pull requests sí lanzan la acción de validación |
| D3 | ¿Las promesas en trámite cuentan para el %? | **No**. El % solo cuenta las cumplidas y el denominador incluye las incumplidas. El desglose aparece al pasar el ratón |
| D4 | ¿Cómo se actualizan los índices anuales sin API (EIU, RSF, Freedom House…)? | **A mano** en la v1. La revisión semanal avisa en la pull request cuando toca comprobarlos |
| D5 | ¿Qué fecha separa el «antes»? | **30-11-2026**: el valor base es el último dato publicado ese día, sin esperar a la toma de posesión |
| D6 | Dominio | `govcontrol.pages.dev` mientras se prueba |
| D7 | Logos de los partidos | Logos oficiales, de las webs de los partidos o de Wikimedia Commons, con nota de marcas en el pie. Si hay dudas, siglas con su color |
| D8 | ¿Se incluye el acuerdo de coalición? | Más adelante, cuando exista |
| D9 | ¿Se revisan las pull requests semanales antes de publicar? | **No**: auto-merge si pasa la validación, y revisión de @cvfidel07 a posteriori |
| D10 | ¿Qué promesas se publican? | Las más relevantes en el contexto actual entre las verificables, con el mismo criterio para los dos partidos. Las descartadas quedan listadas para revisión |
| D11 | ¿Cuándo se ejecuta la revisión? | Sábado 08:00 UTC, después de que salga el BOE del sábado y de que se renueve el límite semanal |
