// Limpia lo que dejaron las revisiones de la fase de pruebas antes de la toma de posesión, para que
// no llegue a main nada del Gobierno saliente. Se ejecuta una vez, el día del paso a main
// (docs/guia-toma-de-posesion.md), con "tomaPosesion" ya puesta en data/gobierno.json.
//
//   npx tsx scripts/limpiar-pruebas.ts [--simular]
//
// - Quita de las promesas las evidencias automáticas ("origen": "revision-…") anteriores a la toma
//   de posesión y devuelve a "pendiente" las promesas que se quedan sin ninguna evidencia.
// - Borra los informes de data/revisiones/ que cubren solo días anteriores a la toma de posesión.
// - No toca las evidencias puestas a mano: si alguna es anterior, la avisa para decidir a mano.
// - No toca los indicadores: sus datos son del país, no del Gobierno, y la base no cambia.
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { cargarPromesas, escribirJson, hoy, leerJson, opciones, ruta } from './lib/archivos.ts';

interface EvidenciaCruda {
  clase: string;
  boe?: string;
  medio?: string;
  fecha: string;
  origen: string;
}

const simular = opciones(process.argv.slice(2)).bandera('simular');
const { tomaPosesion } = leerJson<{ tomaPosesion: string | null }>(ruta('data', 'gobierno.json'));
if (!tomaPosesion) {
  console.error('Pon antes la fecha de "tomaPosesion" en data/gobierno.json.');
  process.exit(1);
}

console.log(`${simular ? 'Modo simulación: no se escribe nada.\n' : ''}Toma de posesión: ${tomaPosesion}\n`);

const quitadas: string[] = [];
const aPendiente: string[] = [];
const revisarEstado: string[] = [];
const manualesAnteriores: string[] = [];

for (const archivo of cargarPromesas()) {
  let cambiado = false;
  for (const p of archivo.crudo) {
    const id = String(p.id);
    const evidencias = (p.evidencias as EvidenciaCruda[] | undefined) ?? [];
    const quedan = evidencias.filter((e) => {
      if (e.fecha >= tomaPosesion) return true;
      const nombre = e.boe ?? e.medio ?? e.clase;
      if (e.origen.startsWith('revision-')) {
        quitadas.push(`${id}: ${nombre} (${e.fecha}, ${e.origen})`);
        return false;
      }
      manualesAnteriores.push(`${id}: ${nombre} (${e.fecha}, origen "${e.origen}")`);
      return true;
    });
    if (quedan.length === evidencias.length) continue;

    p.evidencias = quedan;
    p.actualizado = hoy();
    cambiado = true;
    if (quedan.length === 0) {
      if (p.estado !== 'pendiente' && p.estado !== 'incumplida') {
        aPendiente.push(`${id}: ${String(p.estado)} → pendiente`);
        p.estado = 'pendiente';
      }
    } else {
      revisarEstado.push(`${id}: sigue como "${String(p.estado)}" con ${quedan.length} evidencias; comprueba que ese estado se sostiene`);
    }
  }
  if (cambiado && !simular) escribirJson(archivo.archivo, archivo.crudo);
}

const dirRevisiones = ruta('data', 'revisiones');
const informesBorrados: string[] = [];
for (const nombre of existsSync(dirRevisiones) ? readdirSync(dirRevisiones).filter((f) => f.endsWith('.json')) : []) {
  const { hasta } = leerJson<{ hasta: string }>(join(dirRevisiones, nombre));
  if (hasta < tomaPosesion) {
    informesBorrados.push(`data/revisiones/${nombre} (hasta ${hasta})`);
    if (!simular) rmSync(join(dirRevisiones, nombre));
  }
}

const lista = (titulo: string, elementos: string[]) => {
  console.log(`${titulo}: ${elementos.length}`);
  for (const e of elementos) console.log(`  - ${e}`);
  console.log('');
};

lista('Evidencias automáticas anteriores a la toma de posesión, quitadas', quitadas);
lista('Promesas devueltas a pendiente', aPendiente);
lista('Promesas que conservan otras evidencias (revisa su estado a mano)', revisarEstado);
lista('Informes semanales de la fase de pruebas, borrados', informesBorrados);

if (manualesAnteriores.length > 0) {
  lista('⚠ Evidencias puestas a mano anteriores a la toma de posesión (NO se han quitado; decide tú)', manualesAnteriores);
  console.log('El build fallará mientras quede alguna evidencia anterior a la toma de posesión.');
}

console.log(simular ? 'Nada escrito. Repite sin --simular para aplicarlo.' : 'Hecho. Revisa los cambios con "git diff" y ejecuta "npm run build" antes del commit.');
