import { describe, expect, it } from 'vitest';
import {
  PADS,
  centroZona,
  colocarPuntos,
  crearSecuencia,
  distancia,
  enZona,
  errorLatido,
  esconder,
  iluminada,
  numeroLatido,
  posicionLuna,
  rachaBrindis,
  rachaLuna,
  reglas,
} from './cielo';

/** Azar con semilla, para que los tests no cambien de un día a otro. */
function semilla(s: number) {
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('Cielo de cinco estrellas', () => {
  it('las reglas se endurecen con la dificultad', () => {
    const f = reglas('facil');
    const d = reglas('dificil');
    expect(d.largo).toBeGreaterThan(f.largo);
    expect(d.ciclos).toBeGreaterThan(f.ciclos);
    expect(d.segundos).toBeLessThan(f.segundos);
    expect(d.tolerancia).toBeLessThan(f.tolerancia);
    expect(d.radio).toBeLessThan(f.radio);
    // la zona de la luna se achica a cada acierto
    for (const n of ['facil', 'medio', 'dificil'] as const) {
      const z = reglas(n).zonas;
      expect(z[0]).toBeGreaterThan(z[1]);
      expect(z[1]).toBeGreaterThan(z[2]);
    }
  });

  it('la secuencia usa solo pads que existen', () => {
    const s = crearSecuencia(50, semilla(1));
    expect(s).toHaveLength(50);
    expect(s.every((n) => Number.isInteger(n) && n >= 0 && n < PADS)).toBe(true);
  });

  it('la luna va y viene entre 0 y 1', () => {
    expect(posicionLuna(0, 1)).toBe(0);
    expect(posicionLuna(500, 1)).toBe(1);
    expect(posicionLuna(1000, 1)).toBe(0);
    expect(posicionLuna(250, 1)).toBeCloseTo(0.5);
    expect(posicionLuna(750, 1)).toBeCloseTo(0.5);
    for (let t = 0; t < 5000; t += 37) {
      const p = posicionLuna(t, 0.85);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
    }
  });

  it('la zona dorada siempre cabe en la barra', () => {
    const azar = semilla(7);
    for (const ancho of [0.2, 0.15, 0.11]) {
      for (let i = 0; i < 200; i++) {
        const c = centroZona(ancho, azar);
        expect(c - ancho / 2).toBeGreaterThanOrEqual(0);
        expect(c + ancho / 2).toBeLessThanOrEqual(1);
      }
    }
    expect(enZona(0.5, 0.5, 0.1)).toBe(true);
    expect(enZona(0.56, 0.5, 0.1)).toBe(false);
  });

  it('en la luna acertar suma y fallar resta sin bajar de cero', () => {
    expect(rachaLuna(1, true)).toBe(2);
    expect(rachaLuna(2, false)).toBe(1);
    expect(rachaLuna(0, false)).toBe(0);
  });

  it('las estrellas numeradas caen en casillas distintas y dentro del cielo', () => {
    const azar = semilla(3);
    for (let k = 0; k < 100; k++) {
      const pts = colocarPuntos(7, azar);
      expect(pts).toHaveLength(7);
      expect(pts.every((p) => p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1)).toBe(true);
      const casillas = pts.map((p) => Math.floor(p.y * 5) * 4 + Math.floor(p.x * 4));
      expect(new Set(casillas).size).toBe(7);
      // nunca quedan encimadas
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) expect(distancia(pts[i], pts[j])).toBeGreaterThan(0.09);
    }
  });

  it('las estrellas escondidas están separadas y se ven solo con la luz cerca', () => {
    const azar = semilla(11);
    for (let k = 0; k < 100; k++) {
      const e = esconder(5, 0.26, azar);
      expect(e).toHaveLength(5);
      for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length; j++) expect(distancia(e[i], e[j])).toBeGreaterThanOrEqual(0.26);
    }
    expect(iluminada({ x: 0.5, y: 0.5 }, { x: 0.6, y: 0.5 }, 0.15)).toBe(true);
    expect(iluminada({ x: 0.5, y: 0.5 }, { x: 0.8, y: 0.5 }, 0.15)).toBe(false);
  });

  it('el latido se juzga por la distancia al más cercano', () => {
    expect(errorLatido(0, 900)).toBe(0);
    expect(errorLatido(100, 900)).toBe(100);
    expect(errorLatido(800, 900)).toBe(100);
    expect(errorLatido(450, 900)).toBe(450);
    expect(numeroLatido(850, 900)).toBe(1);
    expect(numeroLatido(1300, 900)).toBe(1);
    expect(numeroLatido(1400, 900)).toBe(2);
  });

  it('en el brindis un fallo se perdona a medias y no deja la racha negativa', () => {
    expect(rachaBrindis(3, true)).toBe(4);
    expect(rachaBrindis(3, false)).toBe(1);
    expect(rachaBrindis(1, false)).toBe(0);
  });

  it('dar el toque en el momento justo siempre cae dentro de la tolerancia', () => {
    const r = reglas('dificil');
    for (let n = 1; n < 20; n++) expect(errorLatido(n * r.periodo, r.periodo)).toBeLessThanOrEqual(r.tolerancia);
  });
});
