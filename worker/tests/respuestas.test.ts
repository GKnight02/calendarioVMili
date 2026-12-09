import { describe, expect, it } from 'vitest';
import { esCorrecta, igualSeguro, letraNormalizada, mascara, normalizar, posicionesDeLetra } from '../respuestas';

describe('normalizar respuestas', () => {
  it('ignora mayúsculas, tildes, signos y espacios extra', () => {
    expect(normalizar('  ¡Dos   de Agosto!  ')).toBe('dos de agosto');
    expect(normalizar('Triángulo')).toBe('triangulo');
    expect(normalizar('León')).toBe('leon');
    expect(normalizar('Ñandú')).toBe('nandu');
  });

  it('acepta cualquiera de las formas de la lista', () => {
    const validas = ['2 de agosto', '02/08', 'dos de agosto'];
    expect(esCorrecta('Dos de Agosto', validas)).toBe(true);
    expect(esCorrecta('2 DE AGOSTO', validas)).toBe(true);
    expect(esCorrecta('3 de agosto', validas)).toBe(false);
    expect(esCorrecta('   ', validas)).toBe(false);
  });

  it('conserva el separador de Ordenar', () => {
    expect(esCorrecta('Princesa | Sublime|Vizio |Triangulo', ['Princesa|Sublime|Vizio|Triángulo'])).toBe(true);
    expect(esCorrecta('Sublime|Princesa|Vizio|Triángulo', ['Princesa|Sublime|Vizio|Triángulo'])).toBe(false);
  });
});

describe('ahorcado', () => {
  it('máscara y posiciones sin revelar la palabra', () => {
    expect(mascara('Rey León')).toBe('___ ____');
    expect(posicionesDeLetra('Rey León', 'e')).toEqual([1, 5]);
    expect(letraNormalizada('Ó')).toBe('o');
    expect(letraNormalizada('!')).toBeNull();
  });
});

describe('comparación segura', () => {
  it('compara secretos', () => {
    expect(igualSeguro('abc', 'abc')).toBe(true);
    expect(igualSeguro('abc', 'abd')).toBe(false);
    expect(igualSeguro('abc', 'abcd')).toBe(false);
  });
});
