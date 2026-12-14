/**
 * El caballero G: un caballero chibi de 32x32 con varias poses.
 * Se arma por capas (capa, piernas, torso, escudo, brazo, cabeza, pluma) para que cada pose
 * mueva solo lo que cambia. Los nombres de los cuadros son los de CUADROS_CABALLERO.
 * Autocontenido a propósito (sin imports): así se puede revisar con un script suelto.
 */

type Pose = {
  /** Cuánto baja el torso y la cabeza (respiración): 0 o 1. */
  respira: number;
  /** Cuánto se inclina la cabeza hacia abajo (reverencia). */
  agacha: number;
  ojos: 'abiertos' | 'cerrados' | 'feliz';
  boca: 'sonrisa' | 'grande';
  brazo: 'abajo' | 'saluda' | 'saluda2' | 'espada' | 'rosa' | 'pecho';
  /** Hacia dónde cae la pluma: -1, 0 o 1. */
  pluma: -1 | 0 | 1;
  /** Vaivén del borde de la capa: -1, 0 o 1. */
  capa: -1 | 0 | 1;
  mejillas?: boolean;
  /** Hacia dónde gira la cara dentro del yelmo (negar con la cabeza): -2 a 2. Cada paso corre 1 px. */
  mira?: number;
  /** Sin yelmo: se ve su pelo (la revelación del final de la carta). */
  sinYelmo?: boolean;
};

const ANCHO = 32;
const ALTO = 32;

function lienzo() {
  const g: string[][] = Array.from({ length: ALTO }, () => Array<string>(ANCHO).fill('.'));
  const px = (x: number, y: number, c: string) => {
    if (x >= 0 && x < ANCHO && y >= 0 && y < ALTO) g[y][x] = c;
  };
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c);
  };
  /** Pieza con contorno noche y esquinas mordidas. */
  const caja = (x: number, y: number, w: number, h: number, c: string) => {
    rect(x - 1, y - 1, w + 2, h + 2, 'N');
    px(x - 1, y - 1, '.');
    px(x + w, y - 1, '.');
    px(x - 1, y + h, '.');
    px(x + w, y + h, '.');
    rect(x, y, w, h, c);
  };
  return { g, px, rect, caja };
}

function armar(p: Pose): string[] {
  const { g, px, rect, caja } = lienzo();
  const b = p.respira;
  const cab = p.agacha; // la cabeza baja, el torso también un poco

  /* --- Capa (detrás de todo) --- */
  caja(7, 18 + b, 18, 9, 'R');
  for (const x of [9, 12, 19, 22]) rect(x, 22 + b, 1, 4, 'N');
  rect(8, 19 + b, 1, 3, 'W');
  // borde inferior de la capa con vaivén
  const base = 27 + b;
  for (let x = 7; x <= 24; x++) px(x, base, (x + p.capa) % 3 === 0 ? '.' : 'N');
  px(7 + (p.capa > 0 ? 1 : 0), base - 1, 'N');
  px(24 - (p.capa < 0 ? 1 : 0), base - 1, 'N');

  /* --- Piernas y botas --- */
  caja(12, 26, 3, 2, 'B');
  caja(16, 26, 3, 2, 'B');
  caja(11, 28, 4, 2, 'M');
  caja(16, 28, 5, 2, 'M');
  px(12, 28, 'K');
  px(17, 28, 'K');

  /* --- Torso --- */
  caja(10, 17 + b + (cab ? 1 : 0), 11, 7, 'C');
  const ty = 17 + b + (cab ? 1 : 0);
  rect(18, ty, 3, 7, 'B');
  rect(11, ty, 1, 3, 'W');
  rect(10, ty + 5, 11, 1, 'M');
  rect(14, ty + 5, 3, 1, 'Y');
  px(15, ty + 5, 'O');
  // corazón del pecho
  const hx = 13;
  const hy = ty + 1;
  for (const [x, y] of [[0, 0], [1, 0], [3, 0], [4, 0], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [1, 2], [2, 2], [3, 2], [2, 3]]) px(hx + x, hy + y, 'R');
  px(hx, hy, 'R');
  px(hx + 1, hy, 'W');

  /* --- Escudo (brazo izquierdo de la pantalla) --- */
  caja(4, 18 + b + (cab ? 1 : 0), 6, 8, 'B');
  rect(4, 18 + b + (cab ? 1 : 0), 1, 8, 'C');
  const sy = 18 + b + (cab ? 1 : 0);
  rect(6, sy + 2, 2, 2, 'Y');
  px(6, sy + 1, 'Y');
  px(7, sy + 4, 'Y');
  px(6, sy + 4, 'O');
  rect(4, sy + 7, 6, 1, 'A');

  /* --- Brazo derecho de la pantalla --- */
  if (p.brazo === 'abajo') {
    caja(21, 18 + b, 3, 5, 'C');
    px(22, 23 + b, 'E');
    px(23, 23 + b, 'E');
    // espada descansando, punta al suelo
    rect(25, 20 + b, 1, 2, 'M');
    rect(24, 22 + b, 3, 1, 'Y');
    rect(25, 23 + b, 1, 6, 'W');
    px(26, 23 + b, 'N');
    for (let y = 23 + b; y < 29; y++) px(26, y, 'C');
    px(25, 29, 'N');
    px(26, 29, 'N');
  } else if (p.brazo === 'espada') {
    // brazo en alto con la espada hacia el cielo
    caja(21, 14, 3, 5, 'C');
    rect(23, 12, 3, 3, 'E');
    rect(24, 8, 1, 4, 'M');
    rect(22, 7, 5, 1, 'Y');
    rect(24, 0, 1, 7, 'W');
    rect(25, 0, 1, 7, 'C');
    px(23, 18, 'C');
    px(24, 2, 'Y');
  } else if (p.brazo === 'saluda' || p.brazo === 'saluda2') {
    const m = p.brazo === 'saluda' ? 0 : 1;
    caja(21, 14, 3, 5, 'C');
    rect(23 + m, 10, 3, 3, 'E');
    px(23 + m, 10, 'N');
    px(25 + m, 10, 'E');
    px(25 + m, 9, 'E');
    rect(25, 20 + b, 1, 2, 'M');
    rect(24, 22 + b, 3, 1, 'Y');
    rect(25, 23 + b, 1, 5, 'C');
  } else if (p.brazo === 'rosa') {
    // brazo estirado ofreciendo una rosa
    caja(21, 18 + b, 6, 3, 'C');
    rect(26, 18 + b, 2, 2, 'E');
    // rosa
    rect(27, 14 + b, 3, 3, 'R');
    px(28, 15 + b, 'W');
    px(27, 14 + b, 'N');
    px(29, 14 + b, 'N');
    px(28, 17 + b, 'H');
    rect(28, 18 + b, 1, 1, 'H');
    px(29, 17 + b, 'H');
    px(30, 16 + b, 'H');
  } else {
    // mano al pecho (reverencia)
    caja(16, 20 + b + 1, 5, 2, 'C');
    rect(14, 20 + b + 1, 2, 2, 'E');
    rect(25, 20 + b, 1, 2, 'M');
    rect(24, 22 + b, 3, 1, 'Y');
    rect(25, 23 + b, 1, 5, 'C');
  }

  /* --- Cabeza: yelmo con visera abierta (en su propio lienzo para poder girarla sola) --- */
  const cabeza = lienzo();
  {
  const { px, rect } = cabeza;
  const hy0 = 5 + b + cab;
  const mira = p.mira ?? 0;
  // la cara (ojos, mejillas, boca) se corre dentro del marco 11..19; lo que sale queda oculto, como al girar
  const cara = (x: number, y: number, c: string) => {
    const X = x + mira;
    if (X >= 11 && X <= 19) px(X, y, c);
  };
  if (p.sinYelmo) {
  // Cabeza sin yelmo: pelo castaño, cara y cuello.
  const pelo = (x0: number, x1: number, r: number, c = 'M') => rect(x0, hy0 + r, x1 - x0 + 1, 1, c);
  rect(11, hy0, 9, 1, 'N');
  pelo(10, 20, 1);
  rect(9, hy0 + 1, 1, 1, 'N');
  rect(21, hy0 + 1, 1, 1, 'N');
  rect(8, hy0 + 2, 1, 9, 'N');
  rect(22, hy0 + 2, 1, 9, 'N');
  pelo(9, 21, 2);
  pelo(9, 21, 3);
  px(12, hy0 + 2, 'K');
  px(13, hy0 + 2, 'K');
  px(14, hy0 + 1, 'K');
  // frente con flequillo ladeado
  pelo(9, 13, 4);
  rect(14, hy0 + 4, 7, 1, 'E');
  pelo(18, 21, 4);
  // cara y patillas
  for (let r = 5; r <= 9; r++) {
    px(9, hy0 + r, 'M');
    rect(10, hy0 + r, 11, 1, 'E');
    px(21, hy0 + r, 'M');
  }
  rect(10, hy0 + 10, 11, 1, 'E');
  rect(9, hy0 + 10, 1, 1, 'N');
  rect(21, hy0 + 10, 1, 1, 'N');
  rect(10, hy0 + 11, 11, 1, 'N');
  px(8, hy0 + 11, '.');
  px(22, hy0 + 11, '.');
  // cuello
  rect(13, hy0 + 11, 5, 1, 'E');
  rect(12, hy0 + 11, 1, 1, 'N');
  rect(18, hy0 + 11, 1, 1, 'N');
  } else {
  const filas = [[11, 19], [10, 20], ...Array.from({ length: 10 }, () => [9, 21])];
  filas.forEach(([a, z], r) => {
    rect(a - 1, hy0 + r, z - a + 3, 1, 'N');
    if (r === 0) rect(a, hy0 - 1, z - a + 1, 1, 'N');
  });
  rect(9, hy0 + 11, 13, 1, 'N');
  rect(9, hy0 + 12, 13, 1, 'N');
  px(8, hy0 + 11, 'N');
  px(22, hy0 + 11, 'N');
  filas.forEach(([a, z], r) => rect(a, hy0 + r, z - a + 1, 1, 'C'));
  rect(20, hy0 + 2, 2, 10, 'B');
  rect(12, hy0 + 1, 3, 1, 'W');
  rect(10, hy0 + 2, 1, 2, 'W');
  // frente (banda del yelmo) y cara
  rect(10, hy0 + 3, 11, 1, 'B');
  rect(11, hy0 + 4, 9, 6, 'E');
  rect(10, hy0 + 4, 1, 6, 'C');
  rect(20, hy0 + 4, 1, 6, 'B');
  // cresta del yelmo y barbilla
  rect(15 + mira, hy0, 1, 3, 'Y');
  rect(14 + mira, hy0, 3, 1, 'O');
  px(15 + mira, hy0, 'Y');
  rect(12, hy0 + 10, 7, 1, 'B');
  rect(11, hy0 + 11, 9, 1, 'B');
  }
  // ojos
  const ey = hy0 + 5;
  const ojos: [number, number][] = [[12, 17]];
  for (const [x0, x1] of ojos) {
    if (p.ojos === 'abiertos') {
      for (const x of [x0, x1]) {
        for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) cara(x + i, ey + j, j === 0 && i === 0 ? 'W' : 'N');
      }
    } else if (p.ojos === 'cerrados') {
      for (const x of [x0, x1]) for (let i = 0; i < 2; i++) cara(x + i, ey + 2, 'N');
    } else {
      for (const x of [x0, x1]) {
        cara(x, ey + 2, 'N');
        cara(x + 1, ey + 1, 'N');
        cara(x + 2, ey + 2, 'N');
      }
    }
  }
  // mejillas y boca
  if (p.mejillas) {
    cara(11, ey + 3, 'R');
    cara(19, ey + 3, 'R');
  } else {
    cara(11, ey + 3, 'K');
    cara(19, ey + 3, 'K');
  }
  const my = hy0 + 9;
  if (p.boca === 'sonrisa') {
    cara(14, my - 1, 'N');
    cara(15, my, 'N');
    cara(16, my - 1, 'N');
  } else {
    for (let i = 14; i < 17; i++) {
      cara(i, my - 1, 'N');
      cara(i, my, 'R');
    }
  }

  if (!p.sinYelmo) {
  /* --- Pluma del yelmo --- */
  const py = hy0 - 1;
  const d = p.pluma;
  const m = mira * 2;
  const plumas: [number, number][] = [
    [14, 0], [15, 0], [16, 0],
    [15, -1], [16, -1], [17, -1],
    [16 + d, -2], [17 + d, -2], [18 + d, -2],
    [17 + d * 2, -3], [18 + d * 2, -3], [19 + d * 2, -3],
  ].map(([x, y]) => [x + m, y]);
  const ocupado = new Set(plumas.map(([x, y]) => `${x},${py + y}`));
  for (const [x, y] of plumas)
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = py + y + dy;
      if (!ocupado.has(`${nx},${ny}`) && ny < hy0 - 1) px(nx, ny, 'N');
    }
  for (const [x, y] of plumas) px(x, py + y, 'R');
  px(15 + m, py - 1, 'W');

  }
  }

  // la cabeza se pega encima del cuerpo
  cabeza.g.forEach((fila, y) =>
    fila.forEach((c, x) => {
      if (c !== '.') px(x, y, c);
    }),
  );

  return g.map((f) => f.join(''));
}

const BASE: Pose = {
  respira: 0,
  agacha: 0,
  ojos: 'abiertos',
  boca: 'sonrisa',
  brazo: 'abajo',
  pluma: 0,
  capa: 0,
  mejillas: true,
};

/** Todos los cuadros del caballero por nombre. */
export const CUADROS_CABALLERO: Record<string, string[]> = {
  caballero_a: armar({ ...BASE }),
  caballero_b: armar({ ...BASE, respira: 1, pluma: 1, capa: 1 }),
  caballero_c: armar({ ...BASE, pluma: -1, capa: -1 }),
  caballero_parpadeo: armar({ ...BASE, respira: 1, ojos: 'cerrados', pluma: 1, capa: 1 }),
  caballero_feliz: armar({ ...BASE, ojos: 'feliz', boca: 'grande', pluma: -1 }),
  caballero_saluda: armar({ ...BASE, ojos: 'feliz', brazo: 'saluda' }),
  caballero_saluda2: armar({ ...BASE, ojos: 'feliz', brazo: 'saluda2', pluma: 1 }),
  caballero_espada: armar({ ...BASE, ojos: 'abiertos', boca: 'grande', brazo: 'espada', pluma: -1, capa: 1 }),
  caballero_rosa: armar({ ...BASE, respira: 1, brazo: 'rosa', ojos: 'feliz', pluma: 1 }),
  caballero_rosa2: armar({ ...BASE, brazo: 'rosa', ojos: 'abiertos', pluma: 0, capa: -1 }),
  caballero_sin_yelmo: armar({ ...BASE, ojos: 'feliz', boca: 'grande', brazo: 'saluda', sinYelmo: true }),
  caballero_sin_yelmo2: armar({ ...BASE, ojos: 'feliz', boca: 'grande', brazo: 'saluda2', sinYelmo: true }),
  caballero_sin_yelmo_a: armar({ ...BASE, sinYelmo: true }),
  caballero_niega_centro: armar({ ...BASE, ojos: 'abiertos', boca: 'grande', mejillas: false }),
  caballero_niega_izq1: armar({ ...BASE, ojos: 'abiertos', boca: 'grande', mejillas: false, mira: -1 }),
  caballero_niega_izq: armar({ ...BASE, ojos: 'abiertos', boca: 'grande', mejillas: false, mira: -2 }),
  caballero_niega_der1: armar({ ...BASE, ojos: 'abiertos', boca: 'grande', mejillas: false, mira: 1 }),
  caballero_niega_der: armar({ ...BASE, ojos: 'abiertos', boca: 'grande', mejillas: false, mira: 2 }),
  caballero_reverencia: armar({ ...BASE, respira: 1, agacha: 2, ojos: 'cerrados', brazo: 'pecho', pluma: 1, capa: 1 }),
};

/** El cuadro por defecto (premio y muestrario). */
export const caballero = CUADROS_CABALLERO.caballero_a;
