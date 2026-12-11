import { describe, expect, it } from 'vitest';
import { SPRITES } from '../../sprites/dibujos';
import { DISENOS_REGALO, ESQUEMAS, ESQUEMA_BLOQUEADO, colorear, estiloDelDia, generarRegalo } from '../../sprites/dibujos/caja';
import { PALETA } from '../../sprites/paleta';
import { COLUMNAS, COMPARTIMENTOS, GUIRNALDAS, REGALOS_POR_DEFECTO, disenoDelDia } from './diseno';

describe('diseño del estante', () => {
  it('cada día del 1 al 25 aparece una sola vez', () => {
    const dias = COMPARTIMENTOS.flatMap((c) => c.dias).sort((a, b) => a - b);
    expect(dias).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
  });

  it('los compartimentos caben en la cuadrícula y no se pisan', () => {
    const ocupado = new Map<string, string>();
    for (const c of COMPARTIMENTOS) {
      expect(c.col, c.id).toBeGreaterThanOrEqual(1);
      expect(c.fila, c.id).toBeGreaterThanOrEqual(1);
      expect(c.col + c.ancho - 1, c.id).toBeLessThanOrEqual(COLUMNAS);
      for (let x = c.col; x < c.col + c.ancho; x++) {
        for (let y = c.fila; y < c.fila + c.alto; y++) {
          const celda = `${x},${y}`;
          expect(ocupado.get(celda), `${c.id} pisa a ${ocupado.get(celda)} en ${celda}`).toBeUndefined();
          ocupado.set(celda, c.id);
        }
      }
    }
  });

  it('las guirnaldas cuelgan dentro del mueble', () => {
    const filas = Math.max(...COMPARTIMENTOS.map((c) => c.fila + c.alto - 1));
    for (const g of GUIRNALDAS) {
      for (const [c, f] of [g.desde, g.hasta]) {
        expect(c).toBeGreaterThanOrEqual(1);
        expect(c).toBeLessThanOrEqual(COLUMNAS + 1);
        expect(f).toBeGreaterThanOrEqual(1);
        expect(f).toBeLessThanOrEqual(filas + 1);
      }
      expect(g.focos).toBeGreaterThan(0);
    }
    if (GUIRNALDAS.length) expect(GUIRNALDAS.reduce((s, g) => s + g.focos, 0), 'un foco por día').toBe(25);
  });

  it('los diseños de regalo existen y son sprites de 16x16 con la paleta', () => {
    for (const n of REGALOS_POR_DEFECTO) expect(DISENOS_REGALO[n], n).toBeDefined();
    for (const c of COMPARTIMENTOS) for (const n of c.dias) expect(DISENOS_REGALO[disenoDelDia(c, n)], `${c.id} día ${n}`).toBeDefined();
    for (const n of Object.keys(DISENOS_REGALO)) {
      for (let dia = 1; dia <= 25; dia++) {
        const e = estiloDelDia(dia);
        const r = generarRegalo(n, e);
        for (const esq of [ESQUEMAS[e.esquema], ESQUEMA_BLOQUEADO])
          for (const m of [r.cerrada, r.tapa, r.abierta].map((x) => colorear(x, esq))) {
            expect(m.length, n).toBe(16);
            for (const fila of m) {
              expect(fila.length, n).toBe(16);
              for (const ch of fila) expect(ch === '.' || ch in PALETA, `${n}: ${ch}`).toBe(true);
            }
          }
        expect(r.cerrada[15].replace(/\./g, '').length, `${n} apoya en la fila 15`).toBeGreaterThan(0);
        expect(r.cerrada[0].replace(/\./g, '').length + r.cerrada[1].replace(/\./g, '').length, `${n} no se sale por arriba`).toBeGreaterThan(0);
      }
    }
  });

  it('las 25 cajitas del estante se ven distintas entre sí', () => {
    const vistas = new Map<string, number>();
    for (const c of COMPARTIMENTOS)
      for (const n of c.dias) {
        const e = estiloDelDia(n);
        const dibujo = colorear(generarRegalo(disenoDelDia(c, n), e).cerrada, ESQUEMAS[e.esquema]).join('/');
        expect(vistas.get(dibujo), `el día ${n} repite el dibujo del día ${vistas.get(dibujo)}`).toBeUndefined();
        vistas.set(dibujo, n);
      }
    expect(vistas.size).toBe(25);
  });

  it('los ids son únicos y los adornos usan sprites que existen', () => {
    const ids = COMPARTIMENTOS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const c of COMPARTIMENTOS) for (const a of c.adornos ?? []) {
      expect(SPRITES[a.sprite], `${c.id}: ${a.sprite}`).toBeDefined();
      if (a.alt) expect(SPRITES[a.alt], `${c.id}: ${a.alt}`).toBeDefined();
    }
  });
});
