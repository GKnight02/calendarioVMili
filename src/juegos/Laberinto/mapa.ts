/** Lógica del laberinto, sin React: se prueba en tests. */
import { aleatorio } from '../azar';

export type Punto = { x: number; y: number };

/**
 * Laberinto perfecto (todas las celdas conectadas por un solo camino): devuelve una grilla de muros (true = pared).
 * ramas = 0 es "backtracking" puro: pasillos largos y pocos cruces. Con ramas > 0, a veces se sigue cavando
 * desde una celda cualquiera ya abierta ("growing tree"): salen más cruces y callejones sin salida.
 */
export function generar(ancho: number, alto: number, semilla: number, ramas = 0): boolean[][] {
  const W = ancho * 2 + 1;
  const H = alto * 2 + 1;
  const g = Array.from({ length: H }, () => Array<boolean>(W).fill(true));
  const azar = aleatorio(semilla);
  const pila: [number, number][] = [[0, 0]];
  const visto = new Set(['0,0']);
  g[1][1] = false;
  while (pila.length) {
    const i = ramas > 0 && azar() < ramas ? Math.floor(azar() * pila.length) : pila.length - 1;
    const [cx, cy] = pila[i];
    const vecinos = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
      .map(([dx, dy]) => [cx + dx, cy + dy, dx, dy] as const)
      .filter(([x, y]) => x >= 0 && y >= 0 && x < ancho && y < alto && !visto.has(`${x},${y}`));
    if (!vecinos.length) {
      pila.splice(i, 1);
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

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const clave = (p: Punto) => `${p.x},${p.y}`;

/** Distancia (en baldosas) desde `desde` a cada baldosa libre. */
export function distancias(muros: boolean[][], desde: Punto): Map<string, number> {
  const dist = new Map([[clave(desde), 0]]);
  const cola = [desde];
  for (let k = 0; k < cola.length; k++) {
    const q = cola[k];
    for (const [dx, dy] of DIRS) {
      const s = { x: q.x + dx, y: q.y + dy };
      if (libre(muros, s.x, s.y) && !dist.has(clave(s))) {
        dist.set(clave(s), dist.get(clave(q))! + 1);
        cola.push(s);
      }
    }
  }
  return dist;
}

/** Camino más corto entre dos baldosas (incluye ambas). */
export function caminoEntre(muros: boolean[][], a: Punto, b: Punto): Punto[] {
  const previo = new Map<string, Punto | null>([[clave(a), null]]);
  const cola = [a];
  for (let k = 0; k < cola.length && !previo.has(clave(b)); k++) {
    const q = cola[k];
    for (const [dx, dy] of DIRS) {
      const s = { x: q.x + dx, y: q.y + dy };
      if (libre(muros, s.x, s.y) && !previo.has(clave(s))) {
        previo.set(clave(s), q);
        cola.push(s);
      }
    }
  }
  const camino: Punto[] = [];
  for (let q: Punto | null = b; q; q = previo.get(clave(q)) ?? null) camino.unshift(q);
  return camino;
}

export type Mapa = { muros: boolean[][]; inicio: Punto; meta: Punto; llaves: Punto[] };

/**
 * Arma el laberinto del día. Sin llaves, la meta va en la esquina de abajo a la derecha (como siempre).
 * Con llaves, la meta va en la celda más lejana de la salida y cada llave en un callejón sin salida
 * lejano, lo más separados posible entre sí: hay que recorrer casi todo el jardín.
 */
export function armarMapa(ancho: number, alto: number, semilla: number, opciones: { llaves?: number; ramas?: number } = {}): Mapa {
  const muros = generar(ancho, alto, semilla, opciones.ramas ?? 0);
  const W = muros[0].length;
  const H = muros.length;
  const inicio = { x: 1, y: 1 };
  const n = Math.max(0, Math.min(5, Math.floor(opciones.llaves ?? 0)));
  if (!n) return { muros, inicio, meta: { x: W - 2, y: H - 2 }, llaves: [] };

  const desdeInicio = distancias(muros, inicio);
  const celdas: Punto[] = [];
  for (let y = 1; y < H; y += 2) for (let x = 1; x < W; x += 2) celdas.push({ x, y });
  const lejania = (p: Punto) => desdeInicio.get(clave(p)) ?? 0;
  const meta = celdas.reduce((a, b) => (lejania(b) > lejania(a) ? b : a));
  const callejones = celdas.filter(
    (c) => DIRS.filter(([dx, dy]) => libre(muros, c.x + dx, c.y + dy)).length === 1 && clave(c) !== clave(inicio) && clave(c) !== clave(meta),
  );
  const maximo = lejania(meta);
  // Solo callejones de la mitad lejana; si no alcanzan, cualquiera.
  let candidatos = callejones.filter((c) => lejania(c) >= maximo * 0.35);
  if (candidatos.length < n) candidatos = callejones;
  const elegidas: Punto[] = [];
  const mapas = [distancias(muros, inicio), distancias(muros, meta)];
  while (elegidas.length < n && candidatos.length) {
    // La que queda más lejos (caminando) de la salida, la meta y las otras llaves.
    const mejor = candidatos.reduce((a, b) => {
      const cerca = (p: Punto) => Math.min(...mapas.map((m) => m.get(clave(p)) ?? 0));
      return cerca(b) > cerca(a) ? b : a;
    });
    elegidas.push(mejor);
    mapas.push(distancias(muros, mejor));
    candidatos = candidatos.filter((c) => clave(c) !== clave(mejor));
  }
  return { muros, inicio, meta, llaves: elegidas };
}

/**
 * Recorrido completo: de la salida a cada llave (la más cercana primero) y luego a la meta.
 * Lo usan las pruebas para jugar el laberinto como lo haría ella.
 */
export function recorrido(mapa: Mapa): Punto[] {
  const { muros, inicio, meta } = mapa;
  let pos = inicio;
  let faltan = [...mapa.llaves];
  const total: Punto[] = [inicio];
  while (faltan.length) {
    const d = distancias(muros, pos);
    const sig = faltan.reduce((a, b) => ((d.get(clave(b)) ?? 1e9) < (d.get(clave(a)) ?? 1e9) ? b : a));
    total.push(...caminoEntre(muros, pos, sig).slice(1));
    pos = sig;
    faltan = faltan.filter((k) => k !== sig);
  }
  total.push(...caminoEntre(muros, pos, meta).slice(1));
  return total;
}
