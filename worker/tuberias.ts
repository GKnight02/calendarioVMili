/**
 * "Enciende la brasa" (tipo tuberias): cada casilla es una pieza de tubo escrita como un dígito hex
 * con sus bocas: arriba 1, derecha 2, abajo 4, izquierda 8 ("3" = └, "5" = │, "7" = ├). Las filas
 * van unidas por "/" y las partes por "|". El gas entra por la izquierda de la fila `gas` y tiene que
 * salir por la derecha de la fila `horno`. El tablero revuelto es público (config.partes); el servidor
 * solo revisa que lo enviado sean las mismas piezas, giradas, y que el gas llegue al horno.
 */
export type ParteTuberias = { tablero: string; gas: number; horno: number; giros?: number | null };

/** [dx, dy, boca, boca del vecino que la recibe] */
const LADOS = [
  [0, -1, 1, 4],
  [1, 0, 2, 8],
  [0, 1, 4, 1],
  [-1, 0, 8, 2],
] as const;

/** Un cuarto de vuelta a la derecha: arriba → derecha → abajo → izquierda. */
export function girar(pieza: number): number {
  return ((pieza << 1) | (pieza >> 3)) & 15;
}

/** `b` es la pieza `a` girada (0 a 3 cuartos de vuelta). */
export function mismaPieza(a: number, b: number): boolean {
  for (let k = 0, m = a; k < 4; k++, m = girar(m)) if (m === b) return true;
  return false;
}

/** "5aa33/caaa5" → filas de números, o null si no es una grilla rectangular de dígitos hex. */
export function leerTablero(texto: string): number[][] | null {
  const filas = texto.trim().toLowerCase().split('/');
  const ancho = filas[0]?.length ?? 0;
  if (!ancho || !filas.every((f) => f.length === ancho && /^[0-9a-f]+$/.test(f))) return null;
  return filas.map((f) => [...f].map((c) => parseInt(c, 16)));
}

/** El gas llega a la boca derecha de la fila `horno`, entrando por la izquierda de la fila `gas`. */
export function llegaAlHorno(t: number[][], gas: number, horno: number): boolean {
  const alto = t.length;
  const ancho = t[0]?.length ?? 0;
  if (!((t[gas]?.[0] ?? 0) & 8)) return false;
  const vistos = new Set([`0,${gas}`]);
  const cola: [number, number][] = [[0, gas]];
  while (cola.length) {
    const [x, y] = cola.shift()!;
    if (x === ancho - 1 && y === horno && t[y][x] & 2) return true;
    for (const [dx, dy, boca, recibe] of LADOS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!(t[y][x] & boca) || nx < 0 || ny < 0 || nx >= ancho || ny >= alto || !(t[ny][nx] & recibe) || vistos.has(`${nx},${ny}`)) continue;
      vistos.add(`${nx},${ny}`);
      cola.push([nx, ny]);
    }
  }
  return false;
}

/** Qué partes de `enviada` ("tablero|tablero") son las piezas de la parte, giradas, con el gas llegando al horno. */
export function revisarTuberias(partes: ParteTuberias[], enviada: string): boolean[] {
  const dadas = enviada.split('|');
  return partes.map((p, i) => {
    const original = leerTablero(p.tablero);
    const dada = dadas[i] === undefined ? null : leerTablero(dadas[i]);
    if (!original || !dada || dada.length !== original.length || dada[0].length !== original[0].length) return false;
    if (!original.every((fila, y) => fila.every((m, x) => mismaPieza(m, dada[y][x])))) return false;
    return llegaAlHorno(dada, p.gas, p.horno);
  });
}
