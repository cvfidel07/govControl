// INE, API Tempus3: https://servicios.ine.es/wstempus/js/ES/DATOS_SERIE/<código>?nult=N
// "ine:<código de serie>", p. ej. "ine:EPA452376".
import { hoy, pedir } from '../lib/archivos.ts';
import type { Adaptador } from './tipos.ts';

interface DatoIne {
  Fecha: number;
  FK_Periodo: number;
  Anyo: number;
  Valor: number | null;
  Secreto: boolean;
}

/** FK_Periodo de Tempus: 1–12 meses, 19–22 trimestres, 28 año, 29–30 semestres (con su equivalente en data/). */
function periodo(d: DatoIne): string {
  const p = d.FK_Periodo;
  if (p >= 1 && p <= 12) return `${d.Anyo}-${String(p).padStart(2, '0')}`;
  if (p >= 19 && p <= 22) return `${d.Anyo}-T${p - 18}`;
  if (p === 29 || p === 30) return `${d.Anyo}-S${p - 28}`;
  return String(d.Anyo);
}

export const obtener: Adaptador = async (serie) => {
  const res = await pedir(`https://servicios.ine.es/wstempus/js/ES/DATOS_SERIE/${encodeURIComponent(serie)}?nult=3`);
  if (!res.ok) throw new Error(`INE ${serie}: HTTP ${res.status}`);
  const json = (await res.json()) as { Data?: DatoIne[] };
  const ultimo = (json.Data ?? []).filter((d) => d.Valor !== null && !d.Secreto).sort((a, b) => b.Fecha - a.Fecha)[0];
  if (!ultimo || ultimo.Valor === null) return null;
  // Tempus no da la fecha de publicación del dato: se usa la del día en que se detecta.
  return { valor: ultimo.Valor, periodo: periodo(ultimo), publicado: hoy(), publicadoEstimado: true };
};
