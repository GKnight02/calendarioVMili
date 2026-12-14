/**
 * Piezas de tubo: un número de 0 a 15 con sus bocas (arriba 1, derecha 2, abajo 4, izquierda 8),
 * escrito como un dígito hex. Misma convención que worker/tuberias.ts (los tests comprueban que coinciden).
 */
export type Tablero = number[][];

export const ARRIBA = 1;
export const DERECHA = 2;
export const ABAJO = 4;
export const IZQUIERDA = 8;

const LADOS = [
  [0, -1, ARRIBA, ABAJO],
  [1, 0, DERECHA, IZQUIERDA],
  [0, 1, ABAJO, ARRIBA],
  [-1, 0, IZQUIERDA, DERECHA],
] as const;

/** Un cuarto de vuelta a la derecha. */
export function girar(pieza: number): number {
  return ((pieza << 1) | (pieza >> 3)) & 15;
}

/** Cuartos de vuelta a la derecha para pasar de `a` a `b` (null si no es la misma pieza). */
export function girosHasta(a: number, b: number): number | null {
  for (let k = 0, m = a; k < 4; k++, m = girar(m)) if (m === b) return k;
  return null;
}

/** La pieza girada `k` cuartos de vuelta. */
export function girada(pieza: number, k: number): number {
  let m = pieza;
  for (let i = ((k % 4) + 4) % 4; i > 0; i--) m = girar(m);
  return m;
}

export function leerTablero(texto: string): Tablero {
  return texto
    .trim()
    .toLowerCase()
    .split('/')
    .map((f) => [...f].map((c) => parseInt(c, 16) || 0));
}

export function aTexto(t: Tablero): string {
  return t.map((f) => f.map((m) => m.toString(16)).join('')).join('/');
}

/**
 * Hasta dónde llega el gas que entra por la izquierda de la fila `gas`: cada casilla con gas y a
 * cuántos pasos del balón está (para que se encienda como una ola). `horno` dice si sale por la derecha de esa fila.
 */
export function recorrerGas(t: Tablero, gas: number, horno: number): { pasos: Map<string, number>; llega: boolean } {
  const pasos = new Map<string, number>();
  const alto = t.length;
  const ancho = t[0]?.length ?? 0;
  if (!((t[gas]?.[0] ?? 0) & IZQUIERDA)) return { pasos, llega: false };
  pasos.set(`0,${gas}`, 0);
  const cola: [number, number][] = [[0, gas]];
  let llega = false;
  while (cola.length) {
    const [x, y] = cola.shift()!;
    if (x === ancho - 1 && y === horno && t[y][x] & DERECHA) llega = true;
    for (const [dx, dy, boca, recibe] of LADOS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!(t[y][x] & boca) || nx < 0 || ny < 0 || nx >= ancho || ny >= alto || !(t[ny][nx] & recibe) || pasos.has(`${nx},${ny}`)) continue;
      pasos.set(`${nx},${ny}`, pasos.get(`${x},${y}`)! + 1);
      cola.push([nx, ny]);
    }
  }
  return { pasos, llega };
}

/** Bocas de una pieza como texto para lectores de pantalla ("arriba y derecha"). */
export function describirPieza(m: number): string {
  const nombres = [
    [ARRIBA, 'arriba'],
    [DERECHA, 'derecha'],
    [ABAJO, 'abajo'],
    [IZQUIERDA, 'izquierda'],
  ] as const;
  const bocas = nombres.filter(([b]) => m & b).map(([, n]) => n);
  if (!bocas.length) return 'sin tubo';
  return bocas.length === 1 ? bocas[0] : `${bocas.slice(0, -1).join(', ')} y ${bocas[bocas.length - 1]}`;
}
