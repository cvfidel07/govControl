/** Último dato de una serie, tal como lo guarda data/indicadores (sin etiqueta). */
export interface DatoFuente {
  valor: number;
  periodo: string;
  /** Fecha de publicación; si la fuente no la da, la del día en que se detecta (se avisa en el informe). */
  publicado: string;
  /** true si "publicado" es la fecha de detección y no la de la fuente. */
  publicadoEstimado?: boolean;
}

export type Adaptador = (serie: string) => Promise<DatoFuente | null>;
