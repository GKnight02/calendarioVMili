/** Lógica del laberinto, sin React: se prueba en tests. */
import { aleatorio } from '../azar';

export type Punto = { x: number; y: number };

/** Laberinto perfecto con "backtracking": devuelve una grilla de muros (true = pared). */
export function generar(ancho: number, alto: number, semilla: number): boolean[][] {
  const W = ancho * 2 + 1;
  const H = alto * 2 + 1;
  const g = Array.from({ length: H }, () => Array<boolean>(W).fill(true));
  const azar = aleatorio(semilla);
  const pila: [number, number][] = [[0, 0]];
  const visto = new Set(['0,0']);
  g[1][1] = false;
  while (pila.length) {
    const [cx, cy] = pila[pila.length - 1];
    const vecinos = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
      .map(([dx, dy]) => [cx + dx, cy + dy, dx, dy] as const)
      .filter(([x, y]) => x >= 0 && y >= 0 && x < ancho && y < alto && !visto.has(`${x},${y}`));
    if (!vecinos.length) {
      pila.pop();
      continue;
    }
    const [nx, ny, dx, dy] = vecinos[Math.floor(azar() * vecinos.length)];
    g[cy * 2 + 1 + dy][cx * 2 + 1 + dx] = false;
    g[ny * 2 + 1][nx * 2 + 1] = false;
    visto.add(`${nx},${ny}`);
    pila.push([nx, ny]);
  }
  return g;
}

export const libre = (muros: boolean[][], x: number, y: number) =>
  y >= 0 && y < muros.length && x >= 0 && x < muros[0].length && !muros[y][x];

/**
 * Un deslizamiento: avanza mientras el pasillo siga recto y se detiene en cada cruce o en la meta.
 * Devuelve las baldosas recorridas (vacío si hay pared).
 */
export function avanzar(muros: boolean[][], desde: Punto, dx: number, dy: number, meta: Punto): Punto[] {
  let { x, y } = desde;
  const camino: Punto[] = [];
  while (libre(muros, x + dx, y + dy)) {
    x += dx;
    y += dy;
    camino.push({ x, y });
    if (x === meta.x && y === meta.y) break;
    const lados = dx !== 0 ? libre(muros, x, y - 1) || libre(muros, x, y + 1) : libre(muros, x - 1, y) || libre(muros, x + 1, y);
    if (lados && camino.length % 2 === 0) break;
  }
  return camino;
}
