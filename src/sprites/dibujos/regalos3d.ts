/*
 * Regalos en 3D (proyección isométrica 2:1, dibujada píxel a píxel).
 *
 * Cada regalo se arma con cajas (u, v, z) y cilindros. Cada cara lleva su tono:
 *   T = tapa (la más clara)   F = frente izquierdo   S = costado derecho (sombra)
 *   t, f, s = cinta sobre cada una de esas caras      D, d = adorno del papel (frente / costado)
 * `colorear` convierte esas letras a la paleta de 12 colores; un tono de dos letras ('RN')
 * se tramea como tablero para sacar un tercer tono sin salirse de la paleta.
 *
 * Este archivo no importa nada a propósito: se puede probar suelto.
 */

export type Cinta = 'cruz' | 'u' | 'v';
export type Patron = 'liso' | 'lunares' | 'rayas' | 'cuadros' | 'franja';
export type Estilo = { esquema: number; patron: Patron; cinta: Cinta };

export type Esquema = { T: string; F: string; S: string; t: string; f: string; s: string; D: string; d: string };

export const ESQUEMAS: Esquema[] = [
  // fresa con cinta de girasol
  { T: 'RRRW', F: 'R', S: 'M', t: 'Y', f: 'Y', s: 'O', D: 'W', d: 'E' },
  // azul con cinta de girasol
  { T: 'C', F: 'B', S: 'A', t: 'Y', f: 'Y', s: 'O', D: 'C', d: 'B' },
  // hoja con cinta crema
  { T: 'HHHE', F: 'H', S: 'HN', t: 'W', f: 'E', s: 'K', D: 'Y', d: 'O' },
  // caramelo (kraft) con cinta fresa
  { T: 'KKKE', F: 'K', S: 'M', t: 'R', f: 'R', s: 'RN', D: 'E', d: 'E' },
  // crema con cinta azul
  { T: 'W', F: 'E', S: 'K', t: 'C', f: 'B', s: 'A', D: 'R', d: 'R' },
  // girasol con cinta azul
  { T: 'YYYW', F: 'Y', S: 'O', t: 'C', f: 'B', s: 'A', D: 'R', d: 'R' },
  // azul claro con cinta fresa
  { T: 'W', F: 'C', S: 'B', t: 'R', f: 'R', s: 'RN', D: 'W', d: 'C' },
  // azul noche con cinta de girasol
  { T: 'B', F: 'A', S: 'AN', t: 'Y', f: 'Y', s: 'O', D: 'C', d: 'B' },
  // rosado (fresa y hueso) con cinta hoja
  { T: 'W', F: 'RW', S: 'R', t: 'H', f: 'H', s: 'HN', D: 'R', d: 'M' },
];

/** Caja aún dormida: tonos de noche. */
export const ESQUEMA_BLOQUEADO: Esquema = { T: 'C', F: 'B', S: 'A', t: 'E', f: 'C', s: 'B', D: 'C', d: 'B' };

export const PATRONES: Patron[] = ['liso', 'lunares', 'rayas', 'cuadros', 'franja'];
export const CINTAS: Cinta[] = ['cruz', 'u', 'v'];

/** Cada día tiene su propio papel, adorno y cinta: ningún par de días repite la combinación. */
export function estiloDelDia(n: number): Estilo {
  const i = n - 1;
  return {
    esquema: (i * 4) % ESQUEMAS.length,
    patron: PATRONES[(i * 3 + Math.floor(i / 9)) % PATRONES.length],
    cinta: CINTAS[(i * 2 + Math.floor(i / 5)) % CINTAS.length],
  };
}

/* ------------------------------------------------------------------ rejilla */

const G = 48; // rejilla grande de trabajo; al final se recorta a 16x16
const X0 = 24;
const Y0 = 24;
type Rejilla = string[][];
const vacia = (): Rejilla => Array.from({ length: G }, () => Array<string>(G).fill('.'));

type Rol = 'base' | 'tapa';
type Caja = {
  k: 'caja';
  rol: Rol;
  u0: number;
  v0: number;
  a: number;
  b: number;
  z0: number;
  h: number;
  /** Intercambia papel y cinta (para la caja de arriba de una pila). */
  invertir?: boolean;
  /** Es la caja cuya boca se ve al abrir. */
  boca?: boolean;
  /** Sin cinta propia ni adorno. */
  liso?: boolean;
};
type Cilindro = { k: 'cil'; rol: Rol; cx: number; cy: number; rx: number; ry: number; h: number; boca?: boolean; liso?: boolean };
type Dibujito = { k: 'dib'; rol: Rol; x: number; y: number; filas: string[]; solo?: 'cerrada' };
type Parte = Caja | Cilindro | Dibujito;

const inv: Record<string, string> = { T: 't', F: 'f', S: 's', t: 'T', f: 'F', s: 'S', D: 'D', d: 'd', L: 'L' };

function adorno(patron: Patron, px: number, py: number, p: number, q: number, lado: 'u' | 'v' | 'top', alto?: number): boolean {
  switch (patron) {
    case 'lunares':
      return px % 4 === 1 && (py + (Math.floor(px / 4) % 2) * 2) % 4 === 1;
    case 'rayas':
      return lado === 'top' ? Math.floor(q * 1) % 2 === 0 && q % 1 < 0.99 && Math.floor(p) % 2 === 1 : Math.floor(q) % 3 === 1;
    case 'cuadros':
      return lado === 'top' ? (Math.floor(p) + Math.floor(q)) % 2 === 0 : (Math.floor(p) + Math.floor(q / 2)) % 2 === 0;
    case 'franja': {
      if (lado === 'top') return false;
      const m = (alto ?? 4) / 2;
      return q >= m - 1 && q < m + 0.5;
    }
    default:
      return false;
  }
}

function pintarCaja(g: Rejilla, c: Caja, estilo: Estilo, abierta: boolean) {
  const u1 = c.u0 + c.a;
  const v1 = c.v0 + c.b;
  const z1 = c.z0 + c.h;
  const uc = c.u0 + c.a / 2;
  const vc = c.v0 + c.b / 2;
  const cinta = estilo.cinta;
  const conU = !c.liso && (cinta === 'cruz' || cinta === 'u');
  const conV = !c.liso && (cinta === 'cruz' || cinta === 'v');
  const ancho = 0.6;
  const poner = (letra: string) => (c.invertir ? (inv[letra] ?? letra) : letra);
  for (let py = 0; py < G; py++) {
    for (let px = 0; px < G; px++) {
      const cx = px + 0.5 - X0;
      const cy = py + 0.5 - Y0;
      // tapa
      const s = cy + z1;
      const d = cx / 2;
      const uT = (s + d) / 2;
      const vT = (s - d) / 2;
      if (uT >= c.u0 && uT < u1 && vT >= c.v0 && vT < v1) {
        let l = 'T';
        if (abierta && c.boca) {
          const dentro = uT >= c.u0 + 0.5 && uT < u1 - 0.5 && vT >= c.v0 + 0.5 && vT < v1 - 0.5;
          l = dentro ? 'A' : 'T';
        } else if ((conU && Math.abs(uT - uc) < ancho) || (conV && Math.abs(vT - vc) < ancho)) l = 't';
        else if (!c.liso && adorno(estilo.patron, px, py, uT, vT, 'top')) l = 'D';
        g[py][px] = poner(l);
        continue;
      }
      // frente izquierdo (v = v1)
      const uL = cx / 2 + v1;
      const zL = uL + v1 - cy;
      if (uL >= c.u0 && uL < u1 && zL >= c.z0 && zL < z1) {
        let l = 'F';
        if (zL >= z1 - 1) l = 'L'; // bisel claro en el borde de la tapa
        if (conU && Math.abs(uL - uc) < ancho) l = 'f';
        else if (!c.liso && adorno(estilo.patron, px, py, uL, zL - c.z0, 'u', c.h)) l = 'D';
        g[py][px] = poner(l);
        continue;
      }
      // costado derecho (u = u1)
      const vR = u1 - cx / 2;
      const zR = u1 + vR - cy;
      if (vR >= c.v0 && vR < v1 && zR >= c.z0 && zR < z1) {
        let l = 'S';
        if (conV && Math.abs(vR - vc) < ancho) l = 's';
        else if (!c.liso && adorno(estilo.patron, px, py, vR, zR - c.z0, 'v', c.h)) l = 'd';
        g[py][px] = poner(l);
      }
    }
  }
}

function dentroElipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number): boolean {
  const a = (x - cx) / rx;
  const b = (y - cy) / ry;
  return a * a + b * b <= 1;
}

function pintarCil(g: Rejilla, c: Cilindro, estilo: Estilo, abierta: boolean) {
  const cyTop = c.cy - c.h;
  const conCinta = !c.liso;
  for (let py = 0; py < G; py++) {
    for (let px = 0; px < G; px++) {
      const x = px + 0.5;
      const y = py + 0.5;
      const r = (x - c.cx) / c.rx;
      if (dentroElipse(x, y, c.cx, cyTop, c.rx, c.ry)) {
        let l = 'T';
        if (abierta && c.boca) l = dentroElipse(x, y, c.cx, cyTop, c.rx - 1, c.ry - 1) ? 'A' : 'T';
        else if (conCinta && Math.abs(x - c.cx) < 1.1) l = 't';
        g[py][px] = l;
        continue;
      }
      const yy = Math.min(Math.max(y, cyTop), c.cy);
      if (y >= cyTop && dentroElipse(x, y, c.cx, yy, c.rx, c.ry)) {
        let l = r < 0.15 ? 'F' : 'S';
        if (conCinta && Math.abs(x - c.cx) < 1.1) l = r < 0.15 ? 'f' : 's';
        else if (!c.liso && estilo.patron !== 'liso') {
          const dd = r < 0.15 ? 'D' : 'd';
          const rel = y - cyTop;
          if (estilo.patron === 'lunares' && px % 4 === 1 && (py + (Math.floor(px / 4) % 2) * 2) % 4 === 1) l = dd;
          if (estilo.patron === 'rayas' && Math.floor(rel) % 3 === 1) l = dd;
          if (estilo.patron === 'cuadros' && ((px >> 1) + (py >> 1)) % 2 === 0) l = dd;
          if (estilo.patron === 'franja' && rel >= c.h / 2 - 0.5 && rel < c.h / 2 + 1.5) l = dd;
        }
        if (r > -0.72 && r < -0.52 && l === 'F') l = 'T';
        g[py][px] = l;
      }
    }
  }
}

function pintarDibujito(g: Rejilla, d: Dibujito) {
  const x0 = Math.round(d.x - d.filas[0].length / 2);
  const puestos = new Set<string>();
  d.filas.forEach((fila, j) =>
    [...fila].forEach((ch, i) => {
      if (ch === '.') return;
      const yy = Math.round(d.y) - d.filas.length + 1 + j;
      const xx = x0 + i;
      if (xx >= 0 && xx < G && yy >= 0 && yy < G) {
        g[yy][xx] = ch;
        puestos.add(`${xx},${yy}`);
      }
    }),
  );
  // borde oscuro alrededor, también sobre las caras
  for (const k of [...puestos]) {
    const [x, y] = k.split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!puestos.has(`${x + dx},${y + dy}`) && g[y + dy]?.[x + dx] !== undefined) g[y + dy][x + dx] = 'N';
    }
  }
}

/** Centro de la tapa de una caja en la rejilla de trabajo. */
function centroTapa(c: Caja): [number, number] {
  const u = c.u0 + c.a / 2;
  const v = c.v0 + c.b / 2;
  return [X0 + 2 * (u - v), Y0 + u + v - (c.z0 + c.h)];
}

/** Vértices de la boca: [izquierdo, frente, derecho] en la rejilla de trabajo. */
function bocaCaja(c: Caja): [number, number][] {
  const u0 = c.u0 + 0.5;
  const u1 = c.u0 + c.a - 0.5;
  const v0 = c.v0 + 0.5;
  const v1 = c.v0 + c.b - 0.5;
  const z = c.z0 + c.h;
  const pt = (u: number, v: number): [number, number] => [X0 + 2 * (u - v), Y0 + u + v - z];
  return [pt(u0, v1), pt(u1, v1), pt(u1, v0)];
}

function bocaCil(c: Cilindro): [number, number][] {
  const cyTop = c.cy - c.h;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 6; i++) {
    const ang = Math.PI * (i / 6);
    pts.push([c.cx - (c.rx - 1) * Math.cos(ang), cyTop + (c.ry - 1) * Math.sin(ang)]);
  }
  return pts;
}

const LAZO = ['.tt.tt.', 'tttfttt', '..fff..'];

/* ------------------------------------------------------------- los diseños */

export type DisenoRegalo = { partes: () => Parte[] };

function caja(rol: Rol, u0: number, v0: number, a: number, b: number, z0: number, h: number, extra: Partial<Caja> = {}): Caja {
  return { k: 'caja', rol, u0, v0, a, b, z0, h, ...extra };
}

function lazoDe(c: Caja, rol: Rol = 'tapa'): Dibujito {
  const [x, y] = centroTapa(c);
  return { k: 'dib', rol, x: x + 0.5, y: y + 1, filas: LAZO };
}

export const DISENOS_REGALO: Record<string, DisenoRegalo> = {
  // cubo con tapa que sobresale
  clasica: {
    partes: () => {
      const base = caja('base', 0, 0, 3, 3, 0, 5, { boca: true });
      const tapa = caja('tapa', -0.5, -0.5, 4, 4, 5, 2);
      return [base, tapa, lazoDe(tapa)];
    },
  },
  // torre angosta
  alta: {
    partes: () => {
      const base = caja('base', 0, 0, 2, 2, 0, 9, { boca: true });
      const tapa = caja('tapa', -0.5, -0.5, 3, 3, 9, 2);
      return [base, tapa, lazoDe(tapa)];
    },
  },
  // caja larga hacia la izquierda
  chata: {
    partes: () => {
      const base = caja('base', 0, 0, 4, 3, 0, 4, { boca: true });
      const tapa = caja('tapa', -0.25, -0.25, 4.5, 3.5, 4, 1.5);
      return [base, tapa, lazoDe(tapa)];
    },
  },
  // caja larga hacia la derecha
  larga: {
    partes: () => {
      const base = caja('base', 0, 0, 3, 4, 0, 4, { boca: true });
      const tapa = caja('tapa', -0.25, -0.25, 3.5, 4.5, 4, 1.5);
      return [base, tapa, lazoDe(tapa)];
    },
  },
  // sombrerera redonda
  sombrerera: {
    partes: () => {
      const base: Cilindro = { k: 'cil', rol: 'base', cx: X0, cy: Y0 + 4, rx: 6, ry: 3, h: 5, boca: true };
      const tapa: Cilindro = { k: 'cil', rol: 'tapa', cx: X0, cy: Y0 - 1, rx: 7, ry: 3.5, h: 2 };
      return [base, tapa, { k: 'dib', rol: 'tapa', x: X0 + 0.5, y: Y0 - 3 - 2 + 3, filas: LAZO }];
    },
  },
  // dos cajas apiladas
  pila: {
    partes: () => {
      const base = caja('base', 0, 0, 3, 3, 0, 4, { boca: true });
      const arriba = caja('tapa', 0.5, 0.5, 2, 2, 4, 3, { invertir: true });
      const tapa = caja('tapa', 0.25, 0.25, 2.5, 2.5, 7, 1.5, { invertir: true });
      return [base, arriba, tapa, lazoDe(tapa)];
    },
  },
  // bolsa de regalo con papel de seda y asas
  bolsa: {
    partes: () => {
      const base = caja('base', 0, 0, 3, 2, 0, 7, { boca: true });
      const [x, y] = centroTapa(base);
      const seda: Dibujito = {
        k: 'dib',
        rol: 'tapa',
        x: x + 0.5,
        y: y + 1,
        filas: ['..W.W..', '.WEWEW.', 'WEEWEEW', '.EEEEE.'],
      };
      const asas: Dibujito = {
        k: 'dib',
        rol: 'tapa',
        x: x + 0.5,
        y: y - 3,
        filas: ['.fffff.', 'f.....f', 'f.....f'],
      };
      return [base, seda, asas];
    },
  },
};

/* ------------------------------------------------------------- generación */

export type Regalo = {
  cerrada: string[];
  tapa: string[];
  abierta: string[];
  /** Línea del borde delantero de la boca, en coordenadas de la caja (16x16). */
  boca: [number, number][];
  /** Fila donde empieza la boca (para colocar el premio detrás). */
  corte: number;
};

const memoria = new Map<string, Regalo>();

function contorno(g: Rejilla) {
  const copia = g.map((f) => [...f]);
  for (let y = 0; y < G; y++)
    for (let x = 0; x < G; x++) {
      if (copia[y][x] !== '.') continue;
      const vecino = (dx: number, dy: number) => copia[y + dy]?.[x + dx] !== undefined && copia[y + dy][x + dx] !== '.' && copia[y + dy][x + dx] !== 'N';
      if (vecino(1, 0) || vecino(-1, 0) || vecino(0, 1) || vecino(0, -1)) g[y][x] = 'N';
    }
}

function dibujar(partes: Parte[], estilo: Estilo, cual: 'cerrada' | 'tapa' | 'abierta'): Rejilla {
  const g = vacia();
  for (const p of partes) {
    if (cual === 'tapa' && p.rol !== 'tapa') continue;
    if (cual === 'abierta' && p.rol !== 'base') continue;
    if (p.k === 'caja') pintarCaja(g, p, estilo, cual === 'abierta');
    else if (p.k === 'cil') pintarCil(g, p, estilo, cual === 'abierta');
    else pintarDibujito(g, p);
  }
  contorno(g);
  return g;
}

export function generarRegalo(nombre: string, estilo: Estilo): Regalo {
  const clave = `${nombre}|${estilo.esquema}|${estilo.patron}|${estilo.cinta}`;
  const hecho = memoria.get(clave);
  if (hecho) return hecho;
  const diseno = DISENOS_REGALO[nombre] ?? DISENOS_REGALO.clasica;
  const partes = diseno.partes();
  const cerrada = dibujar(partes, estilo, 'cerrada');
  let minX = G, maxX = 0, maxY = 0;
  cerrada.forEach((fila, y) =>
    fila.forEach((c, x) => {
      if (c === '.') return;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }),
  );
  const dx = Math.round(8 - (minX + maxX + 1) / 2);
  const dy = 15 - maxY;
  const recorte = (g: Rejilla): string[] =>
    Array.from({ length: 16 }, (_, y) => Array.from({ length: 16 }, (_, x) => g[y - dy]?.[x - dx] ?? '.').join(''));
  const baseBoca = partes.find((p) => (p.k === 'caja' || p.k === 'cil') && p.boca) as Caja | Cilindro;
  const boca = (baseBoca.k === 'caja' ? bocaCaja(baseBoca) : bocaCil(baseBoca)).map(([x, y]): [number, number] => [x + dx, y + dy]);
  const regalo: Regalo = {
    cerrada: recorte(cerrada),
    tapa: recorte(dibujar(partes, estilo, 'tapa')),
    abierta: recorte(dibujar(partes, estilo, 'abierta')),
    boca,
    corte: Math.round(boca[0][1]),
  };
  memoria.set(clave, regalo);
  return regalo;
}

/** Convierte letras de cara en letras de paleta. */
export function colorear(matriz: readonly string[], e: Esquema): string[] {
  return matriz.map((fila, y) =>
    [...fila]
      .map((c, x) => {
        const tono = (e as Record<string, string>)[c];
        if (c === 'L') return 'W';
        if (!tono) return c;
        // 2 letras = tablero 50 %; 4 letras = trama 2x2 (p. ej. 'RRRW' = 25 % claro)
        if (tono.length === 4) return tono[(x & 1) | ((y & 1) << 1)];
        return tono.length === 2 ? tono[(x + y) % 2] : tono;
      })
      .join(''),
  );
}
