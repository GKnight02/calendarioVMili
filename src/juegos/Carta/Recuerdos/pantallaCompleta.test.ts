import { describe, expect, it } from 'vitest';
import { pidePantallaCompleta } from './pantallaCompleta';

const media = (activas: string[]) => (c: string) => activas.includes(c);

describe('pantalla completa del recopilatorio', () => {
  it('se pide en celulares táctiles o de pantalla chica', () => {
    expect(pidePantallaCompleta({ media: media(['(pointer: coarse)', '(hover: none)']), soporta: true })).toBe(true);
    expect(pidePantallaCompleta({ media: media(['(max-width: 700px)']), soporta: true })).toBe(true);
  });
  it('no se pide en compu ni donde el navegador no la permite (iPhone)', () => {
    expect(pidePantallaCompleta({ media: media([]), soporta: true })).toBe(false);
    expect(pidePantallaCompleta({ media: media(['(pointer: coarse)']), soporta: true })).toBe(false);
    expect(pidePantallaCompleta({ media: media(['(pointer: coarse)', '(hover: none)', '(max-width: 700px)']), soporta: false })).toBe(false);
  });
});
