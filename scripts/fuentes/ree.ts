// Red Eléctrica, API REData: https://apidatos.ree.es/es/datos/<categoría>/<widget>?start_date=…&end_date=…&time_trunc=month
// "ree:<categoría>/<widget>?<parámetros fijos>", p. ej. "ree:generacion/evolucion-renovable-no-renovable?time_trunc=month".
// Devuelve el porcentaje (× 100) del último mes completo de la serie «Renovable».
import { pedir } from '../lib/archivos.ts';
import type { Adaptador } from './tipos.ts';

const dosDigitos = (n: number) => String(n).padStart(2, '0');

export const obtener: Adaptador = async (serie) => {
  const [ruta, fijos = ''] = serie.split('?');
  // Los tres últimos meses completos: el actual todavía no ha terminado.
  const ahora = new Date();
  const fin = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), 0));
  const inicio = new Date(Date.UTC(fin.getUTCFullYear(), fin.getUTCMonth() - 2, 1));
  const fecha = (d: Date) => `${d.getUTCFullYear()}-${dosDigitos(d.getUTCMonth() + 1)}-${dosDigitos(d.getUTCDate())}`;
  const url = `https://apidatos.ree.es/es/datos/${ruta}?${fijos}${fijos ? '&' : ''}start_date=${fecha(inicio)}T00:00&end_date=${fecha(fin)}T23:59`;

  const res = await pedir(url);
  if (!res.ok) throw new Error(`REE ${serie}: HTTP ${res.status}`);
  const json = (await res.json()) as {
    data: { attributes: { 'last-update'?: string } };
    included: { type: string; attributes: { values: { percentage: number; datetime: string }[] } }[];
  };
  const renovable = json.included.find((s) => s.type === 'Renovable');
  const ultimo = renovable?.attributes.values.at(-1);
  if (!ultimo) return null;
  return {
    valor: Math.round(ultimo.percentage * 1000) / 10,
    periodo: ultimo.datetime.slice(0, 7),
    publicado: json.data.attributes['last-update']?.slice(0, 10) ?? fecha(new Date()),
  };
};
