import { describe, expect, it } from 'vitest';
import { aleatorio } from '../azar';
import type { Dificultad } from '../ambientes';
import { faltan, mejorJugada } from './bot';
import { LADO, PIEZAS, crear, cumplido, esJugada, intercambio, jugadas, lineas, paso, reglas, resolver, revolver, vecinas, type Celda } from './tablero';

/** Arma un tablero desde texto: una letra por pieza (A-E), 7 por fila. '*' tras una letra la vuelve estrella. */
function armar(filas: string[]): Celda[] {
  const celdas: Celda[] = [];
  let id = 0;
  for (const f of filas) {
    for (let k = 0; k < f.length; k++) {
      const c = f[k];
      if (c === '*') continue;
      celdas.push({ id: id++, t: 'ABCDE'.indexOf(c), s: f[k + 1] === '*', caida: 0 });
    }
  }
  expect(celdas).toHaveLength(LADO * LADO);
  return celdas;
}

// Un tablero sin líneas hechas, con una jugada fácil de ver.
const BASE = ['ABCDEAB', 'CDEABCD', 'EABCDEA', 'BCDEABC', 'DEABCDE', 'ABCDEAB', 'CDEABCD'];

describe('combo: tablero', () => {
  it('las vecinas son solo las de arriba, abajo, izquierda y derecha', () => {
    expect(vecinas(0, 1)).toBe(true);
    expect(vecinas(0, LADO)).toBe(true);
    expect(vecinas(LADO - 1, LADO)).toBe(false); // el final de una fila no es vecino del inicio de la siguiente
    expect(vecinas(0, LADO + 1)).toBe(false);
  });

  it('encuentra líneas de 3 y de más', () => {
    const t = armar(['AAABCDE', ...BASE.slice(1)]);
    const l = lineas(t);
    expect(l.some((x) => x.celdas.join() === '0,1,2')).toBe(true);
    const t4 = armar(['BAAAADE', ...BASE.slice(1)]);
    expect(lineas(t4).some((x) => x.celdas.length === 4)).toBe(true);
  });

  it('un intercambio solo vale si arma una línea', () => {
    const t = armar(['ABADEBC', 'CAEABCD', ...BASE.slice(2)]);
    expect(esJugada(t, 0, 2)).toBe(false); // no son vecinas
    // subir la A de (1,1) a (0,1) deja A A A en la fila 0
    expect(esJugada(t, 1, LADO + 1)).toBe(true);
    // y en un tablero cualquiera, "vale" es lo mismo que "arma una línea"
    for (let semilla = 1; semilla <= 20; semilla++) {
      const c = crear({ n: 0 }, PIEZAS.length, aleatorio(semilla));
      for (const [a, b] of jugadas(c)) expect(lineas(intercambio(c, a, b)).length).toBeGreaterThan(0);
    }
  });

  it('mover una estrella siempre vale, aunque no arme línea', () => {
    const t = armar(BASE);
    t[10] = { ...t[10], s: true };
    expect(esJugada(t, 10, 11)).toBe(true);
    expect(esJugada(t, 10, 10 + LADO)).toBe(true);
  });

  it('crear da un tablero sin líneas y con jugadas, con ids únicos', () => {
    for (let semilla = 1; semilla <= 60; semilla++) {
      const t = crear({ n: 0 }, PIEZAS.length, aleatorio(semilla));
      expect(lineas(t), `semilla ${semilla}`).toHaveLength(0);
      expect(jugadas(t).length).toBeGreaterThan(0);
      expect(new Set(t.map((c) => c.id)).size).toBe(LADO * LADO);
    }
  });

  it('estallar una línea hace caer lo de arriba y rellena todo', () => {
    const t = armar(['BCDEBCD', 'CDEBCDE', 'DEBCDEB', 'EBCDEBC', 'BCDEBCD', 'CDEBCDE', 'AAADEBC']);
    expect(lineas(t)).toHaveLength(1);
    const id = { n: 100 };
    const p = paso(t, [], id, PIEZAS.length, aleatorio(1))!;
    expect(p.quitadas).toEqual([42, 43, 44]);
    expect(p.cuentas[0]).toBe(3);
    expect(p.despues).toHaveLength(LADO * LADO);
    // lo que estaba encima bajó una fila, sin cambiar de id
    expect(p.despues[42].id).toBe(t[35].id);
    expect(p.despues[0].id).toBeGreaterThanOrEqual(100);
    expect(p.despues[0].caida).toBe(1);
  });

  it('una línea de 4 deja una estrella donde se movió, y no la quita', () => {
    const t = armar(['BCDEBCD', 'CDEBCDE', 'DEBCDEB', 'EBCDEBC', 'BCDEBCD', 'CDEBCDE', 'AAAADBC']);
    const p = paso(t, [43], { n: 100 }, PIEZAS.length, aleatorio(1))!;
    expect(p.creadas).toEqual([43]);
    expect(p.quitadas).toEqual([42, 44, 45]);
    expect(p.marcado[43].s).toBe(true);
    // la estrella cae con su pieza si estaba arriba; aquí es la de la fila de abajo y se queda
    expect(p.despues[43].s).toBe(true);
  });

  it('una estrella que estalla limpia su fila y su columna', () => {
    const t = armar(['BCDEBCD', 'CDEBCDE', 'DEBCDEB', 'EBCDEBC', 'BCDEBCD', 'CDEBCDE', 'DEBA*DEB']);
    // la estrella está en la casilla 45 (fila 6, columna 3): al moverla estalla sola
    const esperadas = new Set<number>();
    for (let k = 0; k < LADO; k++) {
      esperadas.add(6 * LADO + k);
      esperadas.add(k * LADO + 3);
    }
    const q = paso(t, [45], { n: 100 }, PIEZAS.length, aleatorio(1))!;
    expect(q.estrella).toBe(true);
    expect(new Set(q.quitadas)).toEqual(esperadas);
    expect(q.cuentas.reduce((a, b) => a + b, 0)).toBe(esperadas.size);
  });

  it('una estrella dentro de una línea también estalla (y arrastra a otras estrellas)', () => {
    const t = armar(['BCDEBCD', 'CDEBCDE', 'DEBCDEB', 'EBCDEBC', 'BCDEBCD', 'CDEBCDE', 'AA*ADEBC']);
    t[1] = { ...t[1], s: true }; // otra estrella arriba, en la misma columna que la primera
    const p = paso(t, [], { n: 100 }, PIEZAS.length, aleatorio(1))!;
    const q = new Set(p.quitadas);
    for (let k = 0; k < LADO; k++) {
      expect(q.has(6 * LADO + k)).toBe(true); // fila de abajo entera
      expect(q.has(k * LADO + 1)).toBe(true); // columna de la estrella
      expect(q.has(k)).toBe(true); // y la fila de arriba, por la segunda estrella
    }
  });

  it('resolver encadena cascadas hasta que el tablero queda quieto', () => {
    for (let semilla = 1; semilla <= 40; semilla++) {
      const azar = aleatorio(semilla);
      const id = { n: 0 };
      let t = crear(id, PIEZAS.length, azar);
      const j = jugadas(t)[0];
      const r = resolver(intercambio(t, j[0], j[1]), j, id, PIEZAS.length, azar);
      expect(r.pasos.length, `semilla ${semilla}`).toBeGreaterThan(0);
      expect(lineas(r.celdas)).toHaveLength(0);
      expect(new Set(r.celdas.map((c) => c.id)).size).toBe(LADO * LADO);
      t = r.celdas;
    }
  });

  it('revolver deja un tablero sin líneas y con jugadas', () => {
    const azar = aleatorio(9);
    const t = crear({ n: 0 }, PIEZAS.length, azar);
    const r = revolver(t, { n: 500 }, PIEZAS.length, azar);
    expect(lineas(r)).toHaveLength(0);
    expect(jugadas(r).length).toBeGreaterThan(0);
    expect(r.map((c) => c.id).sort((a, b) => a - b)).toEqual(t.map((c) => c.id).sort((a, b) => a - b));
  });
});

describe('combo: reglas', () => {
  it('cada dificultad tiene su pedido y sus movimientos', () => {
    const f = reglas('facil');
    const d = reglas('dificil');
    expect(f.movimientos).toBeGreaterThanOrEqual(d.movimientos);
    expect(f.pedidos.reduce((s, p) => s + p.cantidad, 0)).toBeLessThan(d.pedidos.reduce((s, p) => s + p.cantidad, 0));
  });

  it('la config manda sobre la dificultad y se ignoran piezas desconocidas', () => {
    const r = reglas('medio', { movimientos: 30, pedidos: { gomitas: 5, nada: 3 } });
    expect(r.movimientos).toBe(30);
    expect(r.pedidos).toEqual([{ tipo: 3, cantidad: 5 }]);
  });

  it('cumplido mira todas las piezas del pedido', () => {
    const r = reglas('facil');
    expect(cumplido(r.pedidos, [0, 0, 0, 0, 0])).toBe(false);
    expect(cumplido(r.pedidos, [10, 9, 8, 0, 0])).toBe(true);
    expect(cumplido(r.pedidos, [10, 9, 7, 0, 0])).toBe(false);
  });
});

/** Juega una función entera con la jugadora automática. */
function jugar(nivel: Dificultad, semilla: number) {
  const r = reglas(nivel);
  const azar = aleatorio(semilla);
  const id = { n: 0 };
  let celdas = crear(id, r.tipos, azar);
  const llevamos = PIEZAS.map(() => 0);
  let movidas = 0;
  while (movidas < r.movimientos && !cumplido(r.pedidos, llevamos)) {
    const j = mejorJugada(celdas, faltan(r.pedidos, llevamos), r.tipos);
    if (!j) throw new Error('sin jugadas');
    movidas++;
    const res = resolver(intercambio(celdas, j[0], j[1]), j, id, r.tipos, azar);
    res.cuentas.forEach((n, t) => (llevamos[t] += n));
    celdas = res.celdas;
    if (!jugadas(celdas).length) celdas = revolver(celdas, id, r.tipos, azar);
  }
  return { gana: cumplido(r.pedidos, llevamos), movidas, de: r.movimientos };
}

describe('combo: se puede ganar', () => {
  for (const nivel of ['facil', 'medio', 'dificil'] as Dificultad[]) {
    it(`en ${nivel}, la jugadora automática gana casi siempre y no sobra holgura`, () => {
      const partidas = Array.from({ length: 40 }, (_, s) => jugar(nivel, s + 1));
      const ganadas = partidas.filter((p) => p.gana);
      const holgura = ganadas.reduce((s, p) => s + (p.de - p.movidas), 0) / Math.max(1, ganadas.length);
      console.log(`${nivel}: ${ganadas.length}/40 ganadas, sobran ${holgura.toFixed(1)} movimientos de media`);
      expect(ganadas.length).toBeGreaterThanOrEqual(nivel === 'dificil' ? 24 : 32);
      expect(ganadas.length, 'no puede ser un paseo').toBeLessThanOrEqual(40);
      expect(holgura).toBeLessThan(nivel === 'facil' ? 14 : 10);
    });
  }
});
