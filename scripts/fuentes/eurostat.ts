// Eurostat, API de difusión (JSON-stat 2.0):
// https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/<dataset>?<filtros>
// "eurostat:<dataset>?<filtros>", con filtros que dejan una sola serie,
// p. ej. "eurostat:une_rt_m?geo=ES&age=Y_LT25&s_adj=SA&sex=T&unit=PC_ACT".
import { hoy, pedir } from '../lib/archivos.ts';
import type { Adaptador } from './tipos.ts';

/** "2026-Q3" → "2026-T3", "2026-M09" → "2026-09", "2025-S1" y "2025" se quedan igual. */
export function periodoEurostat(p: string): string {
  return p.replace(/^(\d{4})-Q([1-4])$/, '$1-T$2').replace(/^(\d{4})-?M(\d{2})$/, '$1-$2');
}

export const obtener: Adaptador = async (serie) => {
  const [dataset, filtros = ''] = serie.split('?');
  const url = `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${dataset}?${filtros}${filtros ? '&' : ''}lastTimePeriod=6&lang=EN`;
  const res = await pedir(url);
  if (!res.ok) throw new Error(`Eurostat ${serie}: HTTP ${res.status}`);
  const json = (await res.json()) as {
    updated?: string;
    value: Record<string, number | null>;
    size: number[];
    id: string[];
    dimension: { time: { category: { index: Record<string, number> } } };
  };

  // Con una sola serie, la posición del valor es el índice del periodo (el resto de dimensiones tiene tamaño 1).
  const otras = json.size.filter((_, i) => json.id[i] !== 'time');
  if (otras.some((n) => n !== 1)) throw new Error(`Eurostat ${serie}: los filtros no dejan una sola serie`);

  const periodos = Object.entries(json.dimension.time.category.index).sort((a, b) => b[1] - a[1]);
  for (const [p, indice] of periodos) {
    const valor = json.value[String(indice)];
    if (typeof valor === 'number') {
      const publicado = json.updated?.slice(0, 10);
      return { valor, periodo: periodoEurostat(p), publicado: publicado ?? hoy(), publicadoEstimado: !publicado };
    }
  }
  return null;
};
