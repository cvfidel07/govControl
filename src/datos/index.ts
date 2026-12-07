// Carga y valida todos los datos de data/ en el build. Si algo está mal, el build falla con un
// único error que lista cada archivo y campo que hay que corregir: Cloudflare no publica nada roto.
import { z } from 'astro/zod';
import { pesoEnTramite } from '../config/site';
import {
  gobiernoSchema,
  indicadorSchema,
  partidoSchema,
  promesasArchivoSchema,
  revisionSchema,
  slug,
  tematicasSchema,
  type EstadoPromesa,
  type Indicador,
  type Promesa,
  type Revision,
} from './schema';
import { simularHistorico } from './simulacion';

export type { Dato, EstadoPromesa, Evidencia, Indicador, Promesa } from './schema';

z.config(z.locales.es());

const archivosPartidos = import.meta.glob('/data/partidos/*.json', { eager: true, import: 'default' });
const archivosPromesas = import.meta.glob('/data/promesas/*/*.json', { eager: true, import: 'default' });
const archivosIndicadores = import.meta.glob('/data/indicadores/*.json', { eager: true, import: 'default' });
const archivosRevisiones = import.meta.glob('/data/revisiones/*.json', { eager: true, import: 'default' });
const archivoTematicas = import.meta.glob('/data/tematicas.json', { eager: true, import: 'default' });
const archivoGobierno = import.meta.glob('/data/gobierno.json', { eager: true, import: 'default' });

const errores: string[] = [];

/** Valida un archivo y, si falla, apunta el error con su ruta. */
function validar<T>(ruta: string, raw: unknown, schema: z.ZodType<T>): T | undefined {
  const r = schema.safeParse(raw);
  if (!r.success) {
    errores.push(`${ruta}:\n${z.prettifyError(r.error)}`);
    return undefined;
  }
  return r.data;
}

/** Valida cada archivo de una carpeta; su id es el nombre del archivo. */
function cargar<T>(archivos: Record<string, unknown>, schema: z.ZodType<T>) {
  const entradas: (T & { id: string })[] = [];
  for (const [ruta, raw] of Object.entries(archivos)) {
    const archivo = ruta.slice(1);
    const id = ruta.split('/').pop()!.replace(/\.json$/, '');
    if (!slug.safeParse(id).success) {
      errores.push(`${archivo}: nombre de archivo no válido (solo minúsculas, números y guiones)`);
      continue;
    }
    const datos = validar(archivo, raw, schema);
    if (datos) entradas.push({ ...datos, id });
  }
  return entradas;
}

function unico<T>(archivos: Record<string, unknown>, ruta: string, schema: z.ZodType<T>): T {
  const raw = archivos[`/${ruta}`];
  if (raw === undefined) {
    throw new Error(`Los datos no son válidos:\n\n${ruta}: falta el archivo`);
  }
  const datos = validar(ruta, raw, schema);
  if (!datos) throw new Error(`Los datos no son válidos:\n\n${errores.join('\n\n')}`);
  return datos;
}

const tematicas = unico(archivoTematicas, 'data/tematicas.json', tematicasSchema);
export const gobierno = unico(archivoGobierno, 'data/gobierno.json', gobiernoSchema);

export const tematicasPromesas = tematicas.promesas;
export const tematicasIndicadores = tematicas.indicadores;

const partidosCargados = cargar(archivosPartidos, partidoSchema);
const partidosPorId = new Map(partidosCargados.map((p) => [p.id, p]));

for (const id of gobierno.partidos) {
  if (!partidosPorId.has(id)) errores.push(`data/gobierno.json: partidos: no existe "data/partidos/${id}.json"`);
}

/** Partidos del Gobierno, en el orden de data/gobierno.json. */
export const partidos = gobierno.partidos.flatMap((id) => partidosPorId.get(id) ?? []);
export type Partido = (typeof partidos)[number];

// --- Indicadores ---

const tematicasIndicadorIds = new Set(tematicasIndicadores.map((t) => t.id));
const indicadores = cargar(archivosIndicadores, indicadorSchema);
for (const ind of indicadores) {
  if (!tematicasIndicadorIds.has(ind.tematica)) {
    errores.push(`data/indicadores/${ind.id}.json: tematica: no existe "${ind.tematica}" en data/tematicas.json → indicadores`);
  }
}
const indicadorIds = new Set(indicadores.map((i) => i.id));

/**
 * true con "npm run dev:simulado": histórico inventado para probar las gráficas en local
 * (src/datos/simulacion.ts). Nunca en un build: import.meta.env.DEV solo es true en el servidor de desarrollo.
 */
export const historicoSimulado = import.meta.env.DEV && import.meta.env.MODE === 'simulado';
if (historicoSimulado) simularHistorico(indicadores, gobierno.fechaBase);

export type IndicadorConId = Indicador & { id: string };

/** Temáticas de indicadores con sus indicadores, en el orden de data/tematicas.json. */
export const indicadoresPorTematica = tematicasIndicadores
  .map((t) => ({
    tematica: t,
    indicadores: indicadores
      .filter((i) => i.tematica === t.id)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')),
  }))
  .filter((g) => g.indicadores.length > 0);

// --- Promesas ---

const tematicaPorId = new Map(tematicasPromesas.map((t) => [t.id, t]));
const idsPromesa = new Map<string, string>();
const promesasPorClave = new Map<string, Promesa[]>();

for (const [ruta, raw] of Object.entries(archivosPromesas)) {
  const archivo = ruta.slice(1);
  const [, , , partido, nombre] = ruta.split('/');
  const tematicaId = nombre!.replace(/\.json$/, '');
  const tematica = tematicaPorId.get(tematicaId);
  if (!partidosPorId.has(partido!)) {
    errores.push(`${archivo}: no existe el partido "${partido}" en data/partidos`);
    continue;
  }
  if (!tematica) {
    errores.push(`${archivo}: no existe la temática "${tematicaId}" en data/tematicas.json → promesas`);
    continue;
  }
  const lista = validar(archivo, raw, promesasArchivoSchema);
  if (!lista) continue;

  lista.forEach((p, i) => {
    const prefijo = `${partido}-${tematica.corta}-`;
    if (!p.id.startsWith(prefijo)) {
      errores.push(`${archivo}: [${i}].id: "${p.id}" tiene que empezar por "${prefijo}"`);
    }
    const repetida = idsPromesa.get(p.id);
    if (repetida) errores.push(`${archivo}: [${i}].id: "${p.id}" ya existe en ${repetida}`);
    idsPromesa.set(p.id, archivo);
    if (p.indicador && !indicadorIds.has(p.indicador)) {
      errores.push(`${archivo}: [${i}].indicador: no existe "data/indicadores/${p.indicador}.json"`);
    }
    // Lo que publicó el Gobierno saliente no cuenta: ninguna evidencia anterior a la toma de posesión.
    const toma = gobierno.tomaPosesion;
    if (toma) {
      p.evidencias.forEach((e, j) => {
        if (e.fecha < toma) {
          errores.push(
            `${archivo}: [${i}].evidencias[${j}]: "${p.id}" tiene una evidencia del ${e.fecha}, anterior a la toma de posesión (${toma}). ` +
              'Ejecuta "npm run limpiar-pruebas" o quítala a mano.',
          );
        }
      });
    }
  });
  promesasPorClave.set(`${partido}/${tematicaId}`, lista);
}

/** Promesas de cada partido agrupadas por temática, en el orden de data/tematicas.json. */
export const promesasPorPartido = new Map(
  partidos.map((p) => [
    p.id,
    tematicasPromesas
      .map((t) => ({ tematica: t, promesas: promesasPorClave.get(`${p.id}/${t.id}`) ?? [] }))
      .filter((g) => g.promesas.length > 0),
  ]),
);

// --- Revisiones ---

const revisiones = cargar(archivosRevisiones, revisionSchema).sort((a, b) => b.fecha.localeCompare(a.fecha));
for (const r of revisiones) {
  if (r.id !== r.fecha) errores.push(`data/revisiones/${r.id}.json: el archivo debe llamarse como su fecha ("${r.fecha}.json")`);
}

/** Última revisión semanal publicada, si la hay. */
export const ultimaRevision: (Revision & { id: string }) | undefined = revisiones[0];

/** Eje X de las gráficas de los indicadores: del inicio de la legislatura a la última revisión. */
export const opcionesGrafico = { inicio: gobierno.fechaBase, fin: ultimaRevision?.fecha ?? gobierno.fechaBase };

if (errores.length > 0) {
  throw new Error(`Los datos no son válidos:\n\n${errores.join('\n\n')}`);
}

// --- Cálculos ---

export interface Resumen {
  total: number;
  cumplidas: number;
  enTramite: number;
  pendientes: number;
  incumplidas: number;
  /** % cumplidas, redondeado a entero (con pesoEnTramite para las promesas en trámite). */
  porcentaje: number;
}

export function resumir(promesas: Promesa[]): Resumen {
  const cuenta = (estado: EstadoPromesa) => promesas.filter((p) => p.estado === estado).length;
  const r = {
    total: promesas.length,
    cumplidas: cuenta('cumplida'),
    enTramite: cuenta('en-tramite'),
    pendientes: cuenta('pendiente'),
    incumplidas: cuenta('incumplida'),
  };
  const porcentaje = r.total === 0 ? 0 : Math.round(((r.cumplidas + pesoEnTramite * r.enTramite) / r.total) * 100);
  return { ...r, porcentaje };
}

export function resumenPartido(id: string): Resumen {
  return resumir((promesasPorPartido.get(id) ?? []).flatMap((g) => g.promesas));
}
