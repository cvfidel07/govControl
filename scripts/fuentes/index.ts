// Registro de adaptadores: la parte de "fuente.api" antes de ":" elige el adaptador.
import type { Adaptador } from './tipos.ts';
import { obtener as bde } from './bde.ts';
import { obtener as eurostat } from './eurostat.ts';
import { obtener as ine } from './ine.ts';
import { obtener as omie } from './omie.ts';
import { obtener as ree } from './ree.ts';

export const adaptadores: Partial<Record<string, Adaptador>> = {
  bde,
  eurostat,
  ine,
  omie,
  ree,
};
