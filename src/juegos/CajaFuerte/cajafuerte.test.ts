import { describe, expect, it } from 'vitest';
import { aleatorio } from '../azar';
import { comparar, proximoIntento, reglas, sortear, todas, type Pista } from './clave';

describe('caja fuerte', () => {
  it('cuenta corazones (en su lugar) y estrellitas (en otro lugar) sin contar dos veces', () => {
    expect(comparar([0, 1, 2, 3], [0, 1, 2, 3])).toEqual({ exactos: 4, cerca: 0 });
    expect(comparar([0, 1, 2, 3], [3, 2, 1, 0])).toEqual({ exactos: 0, cerca: 4 });
    expect(comparar([0, 1, 2, 3], [0, 2, 4, 5])).toEqual({ exactos: 1, cerca: 1 });
    expect(comparar([0, 0, 1, 1], [0, 1, 0, 2])).toEqual({ exactos: 1, cerca: 2 });
    expect(comparar([0, 1, 2, 3], [4, 4, 5, 5])).toEqual({ exactos: 0, cerca: 0 });
    expect(comparar([2, 2, 2, 1], [2, 1, 1, 1])).toEqual({ exactos: 2, cerca: 0 });
  });

  it('sin repetidos, la combinación no repite símbolos', () => {
    const azar = aleatorio(9);
    for (let i = 0; i < 200; i++) {
      const c = sortear(6, 4, false, azar);
      expect(new Set(c).size).toBe(4);
      expect(c.every((s) => s >= 0 && s < 6)).toBe(true);
    }
  });

  it('las reglas siguen la dificultad y la config manda', () => {
    expect(reglas('facil', {})).toMatchObject({ largo: 3, intentos: 10, repetidos: false });
    expect(reglas('medio', {})).toMatchObject({ largo: 4, intentos: 8, repetidos: false });
    expect(reglas('dificil', {})).toMatchObject({ largo: 4, repetidos: true });
    expect(reglas('medio', { largo: 5, intentos: 12 })).toMatchObject({ largo: 5, intentos: 12 });
    expect(reglas('medio', { simbolos: ['a', 'b', 'c', 'd'], largo: 5 }).largo).toBe(4);
  });

  // Con jugadas bien pensadas, toda combinación se abre antes de quedarse sin intentos.
  for (const nivel of ['facil', 'medio'] as const) {
    it(`en ${nivel} cualquier combinación se puede abrir a tiempo`, () => {
      const { simbolos, largo, intentos, repetidos } = reglas(nivel, {});
      const universo = todas(simbolos.length, largo, repetidos);
      let peor = 0;
      // Mismo historial → misma jugada: se calcula una sola vez.
      const memo = new Map<string, number[]>();
      const pensar = (h: { intento: number[]; pista: Pista }[]) => {
        const k = JSON.stringify(h);
        if (!memo.has(k)) memo.set(k, proximoIntento(universo, h));
        return memo.get(k)!;
      };
      for (const secreto of universo) {
        const historial: { intento: number[]; pista: Pista }[] = [];
        for (;;) {
          const intento = pensar(historial);
          const pista = comparar(secreto, intento);
          historial.push({ intento, pista });
          if (pista.exactos === largo) break;
          if (historial.length > 12) throw new Error('no la abre');
        }
        peor = Math.max(peor, historial.length);
      }
      expect(peor).toBeLessThanOrEqual(intentos - 2);
    }, 60000);
  }
});
