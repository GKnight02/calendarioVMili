/** Lo que manda el servidor por cada parte: los números de cada fila y columna (nunca el dibujo). */
export type Pistas = { filas: number[][]; columnas: number[][] };

/** 0 vacía, 1 pintada, 2 marcada con X (para ella: "aquí seguro no va"). */
export type Celda = 0 | 1 | 2;
export type Grilla = Celda[][];

export const VACIA: Celda = 0;
export const PINTADA: Celda = 1;
export const MARCADA: Celda = 2;

export function grillaVacia(p: Pistas): Grilla {
  return p.filas.map(() => p.columnas.map(() => VACIA));
}

/** Largo de cada tramo pintado de una línea (las X cuentan como vacías). */
export function bloques(linea: Celda[]): number[] {
  const r: number[] = [];
  let n = 0;
  for (const c of linea) {
    if (c === PINTADA) n++;
    else if (n) {
      r.push(n);
      n = 0;
    }
  }
  if (n) r.push(n);
  return r;
}

const iguales = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

export const fila = (g: Grilla, y: number) => g[y];
export const columna = (g: Grilla, x: number) => g.map((f) => f[x]);

/** ¿Esta línea ya tiene exactamente sus números? (un 0 en la pista = línea vacía) */
export function lineaLista(linea: Celda[], pista: number[]): boolean {
  return iguales(bloques(linea), pista.filter((n) => n > 0));
}

/** Filas y columnas que no cumplen sus números (para avisar en fácil y media). */
export function lineasMal(g: Grilla, p: Pistas): { filas: number[]; columnas: number[] } {
  return {
    filas: p.filas.flatMap((pista, y) => (lineaLista(fila(g, y), pista) ? [] : [y])),
    columnas: p.columnas.flatMap((pista, x) => (lineaLista(columna(g, x), pista) ? [] : [x])),
  };
}

/** Grilla → "0110/1001", como la espera el servidor. */
export function aTexto(g: Grilla): string {
  return g.map((f) => f.map((c) => (c === PINTADA ? '1' : '0')).join('')).join('/');
}

/** Números que se muestran: una línea vacía muestra un 0. */
export const numeros = (pista: number[]) => (pista.length ? pista : [0]);

export const pintadas = (g: Grilla) => g.flat().filter((c) => c === PINTADA).length;

/** Cambia una casilla sin mutar la grilla. */
export function poner(g: Grilla, x: number, y: number, valor: Celda): Grilla {
  if (g[y]?.[x] === undefined || g[y][x] === valor) return g;
  return g.map((f, j) => (j === y ? f.map((c, i) => (i === x ? valor : c)) : f));
}
