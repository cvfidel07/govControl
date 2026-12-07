// Geometría de la gráfica de evolución de un indicador. Cada indicador tiene su propio eje Y,
// calculado con sus datos y su unidad. El eje X es el calendario, desde el inicio de la legislatura
// hasta el último día en que se comprobaron los datos. Cada dato publicado es un punto cerrado, el día
// en que se publicó, unido al anterior con una recta. Si en la última comprobación no había dato nuevo,
// la línea sigue plana hasta ese día y acaba en un punto abierto, que desaparece cuando llega un dato.
import type { Dato, Indicador } from '../datos';
import { fecha, numero, periodo, valor } from './formato';

const MESES = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sept.', 'oct.', 'nov.', 'dic.'];

/** "2026-12-05" → días desde 1970, para medir distancias en el calendario. */
const dia = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
const isoDeDia = (d: number) => new Date(d * 86_400_000).toISOString().slice(0, 10);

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

export interface OpcionesGrafico {
  /** Inicio del eje X: la fecha de los valores al inicio de la legislatura (gobierno.fechaBase). */
  inicio: string;
  /** Último día en que se comprobaron los datos (la última revisión semanal). */
  fin: string;
}

export interface Grafico {
  /** Datos en % del área (0-100), con su texto para el título y la lectura bajo la gráfica. */
  puntos: { x: number; y: number; texto: string; periodo: string; publicado: string }[];
  /** "x,y x,y…" en el sistema 0-100 del SVG. */
  linea: string;
  /** Altura (%) de la línea del valor al inicio de la legislatura. */
  yBase: number;
  ejeY: { y: number; texto: string }[];
  /** secundaria: no es de enero; menor: tampoco de julio (en el móvil solo se rotulan enero y julio). */
  ejeX: { x: number; texto: string; secundaria: boolean; menor: boolean }[];
  /** Más de 24 datos por año (series semanales): los puntos no se dibujan, salvo el último. */
  denso: boolean;
  /** Punto abierto del último día comprobado, si desde el último dato no se ha publicado otro. */
  sinDatoNuevo?: { y: number; fecha: string };
  /** Unidad que se rotula sobre el eje Y. */
  unidad: string;
  /** Años que cubre la gráfica: en el móvil, cada año ocupa el ancho de la pantalla. */
  anios: number;
  /** Hasta cuándo llega la gráfica ("5 dic. 2026"). */
  hasta: string;
}

/**
 * Gráfica de un indicador, o undefined si todavía no hay nada que enseñar: un solo dato y ninguna
 * comprobación posterior al inicio de la legislatura.
 */
export function grafico(ind: Indicador, { inicio, fin }: OpcionesGrafico): Grafico | undefined {
  const datos = puntosHistorico(ind);
  // Cada dato, el día en que se publicó; el del inicio de la legislatura (y cualquiera anterior), ese día.
  const dias = datos.map((d) => Math.max(dia(d.publicado), dia(inicio)));
  const d0 = dia(inicio);
  const d1 = Math.max(dia(fin), ...dias);
  if (d1 <= d0) return undefined;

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

  const x = (d: number) => Number((((d - d0) / (d1 - d0)) * 100).toFixed(2));

  // Las calificaciones se rotulan con su nota ("A+"), no con el número de la escala.
  const etiquetas = new Map(ind.historico.filter((d) => d.etiqueta).map((d) => [d.valor, d.etiqueta!]));

  const puntos = datos.map((d, i) => ({
    x: x(dias[i]!),
    y: y(d.valor),
    texto: valor(d, ind),
    periodo: periodo(d.periodo),
    publicado: fecha(d.publicado),
  }));

  // Rectas entre los datos publicados y, si el último es anterior al fin, un tramo plano hasta el fin.
  const linea = puntos.map((p) => `${p.x},${p.y}`);
  const ultimo = puntos.at(-1)!;
  const sinDatoNuevo = ultimo.x < 100 ? { y: ultimo.y, fecha: fecha(isoDeDia(d1)) } : undefined;
  if (sinDatoNuevo) linea.push(`100,${ultimo.y}`);

  // Rótulos del eje X. En tramos de hasta 3 meses, el primer y el último día. En los más largos, el día 1
  // de algunos meses: cada 2 meses hasta un año y cada trimestre a partir de ahí. Los que no son de enero
  // son "secundarios": en escritorio se ocultan si la gráfica pasa de 2 años, para que no se amontonen.
  const anios = (d1 - d0) / 365;
  let ejeX: Grafico['ejeX'];
  if (d1 - d0 <= 90) {
    ejeX = [d0, d1].map((d) => ({ x: x(d), texto: fecha(isoDeDia(d)), secundaria: false, menor: false }));
  } else {
    const cadaMeses = anios <= 1 ? 2 : 3;
    ejeX = [];
    const desde = isoDeDia(d0);
    let a = Number(desde.slice(0, 4));
    let m = Number(desde.slice(5, 7)) + 1; // el día 1 del mes siguiente al inicio
    for (;;) {
      if (m > 12) {
        m -= 12;
        a++;
      }
      const d = dia(`${a}-${String(m).padStart(2, '0')}-01`);
      if (d > d1) break;
      if ((m - 1) % cadaMeses === 0) ejeX.push({ x: x(d), texto: `${MESES[m - 1]} ${a}`, secundaria: m !== 1, menor: m !== 1 && m !== 7 });
      m++;
    }
  }

  return {
    puntos,
    linea: linea.join(' '),
    sinDatoNuevo,
    yBase: y(ind.base.valor),
    // En las calificaciones solo se rotulan las notas que aparecen en los datos.
    ejeY: lista
      .filter((v) => etiquetas.size === 0 || etiquetas.has(v))
      .map((v) => ({ y: y(v), texto: textoMarca(v, ind, paso, etiquetas) })),
    ejeX,
    anios,
    denso: datos.length / Math.max(anios, 1) > 24,
    // Sin rótulo de unidad si las marcas ya la llevan (%, puestos) o son notas de calificación.
    unidad: ['%', 'posición'].includes(ind.unidad) || etiquetas.size > 0 ? '' : ind.unidad,
    hasta: fecha(isoDeDia(d1)),
  };
}
