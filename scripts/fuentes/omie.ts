// OMIE: fichero mensual de precios mínimo, medio y máximo del mercado diario.
// https://www.omie.es/sites/default/files/dados/AGNO_<AAAA>/MES_<MM>/TXT/INT_MERCADO_DIARIO_MIN_MAX_9_01_<MM>_<AAAA>_<DD>_<MM>_<AAAA>.TXT
// "omie:INT_MERCADO_DIARIO_MIN_MAX_9". Devuelve la media del último mes completo de la columna
// «Precio medio aritmético de España» (OMIE no publica la media mensual directamente).
import { pedir } from '../lib/archivos.ts';
import type { Adaptador } from './tipos.ts';

const dd = (n: number) => String(n).padStart(2, '0');

export const obtener: Adaptador = async (serie) => {
  const ahora = new Date();
  const fin = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), 0));
  const a = fin.getUTCFullYear();
  const m = dd(fin.getUTCMonth() + 1);
  const ultimoDia = dd(fin.getUTCDate());
  const url = `https://www.omie.es/sites/default/files/dados/AGNO_${a}/MES_${m}/TXT/${serie}_01_${m}_${a}_${ultimoDia}_${m}_${a}.TXT`;

  const res = await pedir(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`OMIE ${serie}: HTTP ${res.status}`);
  // El fichero va en Latin-1.
  const texto = new TextDecoder('latin1').decode(await res.arrayBuffer());

  const emision = texto.match(/Fecha Emisi.n :(\d{2})\/(\d{2})\/(\d{4})/);
  const precios: number[] = [];
  for (const linea of texto.split(/\r?\n/)) {
    const campos = linea.split(';');
    if (!/^\d{2}\/\d{2}\/\d{2}$/.test(campos[0] ?? '')) continue;
    const precio = Number((campos[5] ?? '').replace('.', '').replace(',', '.'));
    if (Number.isFinite(precio)) precios.push(precio);
  }
  if (precios.length < fin.getUTCDate()) {
    throw new Error(`OMIE ${serie}: el fichero de ${m}/${a} tiene ${precios.length} días de ${fin.getUTCDate()}`);
  }

  const media = precios.reduce((s, p) => s + p, 0) / precios.length;
  return {
    valor: Math.round(media * 100) / 100,
    periodo: `${a}-${m}`,
    publicado: emision ? `${emision[3]}-${emision[2]}-${emision[1]}` : `${a}-${m}-${ultimoDia}`,
  };
};
