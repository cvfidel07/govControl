// Geometría de la gráfica de evolución de un indicador. Cada indicador tiene su propio eje Y,
// calculado con sus datos y su unidad; el eje X es el tiempo, según el periodo de cada dato.
import type { Dato, Indicador } from '../datos';
import { numero, periodo, valor } from './formato';

/** Periodo → año con decimales ("2026-T3" → 2026,5), para colocar los datos en el tiempo. */
export function periodoEnAnios(p: string): number {
  const a = Number(p.slice(0, 4));
  let m: RegExpMatchArray | null;
  if ((m = p.match(/^\d{4}-T([1-4])$/))) return a + (Number(m[1]) - 1) / 4;
  if ((m = p.match(/^\d{4}-S([12])$/))) return a + (Number(m[1]) - 1) / 2;
  if ((m = p.match(/^\d{4}-(\d{2})-(\d{2})$/))) return a + (Number(m[1]) - 1) / 12 + (Number(m[2]) - 1) / 365;
  if ((m = p.match(/^\d{4}-(\d{2})$/))) return a + (Number(m[1]) - 1) / 12;
  return a;
}

/** Datos del histórico que se dibujan: uno por periodo (el último publicado) y en orden de tiempo. */
export function puntosHistorico(ind: Indicador): Dato[] {
  const porPeriodo = new Map<string, Dato>();
  for (const d of ind.historico) porPeriodo.set(d.periodo, d);
  return [...porPeriodo.values()].sort((a, b) => periodoEnAnios(a.periodo) - periodoEnAnios(b.periodo));
}

/** Distancia "redonda" entre marcas del eje Y (1, 2, 2,5 o 5 por potencia de 10), para unas 4 marcas. */
function pasoMarcas(min: number, max: number, cuantas = 4): number {
  const bruto = (max - min) / cuantas;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  return [1, 2, 2.5, 5, 10].map((f) => f * potencia).find((p) => p >= bruto) ?? bruto;
}

function marcas(min: number, max: number, paso: number): number[] {
  const lista: number[] = [];
  for (let v = Math.ceil(min / paso) * paso; v <= max + paso / 1e6; v += paso) lista.push(Number(v.toPrecision(12)));
  return lista;
}

/** Texto de una marca del eje Y: compacto en cantidades grandes ("21,9 M"), con % si es un porcentaje. */
function textoMarca(v: number, ind: Indicador, paso: number, etiquetas: Map<number, string>): string {
  const etiqueta = etiquetas.get(v);
  if (etiqueta) return etiqueta;
  if (Math.abs(v) >= 100_000) {
    return new Intl.NumberFormat('es-ES', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  }
  const decimales = Math.min(Math.max(0, -Math.floor(Math.log10(paso) + 1e-9)), ind.decimales + 1);
  const n = numero(v, decimales);
  if (ind.unidad === '%') return `${n} %`;
  if (ind.unidad === 'posición') return `${n}.º`;
  return n;
}

export interface Grafico {
  /** Puntos en % del área (0-100), con su texto para el título y el lector de pantalla. */
  puntos: { x: number; y: number; texto: string; periodo: string; ultimo: boolean }[];
  /** "x,y x,y…" en el sistema 0-100 del SVG. */
  linea: string;
  /** Altura (%) de la línea del valor al inicio de la legislatura. */
  yBase: number;
  ejeY: { y: number; texto: string }[];
  ejeX: { x: number; texto: string }[];
  /** Unidad que se rotula sobre el eje Y. */
  unidad: string;
}

export function grafico(ind: Indicador): Grafico | undefined {
  const datos = puntosHistorico(ind);
  if (datos.length < 2) return undefined;

  // Eje Y propio de cada indicador: de la marca redonda bajo su mínimo a la que hay sobre su máximo
  // (contando el valor al inicio de la legislatura).
  const valores = [...datos.map((d) => d.valor), ind.base.valor];
  const minDatos = Math.min(...valores);
  const maxDatos = Math.max(...valores);
  const margen = maxDatos === minDatos ? Math.max(Math.abs(maxDatos) * 0.05, 10 ** -ind.decimales) : (maxDatos - minDatos) * 0.1;
  // Las escalas de calificación y las clasificaciones solo tienen valores enteros.
  const enteros = ind.unidad === 'escala 1-22' || ind.unidad === 'posición';
  const paso = enteros ? Math.max(1, Math.round(pasoMarcas(minDatos - margen, maxDatos + margen))) : pasoMarcas(minDatos - margen, maxDatos + margen);
  let min = Math.floor((minDatos - margen / 2) / paso) * paso;
  const max = Math.ceil((maxDatos + margen / 2) / paso) * paso;
  // Las cantidades que no pueden ser negativas no bajan de 0 en el eje.
  if (minDatos >= 0 && min < 0) min = 0;
  const lista = marcas(min, max, paso);

  // En las clasificaciones, el puesto 1 va arriba.
  const invertir = ind.unidad === 'posición';
  const y = (v: number) => {
    const t = (v - min) / (max - min);
    return Number(((invertir ? t : 1 - t) * 100).toFixed(2));
  };

  const xs = datos.map((d) => periodoEnAnios(d.periodo));
  const x0 = xs[0]!;
  const x1 = xs[xs.length - 1]!;
  const x = (a: number) => Number((((a - x0) / (x1 - x0 || 1)) * 100).toFixed(2));

  // Las calificaciones se rotulan con su nota ("A+"), no con el número de la escala.
  const etiquetas = new Map(ind.historico.filter((d) => d.etiqueta).map((d) => [d.valor, d.etiqueta!]));

  const puntos = datos.map((d, i) => ({
    x: x(xs[i]!),
    y: y(d.valor),
    texto: valor(d, ind),
    periodo: periodo(d.periodo),
    ultimo: i === datos.length - 1,
  }));

  // Como mucho 4 rótulos en el eje X, repartidos entre los datos, siempre con el primero y el último.
  const cuantos = Math.min(4, datos.length);
  const indices = [...new Set(Array.from({ length: cuantos }, (_, i) => Math.round((i * (datos.length - 1)) / (cuantos - 1))))];

  return {
    puntos,
    linea: puntos.map((p) => `${p.x},${p.y}`).join(' '),
    yBase: y(ind.base.valor),
    ejeY: lista.map((v) => ({ y: y(v), texto: textoMarca(v, ind, paso, etiquetas) })),
    ejeX: indices.map((i) => ({ x: puntos[i]!.x, texto: puntos[i]!.periodo })),
    // Sin rótulo de unidad si las marcas ya la llevan (%, puestos) o son notas de calificación.
    unidad: ['%', 'posición'].includes(ind.unidad) || etiquetas.size > 0 ? '' : ind.unidad,
  };
}
