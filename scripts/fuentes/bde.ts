// Banco de España, API BIEREST: https://app.bde.es/bierest/resources/srdatosapp/favoritas?idioma=es&series=<código>
// "bde:<código de serie>", p. ej. "bde:DPUG0B1F0ZPD" (diferencial a 10 años con el bono alemán).
// La respuesta va comprimida con gzip: fetch la descomprime solo.
import { hoy, pedir } from '../lib/archivos.ts';
import type { Adaptador } from './tipos.ts';

interface SerieBde {
  codFrecuencia: string;
  fechaValor: string;
  valor: number | null;
}

/** fechaValor es el inicio del periodo: diario → AAAA-MM-DD, mensual → AAAA-MM, trimestral → AAAA-Tn, anual → AAAA. */
function periodo(s: SerieBde): string {
  const [a, m, d] = s.fechaValor.slice(0, 10).split('-');
  switch (s.codFrecuencia) {
    case 'D':
      return `${a}-${m}-${d}`;
    case 'M':
      return `${a}-${m}`;
    case 'Q':
    case 'T':
      return `${a}-T${Math.floor((Number(m) - 1) / 3) + 1}`;
    case 'S':
      return `${a}-S${Number(m) <= 6 ? 1 : 2}`;
    default:
      return a!;
  }
}

export const obtener: Adaptador = async (serie) => {
  const res = await pedir(
    `https://app.bde.es/bierest/resources/srdatosapp/favoritas?idioma=es&series=${encodeURIComponent(serie)}`,
  );
  if (!res.ok) throw new Error(`Banco de España ${serie}: HTTP ${res.status}`);
  const [dato] = (await res.json()) as SerieBde[];
  if (!dato || dato.valor === null) return null;
  // La API no da la fecha de publicación: se usa la del día en que se detecta.
  return { valor: dato.valor, periodo: periodo(dato), publicado: hoy(), publicadoEstimado: true };
};
