/**
 * Polluelo: el nivel y la física, sin nada de DOM (así se puede probar en Node con un jugador automático).
 * Todo en "píxeles de juego": la pantalla es de 152x88 y el CSS la agranda por enteros.
 */

export const T = 8; // tamaño de una baldosa
export const VISTA_W = 152;
export const VISTA_H = 88;
export const SUELO_Y = 64; // altura del césped
export const MITAD = 5; // medio ancho del cuerpo
export const ALTO = 11; // alto del cuerpo
export const MUERTE_Y = VISTA_H + 22; // más abajo de esto cayó a la zanja

// Física (píxeles y segundos)
export const VEL = 54;
export const SALTO = 200;
export const GRAV = 540;
export const CAIDA_MAX = 230;
const ACEL_SUELO = 900;
const ACEL_AIRE = 520;
const FRENO_SUELO = 1100;
const FRENO_AIRE = 260;
const BUFFER = 0.13; // si pulsas saltar un poquito antes de aterrizar, salta igual
export const PASO_SIM = 1 / 60;

export type Rect = { x: number; y: number; w: number; h: number };
export type Movil = { x: number; y: number; w: number; dx: number; dy: number; periodo: number; fase: number };
export type Nivel = {
  largo: number;
  /** Césped: sólido por los lados y por abajo. */
  suelo: Rect[];
  /** Cajas y fardos: sólidos. */
  cajas: Rect[];
  /** Tablones: se pisan desde arriba y se atraviesan desde abajo. */
  tablones: Rect[];
  moviles: Movil[];
  semillas: { x: number; y: number }[];
  /** x de cada puesto (el primero es la salida). */
  puestos: number[];
  /** x de la gallina. */
  gallina: number;
};

export type Pollo = {
  x: number; // centro
  y: number; // pies
  vx: number;
  vy: number;
  suelo: boolean;
  /** índice de la plataforma móvil que lo lleva, o -1 */
  sobre: number;
  coyote: number;
  buffer: number;
  dir: 1 | -1;
};
export type Entrada = { izq: boolean; der: boolean; /** se mantiene apretado */ salto: boolean; /** recién apretado */ saltoNuevo: boolean };
export type Evento = 'salto' | 'aterriza' | 'cae';
export type Parametros = { coyote: number };

/** Qué cambia con la dificultad: vidas, qué tan lentas van las plataformas y cuánta gracia hay al saltar del borde. */
export function parametrosDe(dificultad: 'facil' | 'medio' | 'dificil') {
  const i = dificultad === 'facil' ? 0 : dificultad === 'medio' ? 1 : 2;
  return { vidas: [5, 4, 3][i], ritmo: [1.2, 1, 0.88][i], coyote: [0.12, 0.09, 0.07][i] };
}

export function crearPollo(x: number): Pollo {
  return { x, y: SUELO_Y, vx: 0, vy: 0, suelo: true, sobre: -1, coyote: 0, buffer: 0, dir: 1 };
}

/**
 * Construye el camino de la granja. `ritmo` estira el vaivén de las plataformas móviles
 * (más alto = más lento).
 */
export function construirNivel(ritmo = 1): Nivel {
  const suelo: Rect[] = [];
  const cajas: Rect[] = [];
  const tablones: Rect[] = [];
  const moviles: Movil[] = [];
  const semillas: Nivel['semillas'] = [];
  const puestos: number[] = [];
  let c = 0; // cursor, en baldosas
  let c0 = 0; // inicio del tramo actual

  /** Tramo de césped. */
  const pasto = (n: number) => {
    c0 = c;
    suelo.push({ x: c * T, y: SUELO_Y, w: n * T, h: VISTA_H - SUELO_Y + 40 });
    c += n;
  };
  /** Zanja: n baldosas sin suelo. */
  const zanja = (n: number) => {
    c0 = c;
    c += n;
  };
  /** Caja de w x h baldosas, dx baldosas desde el inicio del tramo. */
  const caja = (dx: number, w: number, h: number) => cajas.push({ x: (c0 + dx) * T, y: SUELO_Y - h * T, w: w * T, h: h * T });
  /** Tablón de w baldosas a e baldosas sobre el césped. */
  const tablon = (dx: number, w: number, e: number) => tablones.push({ x: (c0 + dx) * T, y: SUELO_Y - e * T, w: w * T, h: 4 });
  const puesto = (dx: number) => puestos.push((c0 + dx) * T);
  /** Plataforma que va y viene sobre la zanja. */
  const movil = (dx: number, w: number, recorrido: number, periodo: number, fase = 0) =>
    moviles.push({ x: (c0 + dx) * T, y: SUELO_Y, w: w * T, dx: recorrido, dy: 0, periodo: periodo * ritmo, fase });
  /** Semillas en fila (x en baldosas desde el tramo, y en píxeles sobre el césped). */
  const fila = (dx: number, n: number, alto = 10, sep = 1) => {
    for (let i = 0; i < n; i++) semillas.push({ x: (c0 + dx + i * sep) * T + T / 2, y: SUELO_Y - alto });
  };
  /** Arco de semillas sobre una zanja. */
  const arco = (dx: number, n: number, alto = 22) => {
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0.5 : i / (n - 1);
      semillas.push({ x: (c0 + dx + i) * T + T / 2, y: SUELO_Y - 8 - Math.sin(u * Math.PI) * (alto - 8) });
    }
  };

  // 1. Pradera de salida
  pasto(14);
  puesto(2);
  fila(5, 4);
  // 2. Primera zanja, chiquita
  zanja(2);
  arco(0, 2, 14);
  pasto(9);
  caja(4, 2, 1);
  fila(1, 2);
  fila(7, 2);
  // 3. Dos zanjas seguidas
  zanja(3);
  arco(0, 3, 20);
  pasto(7);
  fila(2, 3);
  zanja(3);
  arco(0, 3, 20);
  // 4. Cajón alto antes del descanso
  pasto(6);
  caja(3, 1, 2);
  fila(0, 2);
  puesto(1);
  // 5. Zanja ancha con un tablón de apoyo
  zanja(5);
  tablon(1, 3, 2);
  semillas.push({ x: (c0 + 2) * T + T / 2, y: SUELO_Y - 2 * T - 8 });
  pasto(6);
  fila(1, 3);
  // 6. Escalera de cajas
  pasto(9);
  caja(1, 2, 1);
  caja(3, 2, 2);
  caja(5, 2, 3);
  semillas.push({ x: (c0 + 6) * T, y: SUELO_Y - 3 * T - 8 });
  // 7. Primera plataforma móvil sobre la zanja
  zanja(7);
  movil(-1, 3, 6 * T, 4.2);
  pasto(5);
  puesto(1);
  fila(2, 3);
  // 8. Zanja larga: tablones en el aire
  zanja(9);
  tablon(1, 2, 1);
  tablon(4, 2, 2);
  semillas.push({ x: (c0 + 2) * T, y: SUELO_Y - T - 8 });
  semillas.push({ x: (c0 + 5) * T, y: SUELO_Y - 2 * T - 8 });
  pasto(6);
  fila(1, 4);
  // 9. Zanjas a saltitos
  zanja(3);
  pasto(3);
  zanja(3);
  pasto(3);
  zanja(3);
  arco(0, 3, 20);
  pasto(7);
  caja(4, 1, 1);
  fila(1, 2);
  // 10. El muro: se sube por los tablones
  pasto(13);
  puesto(1);
  tablon(1, 3, 2);
  tablon(5, 3, 4);
  caja(9, 2, 5);
  semillas.push({ x: (c0 + 2) * T + T / 2, y: SUELO_Y - 2 * T - 8 });
  semillas.push({ x: (c0 + 6) * T + T / 2, y: SUELO_Y - 4 * T - 8 });
  semillas.push({ x: (c0 + 9.5) * T, y: SUELO_Y - 5 * T - 8 });
  // 11. Segunda plataforma móvil, más larga
  zanja(8);
  movil(-1, 3, 7 * T, 3.6, 0.5);
  pasto(5);
  puesto(1);
  fila(1, 3);
  // 12. Zanja con tablón bajo y cajita
  zanja(5);
  tablon(1, 2, 1);
  pasto(8);
  caja(5, 1, 1);
  zanja(3);
  arco(0, 3, 22);
  // 13. El granero: fardos de heno y saltos largos
  pasto(8);
  puesto(1);
  caja(3, 3, 1);
  fila(0, 2);
  zanja(4);
  arco(0, 4, 26);
  pasto(5);
  caja(2, 1, 2);
  zanja(4);
  tablon(1, 2, 1);
  pasto(4);
  fila(1, 2);
  // 14. Recta final: mamá gallina
  pasto(22);
  fila(1, 3);
  fila(6, 5, 12);
  const gallina = (c0 + 18) * T;

  return { largo: c * T, suelo, cajas, tablones, moviles, semillas, puestos, gallina };
}

/** Posición de una plataforma móvil en el tiempo t (segundos de partida). */
export function posMovil(m: Movil, t: number): { x: number; y: number } {
  const s = (1 - Math.cos(2 * Math.PI * (t / m.periodo + m.fase))) / 2;
  return { x: m.x + m.dx * s, y: m.y + m.dy * s };
}

const acercar = (v: number, objetivo: number, paso: number) => (v < objetivo ? Math.min(objetivo, v + paso) : Math.max(objetivo, v - paso));
const cruzaX = (p: Pollo, r: Rect) => p.x + MITAD > r.x + 0.001 && p.x - MITAD < r.x + r.w - 0.001;

/** Un paso de simulación: mueve al polluelo `dt` segundos desde el instante `t`. */
export function paso(p: Pollo, e: Entrada, n: Nivel, t: number, dt: number, par: Parametros): Evento[] {
  const eventos: Evento[] = [];
  const antes = n.moviles.map((m) => posMovil(m, t));
  const ahora = n.moviles.map((m) => posMovil(m, t + dt));

  // Lo lleva la plataforma móvil.
  if (p.sobre >= 0) {
    p.x += ahora[p.sobre].x - antes[p.sobre].x;
    p.y = ahora[p.sobre].y;
  }

  // Horizontal
  const dir = (e.der ? 1 : 0) - (e.izq ? 1 : 0);
  if (dir) p.dir = dir as 1 | -1;
  if (dir === 0) p.vx = acercar(p.vx, 0, (p.suelo ? FRENO_SUELO : FRENO_AIRE) * dt);
  else p.vx = acercar(p.vx, dir * VEL, (p.suelo ? ACEL_SUELO : ACEL_AIRE) * dt);

  // Salto: con "coyote" (un instante de gracia tras dejar el borde) y "buffer" (saltar un poco antes de pisar).
  p.buffer = e.saltoNuevo ? BUFFER : Math.max(0, p.buffer - dt);
  p.coyote = p.suelo ? par.coyote : Math.max(0, p.coyote - dt);
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -SALTO;
    // Si salta desde una carreta, se lleva su impulso (como en la vida real).
    if (p.sobre >= 0) {
      const vp = (ahora[p.sobre].x - antes[p.sobre].x) / dt;
      p.vx = Math.max(-VEL * 1.4, Math.min(VEL * 1.4, p.vx + vp));
    }
    p.suelo = false;
    p.sobre = -1;
    p.coyote = 0;
    p.buffer = 0;
    eventos.push('salto');
  }

  // Gravedad: sube rápido si sigues apretando, corta el salto si sueltas, cae con un poco de peso.
  let g = GRAV;
  if (p.vy < 0 && !e.salto) g *= 2.6;
  else if (p.vy > 0) g *= 1.25;
  p.vy = Math.min(CAIDA_MAX, p.vy + g * dt);

  // Mover en x y chocar con lo sólido
  const solidos = [...n.suelo, ...n.cajas];
  const antesX = p.x;
  p.x += p.vx * dt;
  const cuerpo = (): Rect => ({ x: p.x - MITAD, y: p.y - ALTO, w: MITAD * 2, h: ALTO });
  for (const r of solidos) {
    const b = cuerpo();
    if (b.x < r.x + r.w - 0.001 && b.x + b.w > r.x + 0.001 && b.y < r.y + r.h - 0.001 && b.y + b.h > r.y + 0.001) {
      if (p.x >= antesX) p.x = r.x - MITAD;
      else p.x = r.x + r.w + MITAD;
      p.vx = 0;
    }
  }
  if (p.x < MITAD) {
    p.x = MITAD;
    p.vx = Math.max(0, p.vx);
  }

  // Mover en y
  const yAntes = p.y;
  const eraSuelo = p.suelo;
  const vyAntes = p.vy;
  p.y += p.vy * dt;
  p.suelo = false;
  p.sobre = -1;
  if (p.vy >= 0) {
    let mejor = Infinity;
    let sobre = -1;
    for (const r of solidos) if (cruzaX(p, r) && yAntes <= r.y + 0.01 && p.y >= r.y && r.y < mejor) mejor = r.y;
    for (const r of n.tablones) if (cruzaX(p, r) && yAntes <= r.y + 0.01 && p.y >= r.y && r.y < mejor) mejor = r.y;
    n.moviles.forEach((m, i) => {
      const a = ahora[i];
      const r = { x: a.x, y: a.y, w: m.w, h: 4 };
      if (cruzaX(p, r) && yAntes <= r.y + 1.6 && p.y >= r.y && r.y < mejor) {
        mejor = r.y;
        sobre = i;
      }
    });
    if (mejor !== Infinity) {
      p.y = mejor;
      p.vy = 0;
      p.suelo = true;
      p.sobre = sobre;
      if (!eraSuelo && vyAntes > 50) eventos.push('aterriza');
    }
  } else {
    for (const r of solidos) {
      if (cruzaX(p, r) && p.y - ALTO < r.y + r.h && yAntes - ALTO >= r.y + r.h - 0.01) {
        p.y = r.y + r.h + ALTO;
        p.vy = 0;
      }
    }
  }
  if (p.y > MUERTE_Y) eventos.push('cae');
  return eventos;
}

/** Último puesto que ya pasó el polluelo (a donde vuelve si se cae). */
export function puestoActual(n: Nivel, x: number, ultimo: number): number {
  let u = ultimo;
  for (let i = u + 1; i < n.puestos.length; i++) if (x >= n.puestos[i]) u = i;
  return u;
}

export const llegoAMama = (p: Pollo, n: Nivel) => p.suelo && p.x >= n.gallina - 18;
