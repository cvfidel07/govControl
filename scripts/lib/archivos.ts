// Lectura y escritura de los JSON de data/ desde los scripts (fuera de Astro, sin import.meta.glob).
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { z } from 'astro/zod';
import { indicadorSchema, promesasArchivoSchema, revisionSchema, type Indicador, type Promesa, type Revision } from '../../src/datos/schema.ts';

z.config(z.locales.es());

export const RAIZ = process.cwd();
export const DATA = join(RAIZ, 'data');
export const TRABAJO = join(RAIZ, '.revision');

export const ruta = (...partes: string[]) => join(RAIZ, ...partes);
export const relativa = (absoluta: string) => relative(RAIZ, absoluta).replaceAll('\\', '/');

export function leerJson<T = unknown>(archivo: string): T {
  return JSON.parse(readFileSync(archivo, 'utf8')) as T;
}

/** Escribe con 2 espacios y salto de línea final, como el resto de data/. */
export function escribirJson(archivo: string, datos: unknown) {
  mkdirSync(dirname(archivo), { recursive: true });
  writeFileSync(archivo, `${JSON.stringify(datos, null, 2)}\n`);
}

export function escribirTexto(archivo: string, texto: string) {
  mkdirSync(dirname(archivo), { recursive: true });
  writeFileSync(archivo, texto);
}

function validar<T>(archivo: string, datos: unknown, schema: z.ZodType<T>): T {
  const r = schema.safeParse(datos);
  if (!r.success) throw new Error(`${relativa(archivo)}:\n${z.prettifyError(r.error)}`);
  return r.data;
}

const jsonEn = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : []);

export interface ArchivoPromesas {
  archivo: string;
  partido: string;
  tematica: string;
  /** Tal cual está en disco: se modifica y se vuelve a escribir sin añadir campos por defecto. */
  crudo: Record<string, unknown>[];
  promesas: Promesa[];
}

export function cargarPromesas(): ArchivoPromesas[] {
  const base = join(DATA, 'promesas');
  const archivos: ArchivoPromesas[] = [];
  for (const partido of existsSync(base) ? readdirSync(base).sort() : []) {
    for (const nombre of jsonEn(join(base, partido))) {
      const archivo = join(base, partido, nombre);
      const crudo = leerJson<Record<string, unknown>[]>(archivo);
      archivos.push({
        archivo,
        partido,
        tematica: nombre.replace(/\.json$/, ''),
        crudo,
        promesas: validar(archivo, crudo, promesasArchivoSchema),
      });
    }
  }
  return archivos;
}

export interface ArchivoIndicador {
  archivo: string;
  id: string;
  crudo: Record<string, unknown>;
  indicador: Indicador;
}

export function cargarIndicadores(): ArchivoIndicador[] {
  const dir = join(DATA, 'indicadores');
  return jsonEn(dir).map((nombre) => {
    const archivo = join(dir, nombre);
    const crudo = leerJson<Record<string, unknown>>(archivo);
    return { archivo, id: nombre.replace(/\.json$/, ''), crudo, indicador: validar(archivo, crudo, indicadorSchema) };
  });
}

export function cargarRevisiones(): Revision[] {
  const dir = join(DATA, 'revisiones');
  return jsonEn(dir)
    .map((nombre) => validar(join(dir, nombre), leerJson(join(dir, nombre)), revisionSchema))
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
}

/** Fecha de hoy en Madrid (AAAA-MM-DD). */
export function hoy(): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid' }).format(new Date());
}

export function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T12:00:00Z`) - Date.parse(`${desde}T12:00:00Z`)) / 86_400_000);
}

/** Lee las opciones --clave valor y --bandera de la línea de órdenes. */
export function opciones(args: string[]) {
  const valores = new Map<string, string>();
  const banderas = new Set<string>();
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (!a.startsWith('--')) continue;
    const siguiente = args[i + 1];
    if (siguiente !== undefined && !siguiente.startsWith('--')) {
      valores.set(a.slice(2), siguiente);
      i++;
    } else {
      banderas.add(a.slice(2));
    }
  }
  return { valor: (k: string) => valores.get(k), bandera: (k: string) => banderas.has(k) };
}

/** fetch con reintentos y tiempo límite: las APIs públicas fallan a ratos. */
export async function pedir(url: string, init: RequestInit = {}, intentos = 3): Promise<Response> {
  let ultimoError: unknown;
  for (let i = 0; i < intentos; i++) {
    try {
      const res = await fetch(url, {
        ...init,
        headers: { 'User-Agent': 'govControl (revision semanal; +https://github.com/cvfidel07/govControl)', ...init.headers },
        signal: AbortSignal.timeout(30_000),
      });
      if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
      return res;
    } catch (e) {
      ultimoError = e;
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
    }
  }
  throw new Error(`No se pudo consultar ${url}: ${String(ultimoError)}`);
}
