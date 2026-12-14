/**
 * Nonograma: cada parte es un dibujo de casillas pintadas (1) y vacías (0).
 * El dibujo vive solo en `respuestas` ("0110/1001|..."); el navegador recibe los números
 * de cada fila y columna. Gana cualquier grilla que cumpla todos los números, aunque no
 * sea idéntica al dibujo: así una solución válida nunca se rechaza.
 */
export type Pistas = { filas: number[][]; columnas: number[][] };

/** "0110/1001" → [[0,1,1,0],[1,0,0,1]]. null si no es una grilla rectangular de 0 y 1. */
export function leerGrilla(texto: string): number[][] | null {
  const filas = texto.trim().split('/');
  if (!filas[0]) return null;
  const ancho = filas[0].length;
  if (!filas.every((f) => f.length === ancho && /^[01]+$/.test(f))) return null;
  return filas.map((f) => [...f].map(Number));
}

/** Largo de cada tramo pintado de una línea: [1,1,0,1] → [2,1]. */
export function bloques(linea: number[]): number[] {
  const r: number[] = [];
  let n = 0;
  for (const c of linea) {
    if (c) n++;
    else if (n) {
      r.push(n);
      n = 0;
    }
  }
  if (n) r.push(n);
  return r;
}

export function pistasDe(grilla: number[][]): Pistas {
  return {
    filas: grilla.map(bloques),
    columnas: (grilla[0] ?? []).map((_, x) => bloques(grilla.map((f) => f[x]))),
  };
}

const iguales = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/** ¿La grilla cumple los números de todas sus filas y columnas? */
export function cumple(grilla: number[][], pistas: Pistas): boolean {
  if (grilla.length !== pistas.filas.length || (grilla[0]?.length ?? 0) !== pistas.columnas.length) return false;
  const p = pistasDe(grilla);
  return p.filas.every((f, i) => iguales(f, pistas.filas[i])) && p.columnas.every((c, i) => iguales(c, pistas.columnas[i]));
}

/** Los dibujos de cada parte, a partir de la respuesta guardada. */
export function dibujos(respuesta: string): number[][][] {
  return respuesta.split('|').flatMap((t) => {
    const g = leerGrilla(t);
    return g ? [g] : [];
  });
}

/** Qué partes de la respuesta enviada cumplen sus números (una parte vacía aún no se juega). */
export function revisarNonograma(respuesta: string, enviada: string): boolean[] {
  const dadas = enviada.split('|');
  return dibujos(respuesta).map((d, i) => {
    const g = leerGrilla(dadas[i] ?? '');
    return g !== null && cumple(g, pistasDe(d));
  });
}
