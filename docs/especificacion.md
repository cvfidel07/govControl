# govControl — Especificación

30 nov 2026 · @cvfidel07 · Estado: borrador, con decisiones abiertas (ver [Decisiones](#decisiones))

## Resumen

govControl es una web pública, abierta y con licencia MIT que sigue al nuevo Gobierno de España salido de las elecciones generales del 29 de noviembre de 2026. Se presupone una coalición PP + Vox, pero el modelo de datos admite cualquier partido.

La web tiene dos secciones:

1. **Promesas.** Lo que prometieron PP y Vox en sus programas, por partido y por temática, y si se han cumplido. Cada promesa cumplida lleva un tick verde y el enlace a la disposición del BOE que la cumple. En la cabecera, junto al logo de cada partido, un porcentaje muestra cuántas de sus promesas están cumplidas.
2. **Indicadores.** Cómo estaba España antes del nuevo Gobierno (economía, empleo, calidad de vida, libertades, convivencia…) según fuentes oficiales e índices internacionales, y cómo evoluciona.

Las dos secciones se actualizan solas una vez a la semana, cada viernes. Ninguna actualización se publica directamente: el proceso abre una pull request y solo se publica cuando @cvfidel07 la fusiona.

**Objetivos:**

1. Ver de un vistazo el grado de cumplimiento de cada partido.
2. Poder comprobar cada dato: toda promesa cita su página del programa y toda promesa cumplida enlaza al BOE.
3. Comparar cada indicador con su valor de partida, que es fijo y no se puede cambiar.
4. Total transparencia: el código, los datos y el historial de cambios están en el repositorio público.
5. Coste de alojamiento 0 USD al mes. El único gasto es el análisis semanal con Claude, si se elige (ver [Coste](#coste)).

## Principios editoriales

Al ser una web sobre política, la credibilidad depende de la neutralidad. Estos principios se publican en la página de metodología y guían todo lo demás:

- **El mismo criterio para todos los partidos.** Mismas reglas de extracción, de estado y de cálculo del porcentaje.
- **Sin opinión.** Las promesas se citan de forma literal o con un resumen fiel, junto a la página del programa. Los textos de la web describen, no valoran.
- **Todo con fuente.** Ninguna promesa sin página del programa, ninguna promesa cumplida sin disposición del BOE, ningún indicador sin fuente y fecha.
- **Revisión humana.** La automatización propone y una persona decide (ver [Flujo de actualización](#flujo-de-actualización-semanal)).
- **Correlación no es causalidad.** Los indicadores muestran cómo evoluciona el país durante el mandato, no que el Gobierno sea el único responsable. La web lo dice de forma explícita.
- **Independencia.** Aviso visible de que la web no está afiliada a ningún partido ni institución.

## Alcance

| Entra en v1 | Fuera de v1 |
| --- | --- |
| Promesas de PP y Vox de sus programas para el 29-N | Acuerdo de coalición o de investidura (se puede añadir como tercera fuente más adelante) |
| Estado de cada promesa con evidencias del BOE | Seguimiento de leyes en trámite en el Congreso |
| Indicadores con valor base fijo y valor actual | Gráficas históricas por indicador (los datos se guardan desde el principio para hacerlo después) |
| Revisión semanal automática por pull request | Publicación automática sin revisión |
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
| `cumplida` | ✔ verde | Una o varias disposiciones del BOE la cumplen por completo |
| `incumplida` | ✕ rojo | Se ha hecho lo contrario o ya es imposible cumplirla. Solo se marca a mano y con justificación |

El estado nunca se transmite solo con el color: siempre va con icono y texto, también por accesibilidad.

### Porcentaje de la cabecera

`% cumplidas = promesas cumplidas / promesas totales del partido`, redondeado a entero. Se calcula en el build, nunca a mano. Junto al logo se muestra como un anillo o una barra que se va llenando con el color del partido. Al pasar el ratón por encima aparece el desglose por estados. Contar las promesas en trámite como media promesa es una de las [decisiones abiertas](#decisiones).

### Qué cuenta como promesa

- Solo las medidas **concretas y verificables** del programa electoral oficial: «bajar el IVA de la luz al 5 %» sí; «impulsar la prosperidad» no.
- Cada promesa guarda el texto literal (o un resumen fiel si es muy largo), la página del programa y su tipo:
  - `normativa`: se cumple con una norma o un acto publicado en el BOE;
  - `presupuestaria`: depende de los Presupuestos Generales del Estado (también salen en el BOE);
  - `resultado`: un objetivo medible, como «bajar el paro al 8 %». Se verifica con un indicador de la otra sección, no con el BOE.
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

- El **valor base** es el último dato publicado que se refiere a un periodo anterior a la toma de posesión del nuevo Gobierno.
- Se fija una sola vez y no se puede cambiar: la acción de CI falla si una pull request modifica el bloque `base` de un indicador que ya existía.
- Hasta la toma de posesión, la web muestra los valores actuales con la etiqueta «situación de partida (provisional)».

### Indicadores de la v1

Lista inicial. La fase de investigación del [plan de implementación](plan-implementacion.md) confirma, para cada uno, la fuente exacta, el periodo y si tiene API.

| Temática | Indicador | Fuente | Periodicidad | Sentido |
| --- | --- | --- | --- | --- |
| Economía | PIB, variación interanual | INE (Contabilidad Nacional Trimestral) | Trimestral | sube-mejor |
| Economía | PIB per cápita en PPA (UE = 100) | Eurostat | Anual | sube-mejor |
| Economía | Deuda pública (% del PIB) | Banco de España | Trimestral | baja-mejor |
| Economía | Déficit público (% del PIB) | IGAE / Eurostat | Trimestral o anual | baja-mejor |
| Economía | Inflación (IPC, interanual) | INE | Mensual | baja-mejor |
| Economía | Prima de riesgo (bono a 10 años frente a Alemania) | Banco de España / BCE | Diaria (dato del viernes) | baja-mejor |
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
Viernes 07:00 UTC ─ GitHub Actions (cron)
  │
  ├─ 1. BOE: descarga los sumarios de los últimos 7 días (API de datos abiertos del BOE)
  ├─ 2. Prefiltro por algoritmo: secciones I y III, departamentos y palabras clave de cada promesa
  ├─ 3. Análisis de cada candidata frente al catálogo de promesas  ← algoritmo o Claude (decisión D1)
  ├─ 4. Indicadores: consulta las APIs (INE, Eurostat, BdE, Banco Mundial…) y guarda solo los datos nuevos
  ├─ 5. Escribe los cambios en data/ y un informe en data/revisiones/AAAA-MM-DD.json
  └─ 6. Abre una pull request «Revisión semanal AAAA-MM-DD» con un resumen legible
          │
          ├─ La acción «Validar datos» construye la web y comprueba que los valores base no cambian
          └─ @cvfidel07 revisa y fusiona → Cloudflare Pages publica
```

- La pull request lista cada cambio propuesto: la promesa, el estado anterior y el nuevo, la disposición del BOE con su enlace, la justificación y el grado de confianza. Si no hay cambios, no se abre ninguna pull request, pero el informe de la semana se guarda igual.
- El BOE se publica de lunes a sábado. La revisión del viernes cubre del sábado anterior al viernes.
- También se puede lanzar a mano (`workflow_dispatch`) con un rango de fechas. Así se rellena el periodo desde la toma de posesión o se repite una semana.
- Para que el análisis no se repita, cada disposición revisada queda registrada en `data/boe-revisados.json`.

### Opciones para el paso 3 (decisión D1)

| Opción | Cómo funciona | Calidad | Coste |
| --- | --- | --- | --- |
| A. Solo algoritmo | Cada promesa tiene palabras clave y departamentos. Las coincidencias se proponen como «en trámite» | Baja: muchos falsos positivos y no distingue cumplir de dar un primer paso | 0 USD |
| **B. Híbrida (recomendada)** | El algoritmo reduce cientos de disposiciones a unas decenas de candidatas. Claude lee el texto de cada una frente al catálogo de promesas y devuelve un JSON validado con las coincidencias, el estado propuesto, la justificación y la confianza | Alta, y la revisión humana en la pull request corrige el resto | Del orden de 2–6 USD por semana (ver [Coste](#coste)) |
| C. Solo Claude | Claude lee todos los sumarios completos | Algo más de cobertura que B | Varias veces el coste de B |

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
  tematicas.json                   lista ordenada de temáticas (id, nombre)
  promesas/pp/<tematica>.json      lista de promesas del PP en esa temática
  promesas/vox/<tematica>.json
  indicadores/<id>.json            un archivo por indicador
  gobierno.json                    fecha de toma de posesión (null hasta que la haya), composición
  boe-revisados.json               ids del BOE ya analizados
  revisiones/<AAAA-MM-DD>.json     informe de cada revisión semanal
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
      "boe": "BOE-A-2027-01234",
      "fecha": "2027-03-14",
      "titulo": "Real Decreto-ley 3/2027, de 13 de marzo, …",
      "url": "https://www.boe.es/diario_boe/txt.php?id=BOE-A-2027-01234",
      "nota": "El artículo 2 actualiza la tarifa en un 4 %.",
      "origen": "revision-2027-03-19"
    }
  ],
  "palabrasClave": ["IRPF", "tarifa", "deflactación"],
  "actualizado": "2027-03-19"
}
```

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

`"api"` indica qué adaptador de `scripts/fuentes/` lo actualiza. Si es `null`, el indicador se actualiza a mano o con ayuda de Claude (ver D4).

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
- **Protección de `main`** (ruleset de GitHub):
  - se exige pull request y que la acción «Validar datos» pase;
  - se bloquean el force push y el borrado de la rama;
  - solo @cvfidel07 puede saltarse las reglas, y solo para fusionar pull requests.
- **Permisos de Actions** de solo lectura por defecto (`GITHUB_TOKEN` read-only). Los workflows de pull requests de forks necesitan aprobación.
- **Identidad que abre las pull requests semanales:** decisión D2.
- **Secretos** (en GitHub Actions, nunca en el repo): la credencial de la identidad de D2 y, si D1 = B, `ANTHROPIC_API_KEY`.
- **Cloudflare Pages:** proyecto `govcontrol` conectado al repositorio, con build `npm run build`, salida `dist/` y la URL `govcontrol.pages.dev` hasta decidir el dominio (D6).

## Coste

| Concepto | Coste |
| --- | --- |
| Cloudflare Pages (estático, plan gratuito) | 0 USD |
| GitHub Actions (repositorio público) | 0 USD |
| Análisis semanal con Claude (opción B) | ~2–6 USD por semana, ~10–25 USD al mes (estimación a medir en la primera ejecución) |
| Dominio propio (opcional) | ~10–15 USD al año |

Cómo sale la estimación de la opción B con Claude Opus 5.5 (4 USD por millón de tokens de entrada, 20 USD por millón de salida y 0,20 USD por millón de lecturas de caché):

- unas 100 disposiciones candidatas por semana;
- unos 5.000 tokens de texto por disposición;
- el catálogo de promesas (~15.000 tokens) cacheado;
- unos 1.000 tokens de salida por disposición.

Usar la Batch API la abarata un 50 % a cambio de esperar a que termine el lote. Para limitar el gasto, la clave de Claude va en un workspace propio de la consola de Anthropic con un límite de gasto mensual.

## Decisiones

| # | Pregunta | Opciones | Recomendación |
| --- | --- | --- | --- |
| D1 | ¿Cómo se analiza el BOE? | A solo algoritmo · B híbrida · C solo Claude | **B**. Se implementa con un interruptor: sin `ANTHROPIC_API_KEY`, funciona como A |
| D2 | ¿Qué identidad abre las pull requests semanales? | (a) GitHub App propia instalada solo en este repo · (b) usuario de GitHub genérico con un token *fine-grained* y acceso de colaborador · (c) el `GITHUB_TOKEN` de Actions | **(a) GitHub App**: no hace falta otra cuenta, sus tokens duran una hora, solo puede tocar este repo y, a diferencia de (c), sus pull requests sí lanzan la acción de validación. (b) también vale, pero exige mantener otra cuenta y renovar el token a mano |
| D3 | ¿Las promesas en trámite cuentan para el %? | 0 · 0,5 | **0**: el % solo cuenta las cumplidas, que es lo más fácil de explicar. El desglose aparece al pasar el ratón |
| D4 | ¿Cómo se actualizan los índices anuales sin API (EIU, RSF, Freedom House…)? | A mano · con Claude y búsqueda web una vez al mes | **A mano** en la v1: son unos 10 valores al año. La revisión semanal avisa en la pull request cuando toca comprobarlos |
| D5 | ¿Qué fecha separa el «antes»? | Fecha de las elecciones · toma de posesión | **Toma de posesión**: hasta entonces gobierna el Gobierno en funciones |
| D6 | Dominio | `govcontrol.pages.dev` · dominio propio | `pages.dev` mientras se prueba |
| D7 | Logos de los partidos | Logos oficiales (uso informativo) · solo siglas con su color | Logos oficiales, de las webs de los partidos o de Wikimedia Commons, con nota de marcas en el pie. Si hay dudas, siglas |
| D8 | ¿Se incluye el acuerdo de coalición? | Sí, como tercera fuente · no | Más adelante, cuando exista |
