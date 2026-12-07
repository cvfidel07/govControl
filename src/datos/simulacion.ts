// Histórico INVENTADO de los indicadores para probar las gráficas en local. Solo se activa con
// "npm run dev:simulado" (servidor de desarrollo en modo "simulado"): nunca en el build que publica
// Cloudflare, nunca escribe en data/ y la web lo avisa en la sección de indicadores.
import type { Dato, Indicador } from './schema';

/** Generador pseudoaleatorio con semilla: el mismo indicador da siempre la misma serie. */
function aleatorio(semilla: string) {
  let h = 2166136261;
  for (const c of semilla) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const dos = (n: number) => String(n).padStart(2, '0');

/** Periodo siguiente, con el mismo formato. */
function siguiente(p: string, periodicidad: Indicador['periodicidad']): string {
  const a = Number(p.slice(0, 4));
  let m: RegExpMatchArray | null;
  if ((m = p.match(/^\d{4}-T([1-4])$/))) return Number(m[1]) === 4 ? `${a + 1}-T1` : `${a}-T${Number(m[1]) + 1}`;
  if ((m = p.match(/^\d{4}-S([12])$/))) return m[1] === '2' ? `${a + 1}-S1` : `${a}-S2`;
  if ((m = p.match(/^\d{4}-(\d{2})$/))) return Number(m[1]) === 12 ? `${a + 1}-01` : `${a}-${dos(Number(m[1]) + 1)}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(p) && periodicidad === 'diaria') {
    // Datos diarios: uno por semana, como los recoge la revisión semanal.
    return sumarDias(p, 7);
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(p)) {
    // Acciones de calificación: un punto cada mes, el mismo día.
    const [, mes, dia] = p.split('-').map(Number);
    return mes === 12 ? `${a + 1}-01-${dos(dia!)}` : `${a}-${dos(mes! + 1)}-${dos(Math.min(dia!, 28))}`;
  }
  return String(a + (periodicidad === 'trienal' ? 3 : 1));
}

// Unos tres años de datos, para probar el desplazamiento horizontal de las gráficas en el móvil.
const cuantos: Record<Indicador['periodicidad'], number> = {
  diaria: 156,
  mensual: 36,
  trimestral: 12,
  semestral: 6,
  anual: 3,
  trienal: 1,
  irregular: 9,
};

// Escalas de calificación (22 = la mejor nota), para rotular las notas inventadas.
const ESCALA = ['D', 'C', 'CC', 'CCC-', 'CCC', 'CCC+', 'B-', 'B', 'B+', 'BB-', 'BB', 'BB+', 'BBB-', 'BBB', 'BBB+', 'A-', 'A', 'A+', 'AA-', 'AA', 'AA+', 'AAA'];
const ESCALA_MOODYS = ['–', 'C', 'Ca', 'Caa3', 'Caa2', 'Caa1', 'B3', 'B2', 'B1', 'Ba3', 'Ba2', 'Ba1', 'Baa3', 'Baa2', 'Baa1', 'A3', 'A2', 'A1', 'Aa3', 'Aa2', 'Aa1', 'Aaa'];

// Días entre una publicación y la siguiente, según la periodicidad.
const intervalo: Record<Indicador['periodicidad'], number> = {
  diaria: 7,
  mensual: 30,
  trimestral: 91,
  semestral: 182,
  anual: 365,
  trienal: 1095,
  irregular: 120,
};

const sumarDias = (iso: string, dias: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

/**
 * Sustituye el histórico y el valor actual de cada indicador por una serie inventada desde su base.
 * Uno de cada cinco, más o menos, se queda sin datos nuevos, para ver la gráfica de un dato constante.
 */
export function simularHistorico(indicadores: (Indicador & { id: string })[], inicio: string) {
  for (const ind of indicadores) {
    const azar = aleatorio(ind.id);
    if (azar() < 0.2) {
      ind.historico = [ind.base];
      ind.actual = ind.base;
      continue;
    }
    const redondear = (v: number) => Number(v.toFixed(ind.decimales));
    const entero = ind.unidad === 'escala 1-22' || ind.unidad === 'posición';
    // Paso típico de cada dato: un 1,5 % del valor, o una unidad en escalas y clasificaciones.
    // Los datos semanales se mueven menos de una vez a otra que los mensuales.
    const escala = Math.sqrt(intervalo[ind.periodicidad] / 30);
    const paso = entero ? 1 : Math.max(Math.abs(ind.base.valor) * 0.015 * escala, 10 ** -ind.decimales);
    const deriva = azar() - 0.5;

    const serie: Dato[] = [ind.base];
    let anterior = ind.base;
    let publicado = inicio > ind.base.publicado ? inicio : ind.base.publicado;
    for (let i = 0; i < cuantos[ind.periodicidad]; i++) {
      let v = anterior.valor;
      if (entero) {
        if (azar() < 0.35) v += azar() < 0.5 ? -1 : 1;
      } else {
        v += (azar() - 0.5 + deriva) * 2 * paso;
      }
      if (ind.base.valor >= 0) v = Math.max(0, v);
      v = redondear(v);
      const periodo = siguiente(anterior.periodo, ind.periodicidad);
      publicado = sumarDias(publicado, Math.round(intervalo[ind.periodicidad] * (0.8 + azar() * 0.4)));
      const dato: Dato = { valor: v, periodo, publicado };
      if (ind.base.etiqueta) {
        const escala = ind.id.includes('moodys') ? ESCALA_MOODYS : ESCALA;
        dato.etiqueta = escala[Math.min(Math.max(v, 1), escala.length) - 1];
      }
      serie.push(dato);
      anterior = dato;
    }
    ind.historico = serie;
    ind.actual = serie[serie.length - 1]!;
  }
}
