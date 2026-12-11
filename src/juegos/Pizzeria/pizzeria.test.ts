import { describe, expect, it } from 'vitest';
import {
  INGREDIENTES,
  PEDIDO_BASE,
  PIXELES_SALSA,
  REBANADAS,
  centroRebanada,
  cubierto,
  dibujarPizza,
  esSalsable,
  estadoInicial,
  iconoIngrediente,
  N,
  pintarSalsa,
  puntoEn,
  rebanadaDe,
} from './pizza';

describe('pizzería: la pizza', () => {
  it('dibuja una matriz de 32x32 solo con letras de la paleta', () => {
    const e = estadoInicial();
    for (const masa of [0, 0.5, 1]) {
      e.masa = masa;
      const m = dibujarPizza(e);
      expect(m).toHaveLength(N);
      for (const fila of m) expect(fila).toMatch(/^[NABCMKEWYORH.]{32}$/);
    }
  });

  it('se puede cubrir de salsa pasando la brocha en filas, y no antes', () => {
    const e = estadoInicial();
    expect(cubierto(e.salsa)).toBe(0);
    // una sola pasada por el medio no alcanza
    for (let x = 0; x < N; x++) pintarSalsa(e.salsa, x, 15.5);
    expect(cubierto(e.salsa)).toBeLessThan(0.9);
    for (let y = 1; y < N; y += 3) for (let x = 0; x < N; x++) pintarSalsa(e.salsa, x, y);
    expect(cubierto(e.salsa)).toBeGreaterThanOrEqual(0.9);
    expect(PIXELES_SALSA).toBeGreaterThan(300);
  });

  it('la salsa solo cae dentro de la corteza', () => {
    const e = estadoInicial();
    pintarSalsa(e.salsa, 0, 0, 3);
    expect(e.salsa.some((v) => v)).toBe(false);
    expect(esSalsable(16, 16)).toBe(true);
    expect(esSalsable(0, 0)).toBe(false);
  });

  it('las 8 rebanadas son distintas y su centro cae en su propia rebanada', () => {
    const vistas = new Set<number>();
    for (let i = 0; i < REBANADAS; i++) {
      const c = centroRebanada(i);
      expect(rebanadaDe(c.x + 0.5, c.y + 0.5)).toBe(i);
      vistas.add(rebanadaDe(c.x + 0.5, c.y + 0.5));
    }
    expect(vistas.size).toBe(REBANADAS);
  });

  it('el pedido por defecto tiene un ingrediente válido por rebanada', () => {
    expect(PEDIDO_BASE).toHaveLength(REBANADAS);
    for (const ing of PEDIDO_BASE) expect(INGREDIENTES).toContain(ing);
  });

  it('los ingredientes puestos cambian el dibujo y los íconos son de 16x16', () => {
    const e = estadoInicial();
    e.masa = 1;
    e.salsa.fill(1);
    const antes = dibujarPizza(e).join('');
    e.rebanadas[0] = 'pepperoni';
    expect(dibujarPizza(e).join('')).not.toBe(antes);
    for (const ing of INGREDIENTES) {
      const icono = iconoIngrediente(ing);
      expect(icono).toHaveLength(16);
      expect(icono.every((f) => f.length === 16)).toBe(true);
    }
  });

  it('el horno: crudo antes de la franja, listo dentro, quemado después', () => {
    expect(puntoEn(0.2, 0.5, 0.72)).toBe('crudo');
    expect(puntoEn(0.6, 0.5, 0.72)).toBe('listo');
    expect(puntoEn(0.9, 0.5, 0.72)).toBe('quemado');
  });
});
