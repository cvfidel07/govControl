// Prefiltro por algoritmo: puntúa cada disposición del BOE frente a las promesas no cumplidas
// por coincidencia de palabras clave en el título y de departamento.
import type { Promesa } from '../../src/datos/schema.ts';
import type { Disposicion } from './boe.ts';

/** Minúsculas y sin tildes, para comparar. */
export const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Coincidencia de palabra completa (que "IVA" no encuentre "privada"). */
function contiene(texto: string, termino: string): boolean {
  const t = normalizar(termino).trim();
  if (!t) return false;
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escapar(t)}($|[^\\p{L}\\p{N}])`, 'u').test(texto);
}

export const PUNTOS_PALABRA = 2;
export const PUNTOS_DEPARTAMENTO = 1;

export interface Candidata extends Disposicion {
  puntuacion: number;
  /** Promesas que han dado coincidencia, de más a menos puntuación. */
  promesas: { id: string; puntuacion: number; palabras: string[] }[];
}

/**
 * Puntúa cada disposición: por cada promesa, 2 puntos por palabra clave en el título y 1 si el
 * departamento coincide (solo cuenta si hay al menos una palabra clave). La puntuación de la
 * disposición es la de su mejor promesa. Pasan las que llegan al umbral, hasta el máximo.
 */
export function prefiltrar(disposiciones: Disposicion[], promesas: Promesa[], umbral: number, maximo: number): Candidata[] {
  const abiertas = promesas.filter((p) => p.estado === 'pendiente' || p.estado === 'en-tramite');
  const candidatas: Candidata[] = [];

  for (const d of disposiciones) {
    const titulo = normalizar(d.titulo);
    const departamento = normalizar(d.departamento);
    const coincidencias: Candidata['promesas'] = [];

    for (const p of abiertas) {
      const palabras = p.palabrasClave.filter((k) => contiene(titulo, k));
      if (palabras.length === 0) continue;
      const enDepartamento = p.departamentos.some((dep) => departamento.includes(normalizar(dep)));
      const puntuacion = palabras.length * PUNTOS_PALABRA + (enDepartamento ? PUNTOS_DEPARTAMENTO : 0);
      coincidencias.push({ id: p.id, puntuacion, palabras });
    }

    if (coincidencias.length === 0) continue;
    coincidencias.sort((a, b) => b.puntuacion - a.puntuacion);
    const puntuacion = coincidencias[0]!.puntuacion;
    if (puntuacion >= umbral) candidatas.push({ ...d, puntuacion, promesas: coincidencias.slice(0, 10) });
  }

  return candidatas.sort((a, b) => b.puntuacion - a.puntuacion || a.boe.localeCompare(b.boe)).slice(0, maximo);
}
