// Consulta las APIs de los indicadores que tienen "fuente.api" y, si hay un periodo nuevo, actualiza
// "actual" y añade el dato a "historico". Nunca toca "base".
//
//   npx tsx scripts/actualizar-indicadores.ts [--simular]
import { pathToFileURL } from 'node:url';
import type { Dato, Indicador } from '../src/datos/schema.ts';
import { cargarIndicadores, diasEntre, escribirJson, hoy, opciones } from './lib/archivos.ts';
import { adaptadores } from './fuentes/index.ts';

export interface CambioIndicador {
  indicador: string;
  antes: Dato;
  despues: Dato;
}

export interface ResultadoIndicadores {
  cambios: CambioIndicador[];
  revisarAMano: { indicador: string; motivo: string }[];
  avisos: string[];
}

/** Días desde el último dato a partir de los cuales toca comprobar a mano un indicador sin API. */
const DIAS_PARA_REVISAR: Record<Indicador['periodicidad'], number> = {
  diaria: 7,
  mensual: 35,
  trimestral: 100,
  semestral: 190,
  anual: 365,
  trienal: 3 * 365,
  irregular: 90,
};

/** Orden de periodos del mismo formato: AAAA < AAAA-S1 < AAAA-T1 … se comparan bien como texto. */
const esMasReciente = (nuevo: string, actual: string) => nuevo.length === actual.length && nuevo > actual;

export async function actualizarIndicadores({ simular = false } = {}): Promise<ResultadoIndicadores> {
  const resultado: ResultadoIndicadores = { cambios: [], revisarAMano: [], avisos: [] };
  const fecha = hoy();

  for (const { archivo, id, crudo, indicador } of cargarIndicadores()) {
    const api = indicador.fuente.api;
    if (!api) {
      // Se cuenta desde el último dato o desde la última comprobación a mano, lo que sea más reciente.
      const desde = [indicador.actual.publicado, indicador.comprobado ?? ''].sort().at(-1)!;
      const dias = diasEntre(desde, fecha);
      if (dias >= DIAS_PARA_REVISAR[indicador.periodicidad]) {
        resultado.revisarAMano.push({
          indicador: id,
          motivo: `Sin API. Último dato: ${indicador.actual.periodo}, publicado el ${indicador.actual.publicado}${indicador.comprobado ? `; comprobado a mano el ${indicador.comprobado}` : ''}. Periodicidad ${indicador.periodicidad}. Si no hay dato nuevo, actualiza "comprobado".`,
        });
      }
      continue;
    }

    const [fuente, ...resto] = api.split(':');
    const serie = resto.join(':');
    const adaptador = adaptadores[fuente as keyof typeof adaptadores];
    if (!adaptador) {
      resultado.avisos.push(`${id}: no hay adaptador para la fuente "${fuente}".`);
      continue;
    }

    try {
      const dato = await adaptador(serie);
      if (dato && indicador.fuente.factor !== undefined) {
        const precision = 10 ** (indicador.decimales + 2);
        dato.valor = Math.round(dato.valor * indicador.fuente.factor * precision) / precision;
      }
      if (!dato) {
        resultado.avisos.push(`${id}: la fuente no devolvió ningún dato.`);
        continue;
      }
      if (dato.periodo === indicador.actual.periodo) continue;
      if (!esMasReciente(dato.periodo, indicador.actual.periodo)) {
        resultado.avisos.push(
          `${id}: la fuente devuelve el periodo ${dato.periodo}, que no es posterior al actual (${indicador.actual.periodo}). No se cambia.`,
        );
        continue;
      }

      // Se conserva la etiqueta solo si la fuente no la cambia (las calificaciones no tienen API).
      const despues: Dato = { valor: dato.valor, periodo: dato.periodo, publicado: dato.publicado };
      if (dato.publicadoEstimado) {
        resultado.avisos.push(`${id}: la fuente no da la fecha de publicación; se usa la de hoy (${dato.publicado}).`);
      }
      resultado.cambios.push({ indicador: id, antes: indicador.actual, despues });

      if (!simular) {
        const historico = (crudo.historico as Dato[] | undefined) ?? [];
        escribirJson(archivo, { ...crudo, actual: despues, historico: [...historico, despues] });
      }
    } catch (e) {
      resultado.avisos.push(`${id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  return resultado;
}

// Ejecución directa desde la línea de órdenes.
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const op = opciones(process.argv.slice(2));
  const simular = op.bandera('simular');
  const r = await actualizarIndicadores({ simular });
  console.log(simular ? 'Modo simulación: no se escribe nada.\n' : '');
  for (const c of r.cambios) {
    console.log(`✔ ${c.indicador}: ${c.antes.valor} (${c.antes.periodo}) → ${c.despues.valor} (${c.despues.periodo})`);
  }
  if (r.cambios.length === 0) console.log('Ningún indicador tiene datos nuevos.');
  for (const m of r.revisarAMano) console.log(`✋ ${m.indicador}: ${m.motivo}`);
  for (const a of r.avisos) console.log(`⚠ ${a}`);
}
