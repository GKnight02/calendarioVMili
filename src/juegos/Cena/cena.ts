/**
 * La cena de cinco tiempos (día 24): la lógica pura de cada tiempo, sin React, para poder probarla.
 * Los tiempos: el pan (cortarlo en mitades iguales), la bandeja (equilibrarla), el candelabro (encender
 * todas las velas), la salsa (decorar el plato de un solo trazo) y la servilleta (adivinar cómo queda).
 */
import { por, type Dificultad } from '../ambientes';

export const TIEMPOS = 5;
export const NOMBRES_TIEMPO = ['El pan', 'La bandeja', 'El candelabro', 'La salsa', 'La servilleta'];
export const ORDINALES = ['Primer tiempo', 'Segundo tiempo', 'Tercer tiempo', 'Cuarto tiempo', 'Quinto tiempo'];
/** Lo que queda servido en la mesa al ganar cada tiempo. */
export const SERVIDO = ['pan', 'copa', 'vela', 'cena', 'servilleta'];

export type Azar = () => number;
export type Punto = { x: number; y: number };

export type Reglas = {
  /** Pan: cuántos panes hay que cortar y cuánto se perdona (0.04 = entre 46% y 54%). */
  panes: number;
  tolerancia: number;
  /** Bandeja: cuántas cosas se sirven y cuánto peso aguanta torcida antes de que se caiga todo. */
  objetos: number;
  limite: number;
  /** Candelabro: cuántas velas, cuántos toques necesita como mínimo y cada cuánto (ms) sopla la brisa (0: nunca). */
  velas: number;
  minimo: number;
  brisa: number;
  /** Salsa: los dibujos que hay que hacer, en orden (nombres de FIGURAS). */
  figuras: string[];
  /** Servilleta: cuántas hay que adivinar y cuántos agujeros lleva cada una. */
  agujeros: number[];
};

/** Las reglas salen de la dificultad (el día 24 es difícil). */
export function reglas(nivel: Dificultad): Reglas {
  return {
    panes: por(nivel, [1, 2, 2]),
    tolerancia: por(nivel, [0.08, 0.06, 0.04]),
    objetos: por(nivel, [3, 4, 4]),
    limite: por(nivel, [9, 8, 7]),
    velas: por(nivel, [5, 7, 8]),
    minimo: por(nivel, [2, 3, 4]),
    brisa: por(nivel, [0, 16000, 12000]),
    figuras: por(nivel, [['corazon'], ['corazon', 'sobre'], ['sobre', 'casitas']]),
    agujeros: por(nivel, [[1], [1, 1], [1, 2]]),
  };
}

function barajar<T>(lista: T[], azar: Azar): T[] {
  const l = [...lista];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/* ───────────────────────── 1 · El pan ───────────────────────── */

export const PAN_ANCHO = 44;
export const PAN_ALTO = 18;

/** Un pan es una máscara de celdas [fila][columna]: más gordo de un lado, para que la mitad no sea el centro. */
export type Pan = boolean[][];

export function hornearPan(azar: Azar): Pan {
  for (let intento = 0; intento < 50; intento++) {
    const pan = formarPan(azar);
    if (Math.abs(columnaMitad(pan) - PAN_ANCHO / 2) >= 2) return pan;
  }
  return formarPan(azar);
}

function formarPan(azar: Azar): Pan {
  const pico = azar() < 0.5 ? 0.3 + azar() * 0.1 : 0.6 + azar() * 0.1;
  const sesgo = (pico < 0.5 ? -1 : 1) * (0.4 + azar() * 0.4);
  const alturas = Array.from({ length: PAN_ANCHO }, (_, x) => {
    const t = (x + 0.5) / PAN_ANCHO;
    const u = t < pico ? (t - pico) / pico : (t - pico) / (1 - pico);
    const base = Math.sqrt(Math.max(0, 1 - u * u)) ** 0.6;
    return Math.min(PAN_ALTO, Math.round(PAN_ALTO * 0.9 * base * (1 + sesgo * (t - pico))));
  });
  // Sin columnas sueltas que sobresalgan: la corteza sube y baja de a poco.
  alturas.forEach((h, x) => {
    const vecina = Math.max(alturas[x - 1] ?? 0, alturas[x + 1] ?? 0);
    if (h > vecina) alturas[x] = vecina;
  });
  return Array.from({ length: PAN_ALTO }, (_, y) => alturas.map((h) => h > 1 && y >= PAN_ALTO - h));
}

/** Lado de la recta a→b en que cae el centro de la celda: 1, -1 o 0 (justo encima). */
function lado(a: Punto, b: Punto, x: number, y: number): number {
  const c = (b.x - a.x) * (y + 0.5 - a.y) - (b.y - a.y) * (x + 0.5 - a.x);
  return Math.abs(c) < 1e-9 ? 0 : Math.sign(c);
}

/** Qué parte del pan (de 0 a 1) queda del lado "positivo" del corte a→b (en celdas). */
export function fraccionCorte(pan: Pan, a: Punto, b: Punto): number {
  let total = 0;
  let uno = 0;
  pan.forEach((fila, y) =>
    fila.forEach((lleno, x) => {
      if (!lleno) return;
      total++;
      const l = lado(a, b, x, y);
      uno += l > 0 ? 1 : l === 0 ? 0.5 : 0;
    }),
  );
  return total ? uno / total : 0;
}

/** Las dos mitades en porcentaje, de izquierda a derecha según la pantalla. */
export function mitades(pan: Pan, a: Punto, b: Punto): [number, number] {
  const f = fraccionCorte(pan, a, b);
  // El lado positivo es el de la izquierda si el corte va de arriba abajo.
  const izquierda = b.y >= a.y ? f : 1 - f;
  const i = Math.round(izquierda * 100);
  return [i, 100 - i];
}

export function corteJusto(pan: Pan, a: Punto, b: Punto, tolerancia: number): boolean {
  const f = fraccionCorte(pan, a, b);
  return f > 0 && f < 1 && Math.abs(f - 0.5) <= tolerancia + 1e-9;
}

/** La columna (en celdas) donde un corte vertical deja dos mitades iguales. */
export function columnaMitad(pan: Pan): number {
  const porColumna = Array.from({ length: PAN_ANCHO }, (_, x) => pan.reduce((s, f) => s + (f[x] ? 1 : 0), 0));
  const total = porColumna.reduce((s, n) => s + n, 0);
  let suma = 0;
  for (let x = 0; x < PAN_ANCHO; x++) {
    if (suma + porColumna[x] >= total / 2) return x + (total / 2 - suma) / porColumna[x];
    suma += porColumna[x];
  }
  return PAN_ANCHO / 2;
}

/**
 * Pinta el pan con letras de la paleta: corteza dorada arriba, cortes del panadero, base tostada y contorno.
 * `incluir` elige qué celdas se pintan (una mitad); `miga` marca las celdas que muestran la miga del corte.
 */
export function pintarPan(pan: Pan, incluir: (x: number, y: number) => boolean, miga?: (x: number, y: number) => boolean): string[] {
  const dentro = (x: number, y: number) => y >= 0 && y < PAN_ALTO && x >= 0 && x < PAN_ANCHO && pan[y][x] && incluir(x, y);
  const tope = Array.from({ length: PAN_ANCHO }, (_, x) => pan.findIndex((f) => f[x]));
  return pan.map((fila, y) =>
    fila
      .map((lleno, x) => {
        if (!lleno || !incluir(x, y)) return '.';
        const borde = !dentro(x - 1, y) || !dentro(x + 1, y) || !dentro(x, y - 1) || !dentro(x, y + 1);
        if (borde) return 'N';
        if (miga?.(x, y)) return (x * 7 + y * 3) % 5 === 0 ? 'K' : (x + y) % 3 === 0 ? 'W' : 'E';
        const d = y - tope[x];
        if (y === PAN_ALTO - 2) return 'M';
        // Cortes del panadero: rayas en diagonal sobre la corteza, que dejan ver un poco de miga.
        if (d >= 1 && d <= 3 && (x - d) % 9 === 0) return 'E';
        if (d === 1) return x < PAN_ANCHO * 0.6 ? 'Y' : 'O';
        if (d === 2) return 'O';
        return (x * 5 + y * 11) % 13 === 0 ? 'O' : 'K';
      })
      .join(''),
  );
}

/* ───────────────────────── 2 · La bandeja ───────────────────────── */

/** Ranuras de la bandeja: distancia al centro (el puño del mozo está en el 0). */
export const RANURAS = [-4, -3, -2, -1, 1, 2, 3, 4];

export type Pieza = { sprite: string; peso: number };
export const VAJILLA: Pieza[] = [
  { sprite: 'copa', peso: 1 },
  { sprite: 'vela', peso: 1 },
  { sprite: 'taza', peso: 1 },
  { sprite: 'pan', peso: 2 },
  { sprite: 'postre', peso: 2 },
  { sprite: 'jarra', peso: 3 },
  { sprite: 'cena', peso: 3 },
];

export type Puesta = { ranura: number; peso: number };

/** Cuánto se tuerce: negativo a la izquierda, positivo a la derecha. */
export function torque(puestas: Puesta[]): number {
  return puestas.reduce((s, p) => s + p.ranura * p.peso, 0);
}

/** Se cae si pasa del límite. */
export function seCae(puestas: Puesta[], limite: number): boolean {
  return Math.abs(torque(puestas)) > limite;
}

/**
 * Busca dónde poner cada peso (en ese orden, una cosa por ranura) sin pasarse nunca del límite
 * y terminando derechita. Devuelve las ranuras, o null si no hay forma. `ya` son las ranuras ya usadas.
 */
export function resolverBandeja(pesos: number[], limite: number, ya: Puesta[] = []): number[] | null {
  const i = ya.length;
  if (i === pesos.length) return torque(ya) === 0 ? [] : null;
  for (const ranura of RANURAS) {
    if (ya.some((p) => p.ranura === ranura)) continue;
    const sig = [...ya, { ranura, peso: pesos[i] }];
    if (seCae(sig, limite)) continue;
    const resto = resolverBandeja(pesos, limite, sig);
    if (resto) return [ranura, ...resto];
  }
  return null;
}

/** Elige `n` cosas de la vajilla en un orden que tenga solución y que no se resuelva al tanteo. */
export function servirBandeja(n: number, limite: number, azar: Azar): Pieza[] {
  for (let intento = 0; intento < 400; intento++) {
    const piezas = barajar(VAJILLA, azar).slice(0, n);
    const pesos = piezas.map((p) => p.peso);
    // Con la primera cosa en el borde ya tiene que sentirse el peso.
    if (pesos.reduce((s, p) => s + p, 0) < n + 2) continue;
    if (resolverBandeja(pesos, limite)) return piezas;
  }
  return VAJILLA.slice(0, n);
}

/* ───────────────────────── 3 · El candelabro ───────────────────────── */

/** Tocar una vela cambia esa y sus dos vecinas del anillo (prendida ↔ apagada). */
export function tocarVela(estado: boolean[], i: number): boolean[] {
  const n = estado.length;
  return estado.map((v, k) => (k === i || k === (i + 1) % n || k === (i + n - 1) % n ? !v : v));
}

/** Los toques que prenden todas (el menor número posible), o null si no se puede. */
export function solucionVelas(estado: boolean[]): number[] | null {
  const n = estado.length;
  let mejor: number[] | null = null;
  for (let m = 0; m < 1 << n; m++) {
    const toques = Array.from({ length: n }, (_, i) => i).filter((i) => m & (1 << i));
    if (mejor && toques.length >= mejor.length) continue;
    const fin = toques.reduce(tocarVela, estado);
    if (fin.every(Boolean)) mejor = toques;
  }
  return mejor;
}

/** Un candelabro medio apagado que necesita por lo menos `minimo` toques. */
export function prepararVelas(n: number, minimo: number, azar: Azar): boolean[] {
  for (let intento = 0; intento < 500; intento++) {
    const estado = Array.from({ length: n }, () => azar() < 0.5);
    const s = solucionVelas(estado);
    if (s && s.length >= minimo) return estado;
  }
  return Array.from({ length: n }, (_, i) => i % 2 === 0);
}

/* ───────────────────────── 4 · La salsa ───────────────────────── */

export type Figura = { nombre: string; nodos: Punto[]; aristas: [number, number][] };

/** Dibujos para hacer de un solo trazo, en coordenadas de 0 a 100 sobre el plato. */
export const FIGURAS: Record<string, Figura> = {
  corazon: {
    nombre: 'Un corazón',
    nodos: [
      { x: 50, y: 34 },
      { x: 31, y: 20 },
      { x: 14, y: 40 },
      { x: 50, y: 84 },
      { x: 86, y: 40 },
      { x: 69, y: 20 },
    ],
    aristas: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [0, 3]],
  },
  sobre: {
    nombre: 'Un sobre con techito',
    nodos: [
      { x: 22, y: 84 },
      { x: 78, y: 84 },
      { x: 78, y: 46 },
      { x: 22, y: 46 },
      { x: 50, y: 16 },
    ],
    aristas: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3], [3, 4], [4, 2]],
  },
  casitas: {
    nombre: 'Dos casitas',
    nodos: [
      { x: 14, y: 82 },
      { x: 50, y: 82 },
      { x: 86, y: 82 },
      { x: 14, y: 50 },
      { x: 50, y: 50 },
      { x: 86, y: 50 },
      { x: 32, y: 20 },
      { x: 68, y: 20 },
    ],
    aristas: [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [3, 4], [4, 5], [3, 6], [6, 4], [4, 7], [7, 5], [0, 4], [1, 3]],
  },
};

export const claveArista = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

/** Los nodos de grado impar: si hay dos, el trazo tiene que empezar en uno y acabar en el otro. */
export function extremos(f: Figura): number[] {
  const grado = f.nodos.map(() => 0);
  f.aristas.forEach(([a, b]) => {
    grado[a]++;
    grado[b]++;
  });
  return grado.flatMap((g, i) => (g % 2 ? [i] : []));
}

/** Un trazo que pasa una sola vez por cada línea (Hierholzer), o null si no existe. */
export function caminoSalsa(f: Figura): number[] | null {
  const impares = extremos(f);
  if (impares.length !== 0 && impares.length !== 2) return null;
  const libres = new Map<number, number[]>();
  f.aristas.forEach(([a, b], i) => {
    libres.set(a, [...(libres.get(a) ?? []), i]);
    libres.set(b, [...(libres.get(b) ?? []), i]);
  });
  const usada = f.aristas.map(() => false);
  const pila = [impares[0] ?? 0];
  const camino: number[] = [];
  while (pila.length) {
    const v = pila[pila.length - 1];
    const lista = libres.get(v) ?? [];
    while (lista.length && usada[lista[lista.length - 1]]) lista.pop();
    if (!lista.length) {
      camino.push(pila.pop()!);
      continue;
    }
    const i = lista.pop()!;
    usada[i] = true;
    const [a, b] = f.aristas[i];
    pila.push(a === v ? b : a);
  }
  return camino.length === f.aristas.length + 1 ? camino.reverse() : null;
}

/** ¿Hay línea sin pintar entre a y b? */
export function puedePintar(f: Figura, pintadas: Set<string>, a: number, b: number): boolean {
  return a !== b && f.aristas.some(([x, y]) => claveArista(x, y) === claveArista(a, b)) && !pintadas.has(claveArista(a, b));
}

/* ───────────────────────── 5 · La servilleta ───────────────────────── */

/** La servilleta es de 4×4 cuadritos. */
export const LADO = 4;
/** Qué mitad se levanta y se dobla encima de la otra. */
export type Doblez = 'izq' | 'der' | 'arr' | 'aba';
export const DOBLECES: Doblez[] = ['izq', 'der', 'arr', 'aba'];
/** Lo que se ve de la servilleta: columnas [x0, x1) y filas [y0, y1). */
export type Region = { x0: number; x1: number; y0: number; y1: number };
export const ENTERA: Region = { x0: 0, x1: LADO, y0: 0, y1: LADO };

export function doblar(r: Region, d: Doblez): Region {
  const mx = (r.x0 + r.x1) / 2;
  const my = (r.y0 + r.y1) / 2;
  if (d === 'izq') return { ...r, x0: mx };
  if (d === 'der') return { ...r, x1: mx };
  if (d === 'arr') return { ...r, y0: my };
  return { ...r, y1: my };
}

/** Las regiones de cada paso: la entera, tras el primer doblez, tras el segundo... */
export function regiones(dobleces: Doblez[]): Region[] {
  return dobleces.reduce<Region[]>((rs, d) => [...rs, doblar(rs[rs.length - 1], d)], [ENTERA]);
}

/** Dónde cae un cuadrito al desdoblar `d` sobre la región `r` (la de antes de doblar). */
function espejo(r: Region, d: Doblez, p: Punto): Punto {
  return d === 'izq' || d === 'der' ? { x: r.x0 + r.x1 - 1 - p.x, y: p.y } : { x: p.x, y: r.y0 + r.y1 - 1 - p.y };
}

/** Los agujeros que quedan al abrirla: cada golpe atraviesa todas las capas. */
export function desdoblar(dobleces: Doblez[], golpes: Punto[]): Punto[] {
  const rs = regiones(dobleces);
  let agujeros = golpes;
  for (let i = dobleces.length - 1; i >= 0; i--) agujeros = [...agujeros, ...agujeros.map((p) => espejo(rs[i], dobleces[i], p))];
  return unicos(agujeros);
}

function unicos(ps: Punto[]): Punto[] {
  const vistos = new Set<string>();
  return ps.filter((p) => {
    const k = `${p.x},${p.y}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

/** Un patrón como texto ordenado ("x,y;x,y"): sirve para comparar opciones. */
export function patron(ps: Punto[]): string {
  return unicos(ps)
    .map((p) => `${p.x},${p.y}`)
    .sort()
    .join(';');
}

export function leerPatron(texto: string): Punto[] {
  return texto ? texto.split(';').map((c) => ({ x: Number(c.split(',')[0]), y: Number(c.split(',')[1]) })) : [];
}

export type Servilleta = { dobleces: Doblez[]; golpes: Punto[]; opciones: string[]; correcta: number };

/** Dos dobleces, `agujeros` golpes y cuatro servilletas abiertas para elegir (una sola es la buena). */
export function prepararServilleta(agujeros: number, azar: Azar): Servilleta {
  const dobleces: Doblez[] = [DOBLECES[Math.floor(azar() * 4)], DOBLECES[Math.floor(azar() * 4)]];
  const r = regiones(dobleces)[2];
  const celdas: Punto[] = [];
  for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) celdas.push({ x, y });
  const golpes = barajar(celdas, azar).slice(0, agujeros);
  const buena = patron(desdoblar(dobleces, golpes));

  // Las trampas: los mismos golpes con otros dobleces, o abriendo solo una vez.
  const trampas = new Set<string>();
  const rel = golpes.map((g) => ({ x: g.x - r.x0, y: g.y - r.y0 }));
  for (const d1 of DOBLECES)
    for (const d2 of DOBLECES) {
      const otra = regiones([d1, d2])[2];
      const g = rel.map((p) => ({ x: otra.x0 + p.x, y: otra.y0 + p.y }));
      if (g.every((p) => p.x < otra.x1 && p.y < otra.y1)) trampas.add(patron(desdoblar([d1, d2], g)));
    }
  trampas.add(patron(desdoblar(dobleces.slice(1), golpes)));
  trampas.add(patron(desdoblar(dobleces.slice(0, 1), golpes)));
  trampas.delete(buena);
  const opciones = barajar([...trampas], azar).slice(0, 3);
  const cuantos = leerPatron(buena).length;
  while (opciones.length < 3) {
    const todas: Punto[] = [];
    for (let i = 0; i < LADO * LADO; i++) todas.push({ x: i % LADO, y: Math.floor(i / LADO) });
    const p = patron(barajar(todas, azar).slice(0, cuantos));
    if (p !== buena && !opciones.includes(p)) opciones.push(p);
  }
  const correcta = Math.floor(azar() * 4);
  opciones.splice(correcta, 0, buena);
  return { dobleces, golpes, opciones, correcta };
}
