import { describe, expect, it } from 'vitest';
import { esLigero, pasoFondo, tocaRefrescar, type Entorno } from './ligero';

const entorno = (activas: string[], extra: Partial<Entorno> = {}): Entorno => ({ media: (c) => activas.includes(c), ...extra });

describe('modo ligero', () => {
  it('se activa en celulares táctiles, pantallas chicas y equipos modestos', () => {
    expect(esLigero(entorno(['(pointer: coarse)', '(hover: none)']))).toBe(true);
    expect(esLigero(entorno(['(max-width: 700px)']))).toBe(true);
    expect(esLigero(entorno([], { nucleos: 4 }))).toBe(true);
    expect(esLigero(entorno([], { memoriaGb: 2 }))).toBe(true);
  });
  it('no se activa en una PC normal (ni con pantalla táctil si hay ratón)', () => {
    expect(esLigero(entorno([], { nucleos: 12, memoriaGb: 8 }))).toBe(false);
    expect(esLigero(entorno(['(pointer: coarse)'], { nucleos: 8 }))).toBe(false);
    expect(esLigero(entorno([]))).toBe(false);
  });
  it('?ligero=1 lo fuerza y ?ligero=0 lo apaga', () => {
    expect(esLigero(entorno([], { forzar: '1' }))).toBe(true);
    expect(esLigero(entorno(['(max-width: 700px)'], { forzar: '0' }))).toBe(false);
  });
  it('refresca la primera vez, al pasar el intervalo y al retroceder', () => {
    expect(tocaRefrescar(0, -Infinity, 100)).toBe(true);
    expect(tocaRefrescar(1050, 1000, 100)).toBe(false);
    expect(tocaRefrescar(1100, 1000, 100)).toBe(true);
    expect(tocaRefrescar(500, 1000, 100)).toBe(true);
    expect(tocaRefrescar(1001, 1000, 0)).toBe(true);
  });
  it('el fondo avanza en pasos de 0,5 % (completo) o 1 % (ligero) dentro de 0-200', () => {
    expect(pasoFondo(0.5, false)).toBe(100);
    expect(pasoFondo(0.2551, false)).toBe(51);
    expect(pasoFondo(0.2551, true)).toBe(52);
    expect(pasoFondo(2, true)).toBe(200);
    expect(pasoFondo(-1, true)).toBe(0);
    expect(pasoFondo(0.5, true) % 2).toBe(0);
  });
});
