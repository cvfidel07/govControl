// Falla si una pull request cambia el bloque "base" de un indicador que ya existía en main.
// El valor base es el último dato publicado a 30-11-2026 y no se cambia nunca.
//
//   npx tsx scripts/comprobar-base.ts [--contra origin/main]
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cargarIndicadores, opciones, ruta } from './lib/archivos.ts';

const contra = opciones(process.argv.slice(2)).valor('contra') ?? 'origin/main';

function git(...args: string[]): string {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

let enMain: string[];
try {
  enMain = git('ls-tree', '--name-only', `${contra}:data/indicadores`)
    .split('\n')
    .filter((f) => f.endsWith('.json'));
} catch {
  console.log(`${contra} todavía no tiene data/indicadores: no hay valores base que proteger.`);
  process.exit(0);
}

const actuales = new Map(cargarIndicadores().map((i) => [`${i.id}.json`, i.indicador]));
const errores: string[] = [];
const avisos: string[] = [];

const comparable = (b: unknown) => JSON.stringify(b, Object.keys(b as object).sort());

for (const archivo of enMain) {
  const antes = JSON.parse(git('show', `${contra}:data/indicadores/${archivo}`)) as { base: Record<string, unknown> };
  const ahora = actuales.get(archivo);
  if (!ahora) {
    if (!existsSync(ruta('data', 'indicadores', archivo))) {
      avisos.push(`data/indicadores/${archivo}: se ha borrado un indicador publicado. Revisa que sea intencionado.`);
    }
    continue;
  }
  if (comparable(antes.base) !== comparable(ahora.base)) {
    errores.push(
      `data/indicadores/${archivo}: el bloque "base" no se puede cambiar.\n  En ${contra}: ${JSON.stringify(antes.base)}\n  Ahora:      ${JSON.stringify(ahora.base)}`,
    );
  }
}

for (const a of avisos) console.log(`⚠ ${a}`);
if (errores.length > 0) {
  console.error(`Valores base modificados:\n\n${errores.join('\n\n')}`);
  process.exit(1);
}
console.log(`Valores base intactos en los ${enMain.length} indicadores que ya estaban en ${contra}.`);
