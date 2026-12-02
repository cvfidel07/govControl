// Formato de cifras, fechas y periodos en español, y cálculo de la variación de un indicador.
import type { Dato, Indicador } from '../datos';

const MESES = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sept.', 'oct.', 'nov.', 'dic.'];

export function numero(valor: number, decimales: number): string {
  return new Intl.NumberFormat('es-ES', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
    useGrouping: 'always',
  }).format(valor);
}

/** "2026-11-30" → "30 nov. 2026". */
export function fecha(iso: string): string {
  const [a, m, d] = iso.split('-');
  return `${Number(d)} ${MESES[Number(m) - 1]} ${a}`;
}

/** "2026-T3" → "T3 2026", "2026-09" → "sept. 2026", "2026-S1" → "S1 2026", "2026" → "2026". */
export function periodo(p: string): string {
  const trimestre = p.match(/^(\d{4})-([TS][1-4])$/);
  if (trimestre) return `${trimestre[2]} ${trimestre[1]}`;
  const mes = p.match(/^(\d{4})-(\d{2})$/);
  if (mes) return `${MESES[Number(mes[2]) - 1]} ${mes[1]}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(p)) return fecha(p);
  return p;
}

/** Valor con su unidad, o la etiqueta si la tiene (calificaciones). */
export function valor(dato: Dato, ind: Pick<Indicador, 'unidad' | 'decimales'>): string {
  if (dato.etiqueta) return dato.etiqueta;
  const n = numero(dato.valor, ind.decimales);
  if (ind.unidad === '%') return `${n} %`;
  if (ind.unidad === 'posición') return `${n}.º`;
  return `${n} ${ind.unidad}`;
}

export type Tendencia = 'mejora' | 'empeora' | 'neutra' | 'igual';

export interface Variacion {
  tendencia: Tendencia;
  /** ▲, ▼ o =. */
  flecha: string;
  /** "0,4 pp", "3,2 %", "2 puestos"… */
  texto: string;
  /** Texto para lectores de pantalla y para el título. */
  descripcion: string;
}

/**
 * Variación del valor actual frente al del inicio de la legislatura (el bloque "base"). En unidades que ya son tasas o puntuaciones es la
 * diferencia absoluta (en % es en puntos porcentuales); en cantidades ("variacion": "relativa"),
 * el % de cambio.
 */
export function variacion(ind: Indicador): Variacion {
  const diff = ind.actual.valor - ind.base.valor;
  const igual = Math.abs(diff) < 10 ** -(ind.decimales + 1);
  if (igual) return { tendencia: 'igual', flecha: '=', texto: 'sin cambios', descripcion: 'Sin cambios desde el inicio de la legislatura' };

  const sube = diff > 0;
  const flecha = sube ? '▲' : '▼';
  let texto: string;
  if (ind.variacion === 'relativa' && ind.base.valor !== 0) {
    texto = `${numero(Math.abs((diff / ind.base.valor) * 100), 1)} %`;
  } else if (ind.unidad === '%') {
    texto = `${numero(Math.abs(diff), ind.decimales)} pp`;
  } else if (ind.unidad === 'posición') {
    const n = Math.abs(diff);
    texto = `${numero(n, 0)} ${n === 1 ? 'puesto' : 'puestos'}`;
  } else if (ind.unidad === 'escala 1-22') {
    const n = Math.abs(diff);
    texto = `${numero(n, 0)} ${n === 1 ? 'escalón' : 'escalones'}`;
  } else {
    texto = `${numero(Math.abs(diff), ind.decimales)} ${ind.unidad}`;
  }

  let tendencia: Tendencia = 'neutra';
  if (ind.sentido !== 'neutro') {
    tendencia = (ind.sentido === 'sube-mejor') === sube ? 'mejora' : 'empeora';
  }
  const verbo = sube ? 'Sube' : 'Baja';
  const coletilla = tendencia === 'mejora' ? ' (mejora)' : tendencia === 'empeora' ? ' (empeora)' : '';
  return { tendencia, flecha, texto, descripcion: `${verbo} ${texto}${coletilla}` };
}
