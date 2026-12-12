import { describe, expect, it } from 'vitest';
import { armarGrilla, clave, respuestaDe, siguiente, type Palabra } from './grilla';

describe('crucigrama', () => {
  const chico: Palabra[] = [
    { pista: 'a', fila: 0, col: 0, dir: 'h', largo: 4 },
    { pista: 'b', fila: 0, col: 2, dir: 'v', largo: 3 },
    { pista: 'c', fila: 2, col: 1, dir: 'h', largo: 3 },
  ];

  it('numera como el periódico y comparte las casillas de los cruces', () => {
    const g = armarGrilla(chico);
    expect(g.ancho).toBe(4);
    expect(g.alto).toBe(3);
    expect(g.numeros).toEqual([1, 2, 3]);
    expect(g.casillas.get(clave(2, 0))!.palabras).toEqual([0, 1]);
    expect(g.casillas.get(clave(2, 2))!.palabras).toEqual([1, 2]);
    expect(g.casillas.size).toBe(4 + 3 + 3 - 2);
  });

  it('la respuesta une cada palabra con las letras de sus casillas', () => {
    const g = armarGrilla(chico);
    const letras = { '0,0': 'C', '1,0': 'A', '2,0': 'S', '3,0': 'A', '2,1': 'O', '2,2': 'L', '1,2': 'S', '3,2': 'O' };
    expect(respuestaDe(g, letras)).toBe('CASA|SOL|SLO');
    expect(respuestaDe(g, { '0,0': 'C' })).toBe('C   |   |   ');
  });

  it('el cursor salta las casillas fijas', () => {
    const g = armarGrilla(chico);
    const fijas = new Set([clave(1, 0), clave(2, 0)]);
    expect(siguiente(g, 0, 0, fijas)).toBe(3);
    expect(siguiente(g, 0, 3, fijas, -1)).toBe(0);
    expect(siguiente(g, 0, 3, fijas)).toBe(3);
  });

});
