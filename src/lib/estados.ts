import type { EstadoPromesa, Promesa } from '../datos';

/** Icono y nombre de cada estado: el estado nunca se transmite solo con el color. */
export const ESTADOS: Record<EstadoPromesa, { icono: string; nombre: string; plural: string }> = {
  cumplida: { icono: '✔', nombre: 'Cumplida', plural: 'Cumplidas' },
  'en-tramite': { icono: '◐', nombre: 'En trámite', plural: 'En trámite' },
  pendiente: { icono: '○', nombre: 'Pendiente', plural: 'Pendientes' },
  incumplida: { icono: '✕', nombre: 'Incumplida', plural: 'Incumplidas' },
};

export const TIPOS: Record<Promesa['tipo'], string> = {
  normativa: 'normativa',
  presupuestaria: 'presupuestaria',
  resultado: 'de resultado',
};
