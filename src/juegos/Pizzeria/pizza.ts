/**
 * La pizza de la pizzería (día 13): una matriz de 32x32 que se dibuja desde un estado.
 * Sin React: así se puede probar y el juego solo cambia el estado y vuelve a pintar.
 * Letras de la paleta: E crema, W hueso, K caramelo, O girasol-oscuro, Y girasol, R fresa, H hoja, M madera, N noche.
 */

export const N = 32;
export const CENTRO = (N - 1) / 2;
/** Radio de la masa ya estirada. */
export const RADIO = 14.5;
/** Grosor de la corteza. */
const CORTEZA = 2.2;
export const REBANADAS = 8;

export const INGREDIENTES = ['pepperoni', 'hongo', 'albahaca'] as const;
export type Ingrediente = (typeof INGREDIENTES)[number];

export const NOMBRES_INGREDIENTE: Record<Ingrediente, string> = {
  pepperoni: 'Pepperoni',
  hongo: 'Champiñón',
  albahaca: 'Albahaca',
};

/** Cada ingrediente como figurita de 4x4 sobre la rebanada. */
export const FIGURAS: Record<Ingrediente, string[]> = {
  pepperoni: ['.RR.', 'RMRR', 'RRMR', '.RR.'],
  hongo: ['.WW.', 'WEWW', '.EE.', '.MM.'],
  albahaca: ['.H.H', 'HHH.', '.HHH', 'H.H.'],
};

/** Pedido por defecto: qué va en cada rebanada, empezando arriba y girando hacia la derecha. */
export const PEDIDO_BASE: Ingrediente[] = ['pepperoni', 'hongo', 'pepperoni', 'albahaca', 'pepperoni', 'hongo', 'pepperoni', 'albahaca'];

export type Punto = 'crudo' | 'listo' | 'quemado';

export type EstadoPizza = {
  /** 0 = bolita, 1 = masa estirada. */
  masa: number;
  /** Un valor por píxel (N*N): 1 si ya tiene salsa. */
  salsa: Uint8Array;
  queso: boolean;
  /** Qué ingrediente hay en cada rebanada (null = vacía). */
  rebanadas: (Ingrediente | null)[];
  /** Cuánto está horneada. */
  punto: Punto;
  /** Muestra las líneas de corte. */
  cortes: boolean;
};

export const estadoInicial = (): EstadoPizza => ({
  masa: 0,
  salsa: new Uint8Array(N * N),
  queso: false,
  rebanadas: Array<Ingrediente | null>(REBANADAS).fill(null),
  punto: 'crudo',
  cortes: false,
});

const dist = (x: number, y: number) => Math.hypot(x - CENTRO, y - CENTRO);

/** ¿Este píxel es parte de la zona que se unta de salsa? (dentro de la corteza) */
export const esSalsable = (x: number, y: number) => dist(x, y) < RADIO - CORTEZA;

/** Píxeles que hay que cubrir de salsa. */
export const PIXELES_SALSA: number = (() => {
  let n = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (esSalsable(x, y)) n++;
  return n;
})();

/** Pinta con una brocha redonda alrededor de (cx, cy). Devuelve cuántos píxeles nuevos cubrió. */
export function pintarSalsa(salsa: Uint8Array, cx: number, cy: number, radio = 2.4): number {
  let nuevos = 0;
  for (let y = Math.floor(cy - radio); y <= Math.ceil(cy + radio); y++)
    for (let x = Math.floor(cx - radio); x <= Math.ceil(cx + radio); x++) {
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      if (Math.hypot(x - cx, y - cy) > radio || !esSalsable(x, y)) continue;
      if (!salsa[y * N + x]) {
        salsa[y * N + x] = 1;
        nuevos++;
      }
    }
  return nuevos;
}

export const cubierto = (salsa: Uint8Array): number => {
  let n = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (salsa[y * N + x] && esSalsable(x, y)) n++;
  return n / PIXELES_SALSA;
};

/** Qué rebanada es el píxel (x, y): 0 es la de arriba a la derecha del eje, girando como el reloj. */
export function rebanadaDe(x: number, y: number): number {
  const ang = Math.atan2(x - CENTRO, -(y - CENTRO)); // 0 arriba, crece hacia la derecha
  const vuelta = (ang + Math.PI * 2) % (Math.PI * 2);
  return Math.floor(vuelta / ((Math.PI * 2) / REBANADAS)) % REBANADAS;
}

/** Centro de una rebanada en píxeles. */
export function centroRebanada(i: number): { x: number; y: number } {
  const ang = ((i + 0.5) * Math.PI * 2) / REBANADAS;
  return { x: CENTRO + Math.sin(ang) * 8.4, y: CENTRO - Math.cos(ang) * 8.4 };
}

const hash = (x: number, y: number) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

const COLORES: Record<Punto, { corteza: string; masa: string; queso: string; mancha: string }> = {
  crudo: { corteza: 'E', masa: 'W', queso: 'E', mancha: 'W' },
  listo: { corteza: 'K', masa: 'E', queso: 'Y', mancha: 'O' },
  quemado: { corteza: 'M', masa: 'K', queso: 'O', mancha: 'N' },
};

/** Dibuja la pizza completa como matriz de texto lista para <Sprite>. */
export function dibujarPizza(e: EstadoPizza): string[] {
  const r = 3 + e.masa * (RADIO - 3);
  const c = COLORES[e.punto];
  const filas: string[][] = Array.from({ length: N }, () => Array<string>(N).fill('.'));

  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const d = dist(x, y);
      if (d > r + 1) continue;
      if (d > r) {
        filas[y][x] = 'N';
        continue;
      }
      const h = hash(x, y) % 19;
      if (e.masa < 1) {
        // bolita de masa: crema con un brillo arriba a la izquierda
        filas[y][x] = d > r - 1.2 || (x + y > CENTRO * 2 + r * 0.5 && h < 8) ? 'E' : 'W';
        continue;
      }
      if (d > r - CORTEZA) {
        filas[y][x] = h === 0 ? c.mancha : c.corteza;
        continue;
      }
      if (e.salsa[y * N + x]) {
        filas[y][x] = e.queso ? (d > r - CORTEZA - 1.2 ? 'R' : h < 2 ? c.mancha : c.queso) : h === 0 ? 'O' : 'R';
      } else filas[y][x] = h === 0 ? 'E' : c.masa;
    }

  // líneas de corte
  if (e.cortes) {
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const d = dist(x, y);
        if (d < 2 || d > r - CORTEZA - 0.3 || filas[y][x] === '.') continue;
        for (let k = 0; k < REBANADAS; k++) {
          const ang = (k * Math.PI * 2) / REBANADAS;
          const perp = Math.abs((x - CENTRO) * Math.cos(ang) + (y - CENTRO) * Math.sin(ang));
          const along = (x - CENTRO) * Math.sin(ang) - (y - CENTRO) * Math.cos(ang);
          if (perp < 0.55 && along > 0 && (x + y) % 2 === 0) filas[y][x] = e.queso ? 'O' : 'K';
        }
      }
  }

  // ingredientes
  e.rebanadas.forEach((ing, i) => {
    if (!ing) return;
    const { x, y } = centroRebanada(i);
    FIGURAS[ing].forEach((fila, j) =>
      [...fila].forEach((ch, k) => {
        const px = Math.round(x) - 2 + k;
        const py = Math.round(y) - 2 + j;
        if (ch !== '.' && filas[py]?.[px] && filas[py][px] !== '.') {
          filas[py][px] = ch;
        }
      }),
    );
  });

  return filas.map((f) => f.join(''));
}

/** Figurita de 4x4 ampliada a un icono de 16x16 para la bandeja. */
export function iconoIngrediente(ing: Ingrediente): string[] {
  const f = FIGURAS[ing];
  const lienzo = Array.from({ length: 16 }, () => Array<string>(16).fill('.'));
  f.forEach((fila, j) =>
    [...fila].forEach((ch, k) => {
      if (ch === '.') return;
      for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) lienzo[2 + j * 3 + dy][2 + k * 3 + dx] = ch;
    }),
  );
  // contorno noche alrededor de lo pintado
  const copia = lienzo.map((r) => [...r]);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (copia[y][x] !== '.') continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => (copia[y + dy]?.[x + dx] ?? '.') !== '.')) lienzo[y][x] = 'N';
    }
  return lienzo.map((r) => r.join(''));
}

/** Posición del horno (0..1) → en qué punto está la pizza. */
export function puntoEn(pos: number, ini: number, fin: number): Punto {
  return pos < ini ? 'crudo' : pos <= fin ? 'listo' : 'quemado';
}
