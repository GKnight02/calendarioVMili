import { describe, expect, it } from 'vitest';
import {
  ANCHO,
  DORADO,
  LARGO,
  MAX,
  MIN,
  RANURAS,
  agarre,
  baseDe,
  entrega,
  faltanDe,
  envolver,
  nuevoTipo,
  pedidoDe,
  reglas,
  tiposIniciales,
  velocidad,
} from './peluchera';

/** Azar con semilla, para que los tests no cambien de un día a otro. */
function semilla(s: number) {
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('La peluchera', () => {
  it('las reglas se endurecen con la dificultad', () => {
    const f = reglas('facil');
    const m = reglas('medio');
    const d = reglas('dificil');
    expect(f.intentos).toBeGreaterThan(m.intentos);
    expect(m.intentos).toBeGreaterThan(d.intentos);
    expect(f.firme).toBeGreaterThan(m.firme);
    expect(m.firme).toBeGreaterThan(d.firme);
    expect(f.banda).toBeLessThan(d.banda);
    expect(f.ola).toBeGreaterThan(d.ola);
    expect(f.ventana).toBeGreaterThan(d.ventana);
    // Agarrar "flojo" nunca pasa de la mitad del peluche: más allá la garra cierra en el aire.
    for (const r of [f, m, d]) expect(r.flojo).toBeLessThanOrEqual(ANCHO / 2);
  });

  it('el pedido son 8 peluches (dos de cada tipo) y los intentos alcanzan para ganar', () => {
    const r = reglas('medio');
    expect(r.pedido).toBe(8);
    expect(pedidoDe(r)).toEqual(['osito', 'conejo', 'gato', 'pato', 'osito', 'conejo', 'gato', 'pato']);
    expect(r.intentos).toBeGreaterThanOrEqual(r.pedido + 2);
    expect(reglas('medio', { pedido: 3 }).pedido).toBe(3);
    expect(reglas('medio', { pedido: 99 }).pedido).toBe(12);
    expect(reglas('medio', { pedido: 8, intentos: 1 }).intentos).toBe(10);
    expect(pedidoDe(reglas('medio', { pedido: 3 }))).toEqual(['osito', 'conejo', 'gato']);
  });

  it('cada peluche entregado tacha uno de su tipo', () => {
    const pedido = pedidoDe(reglas('medio'));
    expect(faltanDe(pedido, [])).toHaveLength(8);
    expect(faltanDe(pedido, ['osito'])).toEqual(['conejo', 'gato', 'pato', 'osito', 'conejo', 'gato', 'pato']);
    expect(faltanDe(pedido, ['osito', 'osito'])).not.toContain('osito');
    // Uno de más no tacha nada.
    expect(faltanDe(pedido, ['osito', 'osito', 'osito'])).toHaveLength(6);
    expect(faltanDe(pedido, pedido)).toEqual([]);
  });

  it('la cinta da la vuelta: lo que sale por un lado entra por el otro, siempre dentro de su largo', () => {
    expect(envolver(0)).toBe(0);
    expect(envolver(MAX)).toBe(MIN);
    expect(envolver(MIN - 1)).toBe(MAX - 1);
    for (let x = -500; x <= 500; x += 7.3) {
      const e = envolver(x);
      expect(e).toBeGreaterThanOrEqual(MIN);
      expect(e).toBeLessThan(MAX);
      expect(Math.abs(envolver(e + LARGO) - e)).toBeLessThan(1e-9);
    }
  });

  it('la cinta nunca para ni da marcha atrás, y acelera con cada entrega', () => {
    const r = reglas('medio');
    let min = Infinity;
    let max = -Infinity;
    for (let ms = 0; ms < r.ola * 2; ms += 50) {
      const v = velocidad(r, ms, 0);
      expect(v).toBeLessThan(0);
      min = Math.min(min, Math.abs(v));
      max = Math.max(max, Math.abs(v));
    }
    // Acelera y frena de verdad, alrededor de su velocidad media.
    expect(max).toBeGreaterThan(min * 2);
    expect(min).toBeGreaterThan(r.banda * 0.3);
    expect(Math.abs(velocidad(r, 1000, 3))).toBeGreaterThan(Math.abs(velocidad(r, 1000, 0)));
  });

  it('todos los peluches pasan por la vitrina: dan la vuelta completa a la cinta', () => {
    // Sin marcha atrás, en dos minutos cada ranura recorre varias veces los 120 unidades de la cinta.
    const r = reglas('medio');
    let recorrido = 0;
    for (let ms = 0; ms < 120000; ms += 50) recorrido += Math.abs(velocidad(r, ms, 0)) * 0.05;
    expect(recorrido).toBeGreaterThan(LARGO * 4);
  });

  it('la garra agarra firme al centro, flojo al borde y nada en el aire', () => {
    const r = reglas('medio');
    const fila = [
      { id: 1, x: 30 },
      { id: 2, x: 50 },
      { id: 3, x: 70 },
    ];
    expect(agarre(50, fila, r)).toEqual({ id: 2, firme: true });
    expect(agarre(50 + r.firme - 0.01, fila, r)).toEqual({ id: 2, firme: true });
    expect(agarre(50 + r.firme + 0.5, fila, r)).toEqual({ id: 2, firme: false });
    expect(agarre(50 + r.flojo - 0.01, fila, r)).toEqual({ id: 2, firme: false });
    expect(agarre(50 + r.flojo + 0.5, fila, r)).toBeNull();
    expect(agarre(40, fila, r)).toBeNull();
    // Entre dos peluches gana el más cercano.
    expect(agarre(34, fila, r)).toEqual({ id: 1, firme: false });
    expect(agarre(50, [], r)).toBeNull();
  });

  it('una entrega cuenta, regala intentos o no era el que faltaba', () => {
    expect(entrega('osito', ['osito', 'gato'])).toBe('pedido');
    expect(entrega('conejo', ['osito', 'gato'])).toBe('otro');
    expect(entrega(DORADO, [])).toBe('dorado');
    expect(entrega('osito', [])).toBe('otro');
  });

  it('al empezar están todos los peluches del pedido, sin repetir ranuras', () => {
    for (const pedido of [3, 4, 8]) {
      const r = reglas('medio', { pedido });
      for (let s = 1; s <= 30; s++) {
        const tipos = tiposIniciales(r, semilla(s));
        expect(tipos).toHaveLength(RANURAS);
        for (const t of pedidoDe(r)) expect(tipos).toContain(t);
        expect(tipos).not.toContain(DORADO);
      }
    }
    // Las ranuras se reparten a lo largo de toda la cinta, con el mismo espacio entre ellas.
    const separacion = baseDe(1) - baseDe(0);
    expect(separacion).toBeGreaterThan(ANCHO);
    for (let i = 1; i < RANURAS; i++) expect(baseDe(i) - baseDe(i - 1)).toBeCloseTo(separacion);
  });

  it('al reponer un peluche, primero entra lo que falta en la cinta', () => {
    for (let s = 1; s <= 40; s++) {
      expect(nuevoTipo(['gato', 'pato'], ['osito', 'gato', 'conejo'], semilla(s))).toBe('pato');
    }
    // Con todo el pedido a la vista, a veces sale el dorado y nunca dos a la vez.
    expect(nuevoTipo(['osito'], ['osito'], () => 0.1)).toBe(DORADO);
    expect(nuevoTipo(['osito'], ['osito'], () => 0.9)).not.toBe(DORADO);
    expect(nuevoTipo(['osito'], ['osito', DORADO], () => 0.1)).not.toBe(DORADO);
  });
});
