import { describe, expect, it } from 'vitest';
import { indiceFoto, lineaActiva, unirLetra } from './letra';

const LRC = '[00:12.50] Hello\n[00:20.00] \n[01:00.25] World';

describe('letra sincronizada', () => {
  it('une tiempos con la traducción y deja las pausas', () => {
    const { lineas, avisos } = unirLetra(LRC, 'Hola\n\nMundo\n');
    expect(avisos).toEqual([]);
    expect(lineas.map((l) => [l.ms, l.es])).toEqual([[12500, 'Hola'], [20000, ''], [60250, 'Mundo']]);
  });
  it('avisa si sobran renglones y usa el original si faltan', () => {
    expect(unirLetra(LRC, 'Hola').lineas[2].es).toBe('World');
    expect(unirLetra(LRC, 'a\nb\nc').avisos).toHaveLength(1);
  });
  it('encuentra la línea activa', () => {
    const { lineas } = unirLetra(LRC, 'Hola\nMundo');
    expect(lineaActiva(lineas, 0)).toBe(-1);
    expect(lineaActiva(lineas, 25000)).toBe(1);
    expect(lineaActiva(lineas, 99999)).toBe(2);
  });
  it('reparte las fotos por tiempo', () => {
    expect(indiceFoto(0, 4, 100)).toBe(0);
    expect(indiceFoto(51, 4, 100)).toBe(2);
    expect(indiceFoto(500, 4, 100)).toBe(3);
  });
});
