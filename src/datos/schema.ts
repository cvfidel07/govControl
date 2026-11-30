// Esquemas de todos los datos de data/. Se usan en el build (src/datos/index.ts) y en los scripts
// de la revisión semanal (scripts/), así que no pueden importar nada propio de Astro salvo zod.
import { z } from 'astro/zod';

export const fechaIso = z.iso.date({ error: 'Usa el formato AAAA-MM-DD' });

/** Ids de archivos y temáticas: minúsculas, números y guiones. */
export const slug = z.string().regex(/^[a-z0-9-]+$/, 'Solo minúsculas, números y guiones');

const colorHex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Usa un color hexadecimal como "#1d84ce"');

const urlHttps = z.url({ protocol: /^https$/, error: 'Dirección no válida (tiene que empezar por https://)' });

/** Ruta dentro de public/, empezando por "/". */
const rutaPublica = z.string().regex(/^\/[^\s]+$/, 'Ruta dentro de public/, empezando por "/"');

/** data/partidos/<id>.json */
export const partidoSchema = z.strictObject({
  nombre: z.string().min(1),
  siglas: z.string().min(1),
  color: colorHex,
  /** Logo en public/; sin él, se muestran las siglas en el color del partido. */
  logo: rutaPublica.nullable().optional(),
  /** De dónde sale el logo (se cita en la página de metodología). */
  fuenteLogo: urlHttps.optional(),
  programa: z.strictObject({
    titulo: z.string().min(1),
    url: urlHttps,
    fecha: fechaIso,
    paginas: z.number().int().positive().optional(),
  }),
});

/** data/tematicas.json */
export const tematicasSchema = z.strictObject({
  promesas: z
    .array(
      z.strictObject({
        id: slug,
        /** Parte del id de las promesas: pp-<corta>-001. */
        corta: z.string().regex(/^[a-z]{2,5}$/, 'De 2 a 5 letras minúsculas'),
        nombre: z.string().min(1),
      }),
    )
    .min(1),
  indicadores: z.array(z.strictObject({ id: slug, nombre: z.string().min(1) })).min(1),
});

export const estadosPromesa = ['pendiente', 'en-tramite', 'cumplida', 'incumplida'] as const;
export type EstadoPromesa = (typeof estadosPromesa)[number];

export const idBoe = z.string().regex(/^BOE-[A-Z]-\d{4}-\d{1,6}$/, 'Id del BOE no válido (p. ej. "BOE-A-2027-1234")');

const evidenciaBoe = z.strictObject({
  clase: z.literal('boe'),
  boe: idBoe,
  fecha: fechaIso,
  titulo: z.string().min(1),
  url: urlHttps.refine((u) => new URL(u).hostname.endsWith('boe.es'), {
    error: 'Una evidencia del BOE tiene que enlazar a boe.es',
  }),
  nota: z.string().min(1).optional(),
  /** Quién la añadió: "revision-AAAA-MM-DD" o "manual". */
  origen: z.string().min(1),
});

const evidenciaNoticia = z.strictObject({
  clase: z.literal('noticia'),
  medio: z.string().min(1),
  fecha: fechaIso,
  titulo: z.string().min(1),
  url: urlHttps,
  nota: z.string().min(1).optional(),
  origen: z.string().min(1),
});

export const evidenciaSchema = z.discriminatedUnion('clase', [evidenciaBoe, evidenciaNoticia]);
export type Evidencia = z.infer<typeof evidenciaSchema>;

/** Cada elemento de data/promesas/<partido>/<tematica>.json */
export const promesaSchema = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9]+-[a-z]{2,5}-\d{3}$/, 'Usa el formato <partido>-<temática corta>-NNN'),
    texto: z.string().min(1),
    /** true si el texto es literal del programa; false si es un resumen fiel. */
    literal: z.boolean(),
    /** Página física del PDF del programa (1 = primera). */
    pagina: z.number().int().positive(),
    tipo: z.enum(['normativa', 'presupuestaria', 'resultado']),
    estado: z.enum(estadosPromesa),
    evidencias: z.array(evidenciaSchema).default([]),
    /** Obligatoria si el estado es "incumplida". */
    justificacion: z.string().min(1).optional(),
    /** Solo en promesas de tipo "resultado": id del indicador relacionado. */
    indicador: slug.optional(),
    palabrasClave: z.array(z.string().min(1)).min(1),
    departamentos: z.array(z.string().min(1)).default([]),
    actualizado: fechaIso,
  })
  .superRefine((p, ctx) => {
    if (p.estado === 'cumplida') {
      if (p.evidencias.length === 0) {
        ctx.addIssue({ code: 'custom', path: ['evidencias'], message: 'Una promesa cumplida necesita al menos una evidencia' });
      } else if (p.tipo !== 'resultado' && !p.evidencias.some((e) => e.clase === 'boe')) {
        ctx.addIssue({
          code: 'custom',
          path: ['evidencias'],
          message: `Una promesa ${p.tipo} solo se da por cumplida con una evidencia del BOE`,
        });
      }
    }
    if (p.estado === 'en-tramite' && p.evidencias.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['evidencias'], message: 'Una promesa en trámite necesita al menos una evidencia' });
    }
    if (p.estado === 'incumplida' && !p.justificacion) {
      ctx.addIssue({ code: 'custom', path: ['justificacion'], message: 'Una promesa incumplida necesita justificación' });
    }
    if (p.indicador && p.tipo !== 'resultado') {
      ctx.addIssue({ code: 'custom', path: ['indicador'], message: 'Solo las promesas de tipo "resultado" llevan indicador' });
    }
  });

export type Promesa = z.infer<typeof promesaSchema>;

export const promesasArchivoSchema = z.array(promesaSchema).min(1, 'El archivo no tiene ninguna promesa');

/** Periodo al que se refiere un dato: año, mes, trimestre, semestre o día. */
export const periodo = z
  .string()
  .regex(
    /^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?|-T[1-4]|-S[12])?$/,
    'Usa AAAA, AAAA-MM, AAAA-T1…T4, AAAA-S1/S2 o AAAA-MM-DD',
  );

export const datoSchema = z.strictObject({
  valor: z.number(),
  periodo,
  publicado: fechaIso,
  /** Texto que se muestra en lugar del número (p. ej. la nota de una calificación: "A+"). */
  etiqueta: z.string().min(1).optional(),
});
export type Dato = z.infer<typeof datoSchema>;

export const fuentesApi = ['ine', 'eurostat', 'bde', 'bce', 'bancomundial', 'ree', 'omie'] as const;

/** data/indicadores/<id>.json */
export const indicadorSchema = z
  .strictObject({
    nombre: z.string().min(1),
    tematica: slug,
    descripcion: z.string().min(1).optional(),
    unidad: z.string().min(1),
    decimales: z.number().int().min(0).max(4),
    sentido: z.enum(['sube-mejor', 'baja-mejor', 'neutro']),
    /**
     * Cómo se muestra la variación: "absoluta" (por defecto; en puntos porcentuales si la unidad es %)
     * o "relativa" (% de cambio), para cantidades como personas o euros.
     */
    variacion: z.enum(['absoluta', 'relativa']).default('absoluta'),
    fuente: z.strictObject({
      nombre: z.string().min(1),
      url: urlHttps,
      /** "<adaptador>:<serie>" que lo actualiza (scripts/fuentes/); null si se actualiza a mano. */
      api: z
        .string()
        .regex(new RegExp(`^(${fuentesApi.join('|')}):.+$`), `Usa "<fuente>:<serie>" con fuente en ${fuentesApi.join(', ')}`)
        .nullable(),
      /**
       * Multiplica el valor que da la API antes de guardarlo: -1 para guardar el déficit en positivo,
       * 100 para pasar de puntos porcentuales a puntos básicos… Sin él, 1.
       */
      factor: z.number().refine((n) => n !== 0, { error: 'El factor no puede ser 0' }).optional(),
    }),
    periodicidad: z.enum(['diaria', 'mensual', 'trimestral', 'semestral', 'anual', 'trienal', 'irregular']),
    /** Último dato publicado a 30-11-2026. No se cambia nunca (scripts/comprobar-base.ts). */
    base: datoSchema,
    actual: datoSchema,
    historico: z.array(datoSchema).min(1),
    /** Indicadores sin API: última vez que se comprobó a mano que no hay dato nuevo. */
    comprobado: fechaIso.optional(),
    nota: z.string().min(1).optional(),
  })
  .superRefine((ind, ctx) => {
    if (ind.base.publicado > '2026-11-30') {
      ctx.addIssue({
        code: 'custom',
        path: ['base', 'publicado'],
        message: 'El valor base es el último dato publicado a 30-11-2026',
      });
    }
    if (ind.actual.publicado < ind.base.publicado) {
      ctx.addIssue({ code: 'custom', path: ['actual', 'publicado'], message: 'El valor actual no puede ser anterior al base' });
    }
  });

export type Indicador = z.infer<typeof indicadorSchema>;

/** data/gobierno.json */
export const gobiernoSchema = z.strictObject({
  elecciones: fechaIso,
  /** Fecha de referencia de los valores base. */
  fechaBase: fechaIso,
  /** Informativa: no cambia los valores base. */
  tomaPosesion: fechaIso.nullable(),
  presidente: z.string().min(1).nullable(),
  /** Ids de data/partidos que forman el Gobierno. */
  partidos: z.array(slug).min(1),
});

/** Cambio de estado o evidencia nueva que aplica una revisión. */
export const cambioPromesaSchema = z.strictObject({
  promesa: z.string(),
  antes: z.enum(estadosPromesa),
  despues: z.enum(estadosPromesa),
  boe: idBoe,
  url: urlHttps,
  titulo: z.string(),
  justificacion: z.string(),
  cita: z.string().optional(),
  confianza: z.enum(['alta', 'media', 'baja']),
});

/** data/revisiones/<AAAA-MM-DD>.json */
export const revisionSchema = z.strictObject({
  fecha: fechaIso,
  desde: fechaIso,
  hasta: fechaIso,
  /** "suscripcion", "api" o "algoritmo". */
  modo: z.enum(['suscripcion', 'api', 'algoritmo']),
  modelo: z.string().nullable(),
  duracionSegundos: z.number().nullable(),
  diasConBoe: z.number().int().min(0),
  disposicionesRevisadas: z.number().int().min(0),
  candidatas: z.array(
    z.strictObject({
      boe: idBoe,
      titulo: z.string(),
      departamento: z.string(),
      puntuacion: z.number(),
      recortada: z.boolean(),
      coincidencias: z.array(
        z.strictObject({
          promesa: z.string(),
          estadoPropuesto: z.enum(['en-tramite', 'cumplida']),
          justificacion: z.string(),
          cita: z.string().optional(),
          confianza: z.enum(['alta', 'media', 'baja']),
        }),
      ),
    }),
  ),
  cambiosPromesas: z.array(cambioPromesaSchema),
  cambiosIndicadores: z.array(
    z.strictObject({ indicador: slug, antes: datoSchema, despues: datoSchema }),
  ),
  /** Indicadores sin API cuyo dato toca comprobar a mano. */
  revisarAMano: z.array(z.strictObject({ indicador: slug, motivo: z.string() })),
  avisos: z.array(z.string()),
});

export type Revision = z.infer<typeof revisionSchema>;

/** Salida que escribe Claude en .revision/analisis.json. */
export const analisisSchema = z.strictObject({
  disposiciones: z.array(
    z.strictObject({
      boe: idBoe,
      coincidencias: z.array(
        z.strictObject({
          promesa: z.string(),
          estadoPropuesto: z.enum(['en-tramite', 'cumplida']),
          justificacion: z.string().min(1),
          cita: z.string().min(1),
          confianza: z.enum(['alta', 'media', 'baja']),
        }),
      ),
    }),
  ),
});
