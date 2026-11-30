// Revisión semanal del BOE y de los indicadores. Dos pasos, porque entre ellos analiza Claude
// (la Claude Code Action en GitHub Actions o `claude -p` en local):
//
//   npx tsx scripts/revision-semanal.ts preparar [--desde AAAA-MM-DD] [--hasta AAAA-MM-DD] [--maximo 100] [--umbral 2]
//   npx tsx scripts/revision-semanal.ts aplicar [--sin-claude] [--simular]
//
// "preparar" descarga los sumarios, aplica el prefiltro y deja en .revision/ el material para el
// análisis. "aplicar" valida .revision/analisis.json, aplica los cambios en data/, actualiza los
// indicadores y escribe el informe (data/revisiones/) y el resumen de la pull request.
//
// Variables de entorno que usa "aplicar" para el informe: MODO_ANALISIS (suscripcion | api |
// algoritmo), MODELO_ANALISIS y DURACION_ANALISIS (segundos).
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'astro/zod';
import { analisisSchema, type EstadoPromesa, type Revision } from '../src/datos/schema.ts';
import { actualizarIndicadores } from './actualizar-indicadores.ts';
import {
  TRABAJO,
  cargarPromesas,
  cargarRevisiones,
  escribirJson,
  escribirTexto,
  hoy,
  leerJson,
  opciones,
  ruta,
  sumarDias,
} from './lib/archivos.ts';
import { sumario, textoDisposicion, type Disposicion } from './lib/boe.ts';
import { prefiltrar, type Candidata } from './lib/prefiltro.ts';

const GOBIERNO = leerJson<{ fechaBase: string; tomaPosesion: string | null }>(ruta('data', 'gobierno.json'));

/** Fecha de referencia de la base: si no hay revisiones, se empieza el día siguiente. */
const FECHA_BASE = GOBIERNO.fechaBase;

/**
 * Toma de posesión del Gobierno. Lo que publique antes el Gobierno saliente no cuenta: la revisión no
 * mira el BOE anterior y no se aplica ninguna evidencia de antes. Mientras sea null (pruebas), cuenta todo.
 */
const TOMA_POSESION = GOBIERNO.tomaPosesion;

/** Máximo de caracteres de texto por disposición (~6.000 tokens). Lo que sobra se recorta y se avisa. */
const MAX_CARACTERES = 24_000;

/** Puntuación mínima del prefiltro por defecto: una palabra clave en el título (--umbral para cambiarla). */
const UMBRAL = 2;

const REPO_URL = 'https://github.com/cvfidel07/govControl';

interface Preparacion {
  fecha: string;
  desde: string;
  hasta: string;
  diasConBoe: number;
  disposicionesRevisadas: number;
  candidatas: (Candidata & { recortada: boolean })[];
  avisos: string[];
}

const ARCHIVO_PREPARACION = join(TRABAJO, 'preparacion.json');
const ARCHIVO_ANALISIS = join(TRABAJO, 'analisis.json');

// ---------------------------------------------------------------- preparar

async function preparar(args: string[]) {
  const op = opciones(args);
  const fecha = hoy();
  const revisiones = cargarRevisiones();
  let desde = op.valor('desde') ?? sumarDias(revisiones.at(-1)?.hasta ?? FECHA_BASE, 1);
  const avisos: string[] = [];
  if (TOMA_POSESION && desde < TOMA_POSESION) {
    avisos.push(`El BOE anterior a la toma de posesión (${TOMA_POSESION}) no se revisa: se empieza ese día en lugar del ${desde}.`);
    desde = TOMA_POSESION;
  }
  const hasta = op.valor('hasta') ?? fecha;
  const maximo = Number(op.valor('maximo') ?? 100);
  const umbral = Number(op.valor('umbral') ?? UMBRAL);
  if (desde > hasta) throw new Error(`Rango vacío: desde ${desde} hasta ${hasta}. ¿Ya se revisó esta semana?`);

  rmSync(TRABAJO, { recursive: true, force: true });

  console.log(`Revisando el BOE del ${desde} al ${hasta}…`);
  const disposiciones: Disposicion[] = [];
  let diasConBoe = 0;
  for (let dia = desde; dia <= hasta; dia = sumarDias(dia, 1)) {
    const lista = await sumario(dia);
    if (lista === null) continue;
    diasConBoe++;
    disposiciones.push(...lista);
  }
  console.log(`${diasConBoe} días con BOE y ${disposiciones.length} disposiciones en las secciones revisadas.`);

  const promesas = cargarPromesas().flatMap((a) => a.promesas);
  const candidatas = prefiltrar(disposiciones, promesas, umbral, maximo);
  const totalSobreUmbral = prefiltrar(disposiciones, promesas, umbral, Infinity).length;
  if (totalSobreUmbral > candidatas.length) {
    avisos.push(`El prefiltro encontró ${totalSobreUmbral} candidatas; solo se analizan las ${maximo} con más puntuación.`);
  }
  console.log(`${candidatas.length} candidatas pasan el prefiltro.`);

  const conTexto: Preparacion['candidatas'] = [];
  for (const c of candidatas) {
    let texto: string;
    try {
      texto = await textoDisposicion(c.urlXml);
    } catch (e) {
      avisos.push(`${c.boe}: no se pudo descargar el texto (${e instanceof Error ? e.message : String(e)}); no se analiza.`);
      continue;
    }
    const recortada = texto.length > MAX_CARACTERES;
    if (recortada) {
      avisos.push(`${c.boe}: texto recortado a ${MAX_CARACTERES.toLocaleString('es-ES')} de ${texto.length.toLocaleString('es-ES')} caracteres.`);
      texto = `${texto.slice(0, MAX_CARACTERES)}\n\n[TEXTO RECORTADO: el resto de la disposición no se incluye]`;
    }
    escribirTexto(
      join(TRABAJO, 'candidatas', `${c.boe}.txt`),
      `${c.boe}\n${c.titulo}\nDepartamento: ${c.departamento}\nFecha: ${c.fecha}\nURL: ${c.url}\n\n${texto}\n`,
    );
    conTexto.push({ ...c, recortada });
  }

  const catalogo = cargarPromesas().flatMap((a) =>
    a.promesas
      .filter((p) => p.estado === 'pendiente' || p.estado === 'en-tramite')
      .map((p) => ({ id: p.id, partido: a.partido, tipo: p.tipo, estado: p.estado, texto: p.texto })),
  );
  escribirJson(join(TRABAJO, 'catalogo.json'), catalogo);
  escribirJson(
    join(TRABAJO, 'candidatas.json'),
    conTexto.map((c) => ({
      boe: c.boe,
      titulo: c.titulo,
      departamento: c.departamento,
      archivo: `.revision/candidatas/${c.boe}.txt`,
      promesasSugeridas: c.promesas.map((p) => p.id),
    })),
  );
  escribirTexto(join(TRABAJO, 'instrucciones.md'), instrucciones(conTexto.length));

  const prep: Preparacion = {
    fecha,
    desde,
    hasta,
    diasConBoe,
    disposicionesRevisadas: disposiciones.length,
    candidatas: conTexto,
    avisos,
  };
  escribirJson(ARCHIVO_PREPARACION, prep);
  for (const a of avisos) console.log(`⚠ ${a}`);
  console.log(`Material para el análisis en .revision/ (${conTexto.length} disposiciones).`);
}

function instrucciones(n: number): string {
  const criterios = readFileSync(ruta('docs', 'criterios-analisis.md'), 'utf8');
  return `# Análisis semanal del BOE para govControl

Tienes que analizar ${n} disposiciones del BOE frente al catálogo de promesas electorales.

## Archivos

- \`.revision/catalogo.json\`: promesas pendientes y en trámite (id, partido, tipo, estado, texto).
- \`.revision/candidatas.json\`: las disposiciones que hay que analizar, con la ruta de su texto y las promesas que sugiere el prefiltro (son solo una pista: compara cada disposición con todo el catálogo).
- \`.revision/candidatas/<id>.txt\`: el texto de cada disposición.

Lee el catálogo una vez y después cada disposición. No uses ninguna otra fuente ni busques en internet.

${criterios}

## Salida

Escribe **un solo archivo**, \`.revision/analisis.json\`, con este formato exacto (JSON válido, sin comentarios):

\`\`\`json
{
  "disposiciones": [
    {
      "boe": "BOE-A-2027-1234",
      "coincidencias": [
        {
          "promesa": "pp-eco-003",
          "estadoPropuesto": "en-tramite",
          "justificacion": "Una o dos frases que expliquen por qué esta disposición da un paso o cumple la promesa.",
          "cita": "Fragmento literal y breve de la disposición que lo demuestra.",
          "confianza": "alta"
        }
      ]
    }
  ]
}
\`\`\`

- Incluye **todas** las disposiciones de \`candidatas.json\`, también las que no tienen ninguna coincidencia (con \`"coincidencias": []\`).
- \`estadoPropuesto\` es \`"en-tramite"\` o \`"cumplida"\`. \`confianza\` es \`"alta"\`, \`"media"\` o \`"baja"\`.
- \`promesa\` es un id que existe en el catálogo.
- No modifiques ningún otro archivo.
`;
}

// ---------------------------------------------------------------- aplicar

const ORDEN: Record<EstadoPromesa, number> = { pendiente: 0, 'en-tramite': 1, cumplida: 2, incumplida: -1 };

/**
 * Con auto-merge no hay revisión antes de publicar, así que solo se aplica lo que tiene confianza
 * suficiente: "cumplida" con confianza alta y "en trámite" con alta o media. El resto solo se informa.
 */
function seAplica(estado: 'en-tramite' | 'cumplida', confianza: 'alta' | 'media' | 'baja') {
  return estado === 'cumplida' ? confianza === 'alta' : confianza !== 'baja';
}

async function aplicar(args: string[]) {
  const op = opciones(args);
  const simular = op.bandera('simular');
  const sinClaude = op.bandera('sin-claude');
  if (!existsSync(ARCHIVO_PREPARACION)) throw new Error('No hay .revision/preparacion.json: ejecuta antes "preparar".');
  const prep = leerJson<Preparacion>(ARCHIVO_PREPARACION);
  const avisos = [...prep.avisos];
  const origen = `revision-${prep.fecha}`;

  const modo: Revision['modo'] = sinClaude
    ? 'algoritmo'
    : process.env.MODO_ANALISIS === 'api'
      ? 'api'
      : process.env.MODO_ANALISIS === 'algoritmo'
        ? 'algoritmo'
        : 'suscripcion';

  // --- Análisis de Claude ---
  let analisis: z.infer<typeof analisisSchema> = { disposiciones: [] };
  if (modo !== 'algoritmo' && prep.candidatas.length > 0) {
    if (!existsSync(ARCHIVO_ANALISIS)) {
      avisos.push('Claude no escribió .revision/analisis.json: no se cambia ninguna promesa esta semana.');
    } else {
      const r = analisisSchema.safeParse(leerJson(ARCHIVO_ANALISIS));
      if (r.success) {
        analisis = r.data;
      } else {
        avisos.push(`El análisis de Claude no es válido y no se aplica:\n${z.prettifyError(r.error)}`);
      }
    }
  } else if (prep.candidatas.length > 0) {
    avisos.push('Revisión sin Claude: las candidatas del prefiltro se listan, pero no se cambia ninguna promesa automáticamente.');
  }

  const candidatasPorId = new Map(prep.candidatas.map((c) => [c.boe, c]));
  const archivos = cargarPromesas();
  const promesaPorId = new Map(
    archivos.flatMap((a) => a.promesas.map((p, i) => [p.id, { archivo: a, indice: i, promesa: p }] as const)),
  );
  const coincidenciasPorBoe = new Map<string, Revision['candidatas'][number]['coincidencias']>();
  const cambios: Revision['cambiosPromesas'] = [];
  const tocados = new Set<(typeof archivos)[number]>();

  for (const d of analisis.disposiciones) {
    const candidata = candidatasPorId.get(d.boe);
    if (!candidata) {
      avisos.push(`El análisis cita ${d.boe}, que no estaba entre las candidatas: se ignora.`);
      continue;
    }
    const validas = d.coincidencias.filter((c) => {
      if (promesaPorId.has(c.promesa)) return true;
      avisos.push(`${d.boe}: la promesa "${c.promesa}" no existe; se ignora.`);
      return false;
    });
    coincidenciasPorBoe.set(d.boe, validas);

    for (const c of validas) {
      const ref = promesaPorId.get(c.promesa)!;
      const actual = ref.promesa.estado;
      if (actual === 'incumplida' || actual === 'cumplida') continue; // Nunca se tocan automáticamente.
      if (!seAplica(c.estadoPropuesto, c.confianza)) continue;
      if (TOMA_POSESION && candidata.fecha < TOMA_POSESION) {
        avisos.push(`${d.boe}: es anterior a la toma de posesión (${TOMA_POSESION}); no se aplica a ${c.promesa}.`);
        continue;
      }
      if (ref.promesa.evidencias.some((e) => e.clase === 'boe' && e.boe === d.boe)) continue;

      const nuevo = ORDEN[c.estadoPropuesto] > ORDEN[actual] ? c.estadoPropuesto : actual;
      const crudo = ref.archivo.crudo[ref.indice]!;
      const evidencias = (crudo.evidencias as unknown[] | undefined) ?? [];
      crudo.evidencias = [
        ...evidencias,
        {
          clase: 'boe',
          boe: d.boe,
          fecha: candidata.fecha,
          titulo: candidata.titulo,
          url: candidata.url,
          nota: c.justificacion,
          origen,
        },
      ];
      crudo.estado = nuevo;
      crudo.actualizado = prep.fecha;
      // Para que una segunda coincidencia de la misma semana vea el estado nuevo.
      ref.promesa.estado = nuevo;
      ref.promesa.evidencias = [...ref.promesa.evidencias, { clase: 'boe', boe: d.boe, fecha: candidata.fecha, titulo: candidata.titulo, url: candidata.url, origen }];
      tocados.add(ref.archivo);
      cambios.push({
        promesa: c.promesa,
        antes: actual,
        despues: nuevo,
        boe: d.boe,
        url: candidata.url,
        titulo: candidata.titulo,
        justificacion: c.justificacion,
        cita: c.cita,
        confianza: c.confianza,
      });
    }
  }

  const faltan = prep.candidatas.filter((c) => !coincidenciasPorBoe.has(c.boe));
  if (modo !== 'algoritmo' && analisis.disposiciones.length > 0 && faltan.length > 0) {
    avisos.push(`El análisis no incluye ${faltan.length} candidatas: ${faltan.map((c) => c.boe).join(', ')}.`);
  }

  if (!simular) for (const a of tocados) escribirJson(a.archivo, a.crudo);

  // --- Indicadores ---
  const ind = await actualizarIndicadores({ simular });
  avisos.push(...ind.avisos);

  const duracion = Number(process.env.DURACION_ANALISIS);
  const revision: Revision = {
    fecha: prep.fecha,
    desde: prep.desde,
    hasta: prep.hasta,
    modo,
    modelo: modo === 'algoritmo' ? null : (process.env.MODELO_ANALISIS ?? null),
    duracionSegundos: Number.isFinite(duracion) && duracion > 0 ? duracion : null,
    diasConBoe: prep.diasConBoe,
    disposicionesRevisadas: prep.disposicionesRevisadas,
    candidatas: prep.candidatas.map((c) => ({
      boe: c.boe,
      titulo: c.titulo,
      departamento: c.departamento,
      puntuacion: c.puntuacion,
      recortada: c.recortada,
      coincidencias: coincidenciasPorBoe.get(c.boe) ?? [],
    })),
    cambiosPromesas: cambios,
    cambiosIndicadores: ind.cambios,
    revisarAMano: ind.revisarAMano,
    avisos,
  };

  const resumen = resumenMarkdown(revision, promesaPorId);
  if (simular) {
    console.log(resumen);
    return;
  }
  escribirJson(ruta('data', 'revisiones', `${revision.fecha}.json`), revision);
  escribirTexto(join(TRABAJO, 'resumen.md'), resumen);
  console.log(`Informe en data/revisiones/${revision.fecha}.json y resumen en .revision/resumen.md.`);
  console.log(`${cambios.length} cambios de promesas y ${ind.cambios.length} indicadores actualizados.`);
}

const celda = (s: string) => s.replaceAll('|', '\\|').replaceAll('\n', ' ');

function resumenMarkdown(r: Revision, promesas: Map<string, { promesa: { texto: string } }>): string {
  const l: string[] = [];
  const modo = { suscripcion: 'Claude (suscripción)', api: 'Claude (API)', algoritmo: 'solo algoritmo' }[r.modo];
  l.push(`Revisión semanal del BOE del **${r.desde}** al **${r.hasta}** y de los indicadores.`, '');
  l.push(
    `- ${r.diasConBoe} días con BOE, ${r.disposicionesRevisadas} disposiciones en las secciones revisadas y ${r.candidatas.length} candidatas tras el prefiltro.`,
    `- Análisis: ${modo}${r.modelo ? ` (\`${r.modelo}\`)` : ''}${r.duracionSegundos ? `, ${Math.round(r.duracionSegundos / 60)} min` : ''}.`,
    `- Informe completo: [\`data/revisiones/${r.fecha}.json\`](${REPO_URL}/blob/${process.env.GITHUB_REF_NAME ?? 'main'}/data/revisiones/${r.fecha}.json).`,
    '',
  );

  l.push('## Promesas', '');
  if (r.cambiosPromesas.length === 0) {
    l.push('Ningún cambio esta semana.', '');
  } else {
    l.push('| Promesa | Antes → después | BOE | Confianza | Justificación |', '| --- | --- | --- | --- | --- |');
    for (const c of r.cambiosPromesas) {
      const texto = promesas.get(c.promesa)?.promesa.texto ?? '';
      const corto = texto.length > 90 ? `${texto.slice(0, 90)}…` : texto;
      l.push(
        `| \`${c.promesa}\` ${celda(corto)} | ${c.antes} → **${c.despues}** | [${c.boe}](${c.url}) | ${c.confianza} | ${celda(c.justificacion)} |`,
      );
    }
    l.push('');
  }

  // Propuestas que no se han aplicado por la confianza: para revisarlas a mano.
  const noAplicadas = r.candidatas.flatMap((c) =>
    c.coincidencias
      .filter((m) => !r.cambiosPromesas.some((x) => x.boe === c.boe && x.promesa === m.promesa))
      .map((m) => ({ ...m, boe: c.boe })),
  );
  if (noAplicadas.length > 0) {
    l.push('### Propuestas no aplicadas (confianza insuficiente o promesa ya cerrada)', '');
    l.push('| Promesa | Propuesta | BOE | Confianza | Justificación |', '| --- | --- | --- | --- | --- |');
    for (const m of noAplicadas) {
      l.push(
        `| \`${m.promesa}\` | ${m.estadoPropuesto} | [${m.boe}](https://www.boe.es/diario_boe/txt.php?id=${m.boe}) | ${m.confianza} | ${celda(m.justificacion)} |`,
      );
    }
    l.push('');
  }

  if (r.modo === 'algoritmo' && r.candidatas.length > 0) {
    l.push('### Candidatas del prefiltro (sin analizar)', '');
    for (const c of r.candidatas.slice(0, 30)) {
      l.push(`- [${c.boe}](https://www.boe.es/diario_boe/txt.php?id=${c.boe}) (${c.puntuacion} puntos): ${c.titulo}`);
    }
    l.push('');
  }

  l.push('## Indicadores', '');
  if (r.cambiosIndicadores.length === 0) {
    l.push('Ningún indicador con datos nuevos.', '');
  } else {
    l.push('| Indicador | Antes | Ahora |', '| --- | --- | --- |');
    for (const c of r.cambiosIndicadores) {
      l.push(`| \`${c.indicador}\` | ${c.antes.valor} (${c.antes.periodo}) | **${c.despues.valor}** (${c.despues.periodo}) |`);
    }
    l.push('');
  }
  if (r.revisarAMano.length > 0) {
    l.push('### Indicadores que toca comprobar a mano', '');
    for (const m of r.revisarAMano) l.push(`- \`${m.indicador}\`: ${m.motivo}`);
    l.push('');
  }

  if (r.avisos.length > 0) {
    l.push('## Avisos', '');
    for (const a of r.avisos) l.push(`- ${a.replaceAll('\n', ' ')}`);
    l.push('');
  }

  l.push(
    '---',
    'Esta pull request se fusiona sola si pasa la validación. Para corregir algo, abre otra pull request que lo cambie en `data/`.',
  );
  return `${l.join('\n')}\n`;
}

// ---------------------------------------------------------------- principal

const [orden, ...resto] = process.argv.slice(2);
try {
  if (orden === 'preparar') await preparar(resto);
  else if (orden === 'aplicar') await aplicar(resto);
  else {
    console.error('Uso: revision-semanal.ts preparar|aplicar [opciones]');
    process.exit(2);
  }
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
