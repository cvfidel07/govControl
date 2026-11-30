# govControl

Web pública de seguimiento del Gobierno de España salido de las generales del 29-N-2026: promesas de PP y Vox y su cumplimiento en el BOE, e indicadores del país frente a su valor de partida.

- Especificación (fuente de verdad): [docs/especificacion.md](docs/especificacion.md)
- Plan de implementación (prompt de trabajo para generar la web): [docs/plan-implementacion.md](docs/plan-implementacion.md)
- Proyecto hermano con la misma pila y el mismo proceso: `F:\DEV\fgcEventWeb` (FGC España Live)

## Convenciones

- Pila: Astro estático + TypeScript estricto + Zod (`astro/zod`) en el build + Cloudflare Pages + GitHub Actions.
- Todos los datos viven en `data/` como JSON validados en el build. Un dato roto hace fallar el build con un error que nombra archivo y campo.
- Todo en español: textos de la web, documentación, nombres del dominio y comentarios.
- Neutralidad: mismo criterio para los dos partidos, sin opinión y todo con fuente. Nunca inventes una promesa ni un valor de indicador.
- El bloque `base` de un indicador ya publicado no se cambia nunca.
- Los cambios llegan a `main` solo por pull request. No hagas commit ni push sin que @cvfidel07 lo pida.
- Secretos solo en GitHub Actions o en Cloudflare, nunca en el repositorio.
