/**
 * Combo de cine: la lógica del tablero, sin React, para poder probarla.
 *
 * Es un "tres en raya" de la dulcería: se intercambian dos piezas vecinas y, si forman una línea de
 * 3 o más iguales, estallan y las de arriba caen. Una línea de 4 o más deja una pieza especial
 * (una "estrella") que, al estallar, limpia toda su fila y su columna.
 */
import type { Dificultad } from '../ambientes';

export const LADO = 7;

/** Las cinco piezas: nombre del sprite y nombre en plural para el pedido. */
export const PIEZAS = [
  { sprite: 'palomitas', plural: 'Palomitas' },
  { sprite: 'refresco', plural: 'Refrescos' },
  { sprite: 'boleto', plural: 'Boletos' },
  { sprite: 'gomitas', plural: 'Gomitas' },
  { sprite: 'chocolate', plural: 'Chocolates' },
  { sprite: 'claqueta', plural: 'Claquetas' },
] as const;

export type Azar = () => number;

/** `t` es la pieza, `s` si es especial y `caida` cuántas filas baja al entrar (solo para animar). */
export type Celda = { id: number; t: number; s: boolean; caida: number };
export type Celdas = Celda[];

export const fila = (i: number) => Math.floor(i / LADO);
export const columna = (i: number) => i % LADO;

/** ¿Son vecinas (arriba, abajo, izquierda o derecha)? */
export function vecinas(a: number, b: number): boolean {
  return (fila(a) === fila(b) && Math.abs(columna(a) - columna(b)) === 1) || (columna(a) === columna(b) && Math.abs(fila(a) - fila(b)) === 1);
}

type Linea = { celdas: number[] };

/** Todas las líneas de 3 o más iguales, horizontales y verticales. */
export function lineas(celdas: readonly Celda[]): Linea[] {
  const salida: Linea[] = [];
  for (const horizontal of [true, false]) {
    for (let a = 0; a < LADO; a++) {
      let inicio = 0;
      for (let b = 1; b <= LADO; b++) {
        const idx = (k: number) => (horizontal ? a * LADO + k : k * LADO + a);
        const igual = b < LADO && celdas[idx(b)].t === celdas[idx(inicio)].t;
        if (igual) continue;
        if (b - inicio >= 3) salida.push({ celdas: Array.from({ length: b - inicio }, (_, k) => idx(inicio + k)) });
        inicio = b;
      }
    }
  }
  return salida;
}

function intercambiar(celdas: readonly Celda[], a: number, b: number): Celda[] {
  const copia = [...celdas];
  [copia[a], copia[b]] = [copia[b], copia[a]];
  return copia;
}

/** ¿Este intercambio hace algo? Una línea nueva, o mover una estrella (que estalla sola). */
export function esJugada(celdas: readonly Celda[], a: number, b: number): boolean {
  if (!vecinas(a, b)) return false;
  if (celdas[a].s || celdas[b].s) return true;
  return lineas(intercambiar(celdas, a, b)).length > 0;
}

/** Todos los intercambios que valen, como pares [a, b] con a < b. */
export function jugadas(celdas: readonly Celda[]): [number, number][] {
  const salida: [number, number][] = [];
  for (let i = 0; i < LADO * LADO; i++) {
    if (columna(i) < LADO - 1 && esJugada(celdas, i, i + 1)) salida.push([i, i + 1]);
    if (fila(i) < LADO - 1 && esJugada(celdas, i, i + LADO)) salida.push([i, i + LADO]);
  }
  return salida;
}

export function intercambio(celdas: readonly Celda[], a: number, b: number): Celda[] {
  return intercambiar(celdas, a, b);
}

/** Un paso del estallido: qué se ve marcado, qué cae y cuánto de cada pieza se llevó. */
export type Paso = {
  /** El tablero justo antes de quitar: las nuevas estrellas ya están puestas. */
  marcado: Celda[];
  quitadas: number[];
  creadas: number[];
  /** El tablero tras quitar y dejar caer, ya con las piezas nuevas. */
  despues: Celda[];
  /** Cuántas piezas de cada tipo se fueron en este paso. */
  cuentas: number[];
  /** ¿Estalló alguna estrella? */
  estrella: boolean;
};

/** Deja caer lo que quedó y rellena desde arriba. */
function caer(celdas: (Celda | null)[], sigId: { n: number }, tipos: number, azar: Azar): Celda[] {
  const salida: Celda[] = new Array(LADO * LADO);
  for (let x = 0; x < LADO; x++) {
    const abajo: Celda[] = [];
    for (let y = LADO - 1; y >= 0; y--) {
      const c = celdas[y * LADO + x];
      if (c) abajo.push({ ...c, caida: 0 });
    }
    const faltan = LADO - abajo.length;
    for (let k = 0; k < faltan; k++) abajo.push({ id: sigId.n++, t: Math.floor(azar() * tipos), s: false, caida: faltan });
    abajo.forEach((c, k) => (salida[(LADO - 1 - k) * LADO + x] = c));
  }
  return salida;
}

/**
 * Un paso: busca las líneas (y las estrellas que se movieron), las quita y deja caer.
 * `foco` son las casillas que acaba de mover la jugadora: ahí nace la estrella de una línea de 4+.
 */
export function paso(celdas: readonly Celda[], foco: number[], sigId: { n: number }, tipos: number, azar: Azar): Paso | null {
  const hechas = lineas(celdas);
  const disparos = foco.filter((i) => celdas[i].s);
  if (!hechas.length && !disparos.length) return null;

  const quitar = new Set<number>(disparos);
  for (const l of hechas) for (const i of l.celdas) quitar.add(i);

  // Las líneas de 4 o más dejan una estrella (donde se movió, o en el medio).
  const creadas: number[] = [];
  for (const l of hechas) {
    if (l.celdas.length < 4) continue;
    const donde = l.celdas.find((i) => foco.includes(i)) ?? l.celdas[Math.floor(l.celdas.length / 2)];
    if (!celdas[donde].s && !creadas.includes(donde)) creadas.push(donde);
  }

  // Una estrella que estalla limpia su fila y su columna; si ahí hay otras estrellas, también.
  const porEstrella = new Set<number>();
  const cola = [...quitar].filter((i) => celdas[i].s);
  const disparadas = new Set(cola);
  while (cola.length) {
    const i = cola.pop()!;
    for (let k = 0; k < LADO; k++) {
      for (const j of [fila(i) * LADO + k, k * LADO + columna(i)]) {
        porEstrella.add(j);
        quitar.add(j);
        if (celdas[j].s && !disparadas.has(j)) {
          disparadas.add(j);
          cola.push(j);
        }
      }
    }
  }
  const estrella = disparadas.size > 0;

  // La estrella recién nacida se salva de la línea que la creó, pero no de otra estrella.
  const marcado = celdas.map((c, i) => (creadas.includes(i) ? { ...c, s: true } : c));
  for (const i of creadas) if (!porEstrella.has(i)) quitar.delete(i);

  const quitadas = [...quitar].sort((a, b) => a - b);
  const cuentas = PIEZAS.map(() => 0);
  for (const i of quitadas) cuentas[celdas[i].t]++;
  const resto: (Celda | null)[] = marcado.map((c, i) => (quitar.has(i) ? null : c));
  return { marcado, quitadas, creadas, despues: caer(resto, sigId, tipos, azar), cuentas, estrella };
}

export type Resolucion = { pasos: Paso[]; celdas: Celda[]; cuentas: number[] };

/** Estalla todo lo que haya, una y otra vez, hasta que el tablero queda quieto. */
export function resolver(celdas: readonly Celda[], foco: number[], sigId: { n: number }, tipos: number, azar: Azar): Resolucion {
  const pasos: Paso[] = [];
  const cuentas = PIEZAS.map(() => 0);
  let actual = [...celdas];
  let f = foco;
  for (let vuelta = 0; vuelta < 40; vuelta++) {
    const p = paso(actual, f, sigId, tipos, azar);
    if (!p) break;
    pasos.push(p);
    p.cuentas.forEach((n, t) => (cuentas[t] += n));
    actual = p.despues;
    f = [];
  }
  return { pasos, celdas: actual, cuentas };
}

/** Tablero nuevo: sin líneas hechas y con al menos una jugada. */
export function crear(sigId: { n: number }, tipos: number, azar: Azar): Celda[] {
  for (;;) {
    const celdas: Celda[] = [];
    for (let i = 0; i < LADO * LADO; i++) {
      let t = Math.floor(azar() * tipos);
      const rep = () =>
        (columna(i) >= 2 && celdas[i - 1].t === t && celdas[i - 2].t === t) || (fila(i) >= 2 && celdas[i - LADO].t === t && celdas[i - 2 * LADO].t === t);
      while (rep()) t = (t + 1) % tipos;
      celdas.push({ id: sigId.n++, t, s: false, caida: 0 });
    }
    if (jugadas(celdas).length) return celdas;
  }
}

/** Revuelve las piezas de lugar (sin líneas hechas y con jugadas) cuando ya no queda nada por mover. */
export function revolver(celdas: readonly Celda[], sigId: { n: number }, tipos: number, azar: Azar): Celda[] {
  for (let intento = 0; intento < 60; intento++) {
    const orden = [...celdas];
    for (let i = orden.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [orden[i], orden[j]] = [orden[j], orden[i]];
    }
    const barajado = orden.map((c) => ({ ...c, caida: 0 }));
    if (!lineas(barajado).length && jugadas(barajado).length) return barajado;
  }
  return crear(sigId, tipos, azar);
}

/* ---------------- Reglas ---------------- */

export type Pedido = { tipo: number; cantidad: number };
export type Reglas = { movimientos: number; pedidos: Pedido[]; tipos: number };

type ConfigReglas = { movimientos?: number; pedidos?: Record<string, number> };

/** Pedido y movimientos según la dificultad; la config puede cambiar cualquiera de los dos. */
export function reglas(nivel: Dificultad, config: ConfigReglas = {}): Reglas {
  const base = {
    facil: { movimientos: 22, pedidos: { palomitas: 10, refresco: 9, boleto: 8 } },
    medio: { movimientos: 20, pedidos: { palomitas: 14, refresco: 12, boleto: 10 } },
    dificil: { movimientos: 20, pedidos: { palomitas: 18, refresco: 15, boleto: 14 } },
  }[nivel];
  const pedidos = Object.entries(config.pedidos ?? base.pedidos)
    .map(([sprite, cantidad]) => ({ tipo: PIEZAS.findIndex((p) => p.sprite === sprite), cantidad: Math.max(1, Math.min(Math.round(cantidad), 40)) }))
    .filter((p) => p.tipo >= 0);
  return { movimientos: Math.max(5, Math.min(config.movimientos ?? base.movimientos, 60)), pedidos, tipos: PIEZAS.length };
}

/** ¿Se cumplió todo el pedido con lo que llevamos? */
export function cumplido(pedidos: Pedido[], llevamos: number[]): boolean {
  return pedidos.every((p) => llevamos[p.tipo] >= p.cantidad);
}
