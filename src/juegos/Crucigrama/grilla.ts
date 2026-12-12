/** Lógica del crucigrama, sin React: se prueba en tests. Las letras correctas nunca están aquí. */

export type Palabra = { pista: string; fila: number; col: number; dir: 'h' | 'v'; largo: number };

export type Casilla = { x: number; y: number; numero?: number; palabras: number[] };

export type Grilla = {
  ancho: number;
  alto: number;
  /** "x,y" → casilla (solo las que llevan letra). */
  casillas: Map<string, Casilla>;
  /** Casillas de cada palabra, en orden. */
  celdas: { x: number; y: number }[][];
  /** Número que se ve en la grilla, por palabra (como en el periódico: en orden de lectura). */
  numeros: number[];
};

export const clave = (x: number, y: number) => `${x},${y}`;

export function armarGrilla(palabras: Palabra[]): Grilla {
  const casillas = new Map<string, Casilla>();
  const celdas = palabras.map((p, i) =>
    Array.from({ length: p.largo }, (_, k) => {
      const x = p.col + (p.dir === 'h' ? k : 0);
      const y = p.fila + (p.dir === 'v' ? k : 0);
      const c = casillas.get(clave(x, y)) ?? { x, y, palabras: [] };
      c.palabras.push(i);
      casillas.set(clave(x, y), c);
      return { x, y };
    }),
  );
  // Numeración: cada casilla donde empieza alguna palabra, de izquierda a derecha y de arriba abajo.
  const inicios = [...new Set(palabras.map((p) => clave(p.col, p.fila)))]
    .map((k) => casillas.get(k)!)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  inicios.forEach((c, i) => (c.numero = i + 1));
  const numeros = palabras.map((p) => casillas.get(clave(p.col, p.fila))!.numero!);
  let ancho = 0;
  let alto = 0;
  for (const c of casillas.values()) {
    ancho = Math.max(ancho, c.x + 1);
    alto = Math.max(alto, c.y + 1);
  }
  return { ancho, alto, casillas, celdas, numeros };
}

/** Lo que se manda al servidor: cada palabra con las letras escritas, unidas por "|". */
export function respuestaDe(grilla: Grilla, letras: Record<string, string>): string {
  return grilla.celdas.map((cs) => cs.map((c) => letras[clave(c.x, c.y)] ?? ' ').join('')).join('|');
}

/** Siguiente casilla de la palabra que no esté bloqueada (o la misma si es la última). */
export function siguiente(grilla: Grilla, palabra: number, desde: number, bloqueadas: Set<string>, paso = 1): number {
  const cs = grilla.celdas[palabra];
  for (let i = desde + paso; i >= 0 && i < cs.length; i += paso) if (!bloqueadas.has(clave(cs[i].x, cs[i].y))) return i;
  return desde;
}
