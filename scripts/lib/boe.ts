// API de datos abiertos del BOE: sumario de cada día y texto de cada disposición.
import { pedir } from './archivos.ts';

export interface Disposicion {
  boe: string;
  fecha: string;
  seccion: string;
  departamento: string;
  titulo: string;
  url: string;
  urlXml: string;
}

/** Secciones que se revisan: I (disposiciones generales), III (otras disposiciones) y V.B (otros anuncios oficiales). */
const SECCIONES = new Set(['1', '3', '5B']);

const lista = <T>(x: T | T[] | undefined): T[] => (x === undefined ? [] : Array.isArray(x) ? x : [x]);

interface ItemBoe {
  identificador: string;
  titulo: string;
  url_html?: string;
  url_xml?: string;
}

interface DepartamentoBoe {
  nombre: string;
  epigrafe?: { nombre: string; item: ItemBoe | ItemBoe[] } | { nombre: string; item: ItemBoe | ItemBoe[] }[];
  item?: ItemBoe | ItemBoe[];
}

/** Disposiciones de las secciones revisadas de un día. null si ese día no hubo BOE (domingos). */
export async function sumario(fecha: string): Promise<Disposicion[] | null> {
  const res = await pedir(`https://www.boe.es/datosabiertos/api/boe/sumario/${fecha.replaceAll('-', '')}`, {
    headers: { Accept: 'application/json' },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Sumario del BOE ${fecha}: HTTP ${res.status}`);
  const json = (await res.json()) as {
    data: { sumario: { diario: { seccion: { codigo: string; departamento: DepartamentoBoe | DepartamentoBoe[] }[] }[] } };
  };

  const disposiciones: Disposicion[] = [];
  for (const diario of lista(json.data.sumario.diario)) {
    for (const seccion of lista(diario.seccion)) {
      if (!SECCIONES.has(seccion.codigo)) continue;
      for (const dep of lista(seccion.departamento)) {
        const items = [...lista(dep.item), ...lista(dep.epigrafe).flatMap((e) => lista(e.item))];
        for (const item of items) {
          disposiciones.push({
            boe: item.identificador,
            fecha,
            seccion: seccion.codigo,
            departamento: dep.nombre,
            titulo: item.titulo,
            url: item.url_html ?? `https://www.boe.es/diario_boe/txt.php?id=${item.identificador}`,
            urlXml: item.url_xml ?? `https://www.boe.es/diario_boe/xml.php?id=${item.identificador}`,
          });
        }
      }
    }
  }
  return disposiciones;
}

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Texto plano de una disposición, sacado de su XML (el bloque <texto>). */
export async function textoDisposicion(urlXml: string): Promise<string> {
  const res = await pedir(urlXml);
  if (!res.ok) throw new Error(`${urlXml}: HTTP ${res.status}`);
  const xml = await res.text();
  // Hay varios <texto>: los de las referencias (análisis) son notas breves; el cuerpo es el más largo.
  const bloques = [...xml.matchAll(/<texto[^>]*>([\s\S]*?)<\/texto>/g)].map((m) => m[1] ?? '');
  const cuerpo = bloques.sort((a, b) => b.length - a.length)[0] ?? xml;
  return cuerpo
    .replace(/<\/(p|h\d|li|tr|div)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e: string) => {
      if (e.startsWith('#x')) return String.fromCodePoint(parseInt(e.slice(2), 16));
      if (e.startsWith('#')) return String.fromCodePoint(Number(e.slice(1)));
      return ENTIDADES[e] ?? m;
    })
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim();
}
