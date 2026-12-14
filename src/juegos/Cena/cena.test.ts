import { describe, expect, it } from 'vitest';
import {
  FIGURAS,
  PAN_ALTO,
  PAN_ANCHO,
  caminoSalsa,
  claveArista,
  columnaMitad,
  corteJusto,
  desdoblar,
  doblar,
  ENTERA,
  extremos,
  fraccionCorte,
  hornearPan,
  leerPatron,
  mitades,
  patron,
  pintarPan,
  prepararServilleta,
  prepararVelas,
  puedePintar,
  reglas,
  resolverBandeja,
  seCae,
  servirBandeja,
  solucionVelas,
  tocarVela,
  torque,
  type Azar,
} from './cena';

/** Azar con semilla, para que las pruebas repitan siempre lo mismo. */
function semilla(n: number): Azar {
  let s = n;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe('la cena: el pan', () => {
  it('es más gordo de un lado: la mitad no está en el centro', () => {
    for (let k = 1; k <= 20; k++) {
      const pan = hornearPan(semilla(k));
      expect(pan).toHaveLength(PAN_ALTO);
      expect(pan[0]).toHaveLength(PAN_ANCHO);
      expect(Math.abs(columnaMitad(pan) - PAN_ANCHO / 2)).toBeGreaterThanOrEqual(2);
    }
  });

  it('un corte vertical en la columna de la mitad es justo; uno en el centro, no siempre', () => {
    const pan = hornearPan(semilla(3));
    const x = columnaMitad(pan);
    const a = { x, y: -2 };
    const b = { x, y: PAN_ALTO + 2 };
    expect(Math.abs(fraccionCorte(pan, a, b) - 0.5)).toBeLessThan(0.02);
    expect(corteJusto(pan, a, b, 0.04)).toBe(true);
    const [i, d] = mitades(pan, a, b);
    expect(i + d).toBe(100);
    expect(Math.abs(i - 50)).toBeLessThanOrEqual(2);
    // Un corte al costado deja una mitad chiquita.
    expect(corteJusto(pan, { x: 8, y: -2 }, { x: 8, y: PAN_ALTO + 2 }, 0.04)).toBe(false);
    // Un corte que no toca el pan tampoco vale.
    expect(corteJusto(pan, { x: -3, y: -2 }, { x: -3, y: PAN_ALTO + 2 }, 0.5)).toBe(false);
  });

  it('el corte da lo mismo de arriba abajo que de abajo arriba', () => {
    const pan = hornearPan(semilla(9));
    const a = { x: 20, y: -1 };
    const b = { x: 24, y: PAN_ALTO + 1 };
    expect(mitades(pan, a, b)).toEqual(mitades(pan, b, a));
  });

  it('se pinta con letras de la paleta, con contorno y miga en el corte', () => {
    const pan = hornearPan(semilla(5));
    const entero = pintarPan(pan, () => true);
    expect(entero).toHaveLength(PAN_ALTO);
    expect(entero.join('')).toMatch(/^[.NMKEWYO]+$/);
    const mitad = pintarPan(pan, (x) => x < 22, (x) => x >= 19);
    expect(mitad.join('')).toContain('E');
    expect(mitad.every((f) => f.slice(22) === '.'.repeat(PAN_ANCHO - 22))).toBe(true);
  });
});

describe('la cena: la bandeja', () => {
  it('el torque suma distancia por peso y se cae al pasar el límite', () => {
    expect(torque([{ ranura: -2, peso: 3 }, { ranura: 3, peso: 2 }])).toBe(0);
    expect(seCae([{ ranura: 4, peso: 2 }], 7)).toBe(true);
    expect(seCae([{ ranura: 4, peso: 2 }], 8)).toBe(false);
  });

  it('siempre sirve una bandeja con solución, que nunca se cae por el camino', () => {
    const r = reglas('dificil');
    for (let k = 1; k <= 30; k++) {
      const piezas = servirBandeja(r.objetos, r.limite, semilla(k));
      expect(piezas).toHaveLength(r.objetos);
      const pesos = piezas.map((p) => p.peso);
      const ranuras = resolverBandeja(pesos, r.limite)!;
      expect(ranuras).toHaveLength(r.objetos);
      expect(new Set(ranuras).size).toBe(ranuras.length);
      const puestas = ranuras.map((ranura, i) => ({ ranura, peso: pesos[i] }));
      puestas.forEach((_, i) => expect(seCae(puestas.slice(0, i + 1), r.limite)).toBe(false));
      expect(torque(puestas)).toBe(0);
    }
  });

  it('sigue resolviendo desde una bandeja a medio servir', () => {
    expect(resolverBandeja([3], 5, [{ ranura: 1, peso: 1 }])).toBeNull();
    expect(resolverBandeja([1, 1], 5, [{ ranura: 3, peso: 1 }])).toEqual([-3]);
  });
});

describe('la cena: el candelabro', () => {
  it('tocar una vela cambia esa y sus dos vecinas, también en el borde del anillo', () => {
    expect(tocarVela([true, true, true, true, true], 0)).toEqual([false, false, true, true, false]);
  });

  it('prepara candelabros que se pueden prender y necesitan varios toques', () => {
    const r = reglas('dificil');
    for (let k = 1; k <= 15; k++) {
      const estado = prepararVelas(r.velas, r.minimo, semilla(k));
      expect(estado).toHaveLength(r.velas);
      const s = solucionVelas(estado)!;
      expect(s.length).toBeGreaterThanOrEqual(r.minimo);
      expect(s.reduce(tocarVela, estado).every(Boolean)).toBe(true);
    }
  });

  it('con 8 velas cualquier estado tiene solución (por eso la brisa nunca la deja atascada)', () => {
    for (let m = 0; m < 256; m++) {
      const estado = Array.from({ length: 8 }, (_, i) => !!(m & (1 << i)));
      expect(solucionVelas(estado)).not.toBeNull();
    }
  });
});

describe('la cena: la salsa', () => {
  it('cada dibujo se puede hacer de un solo trazo', () => {
    for (const f of Object.values(FIGURAS)) {
      expect([0, 2]).toContain(extremos(f).length);
      const camino = caminoSalsa(f)!;
      expect(camino).toHaveLength(f.aristas.length + 1);
      const pintadas = new Set<string>();
      for (let i = 1; i < camino.length; i++) {
        expect(puedePintar(f, pintadas, camino[i - 1], camino[i])).toBe(true);
        pintadas.add(claveArista(camino[i - 1], camino[i]));
      }
      expect(pintadas.size).toBe(f.aristas.length);
    }
  });

  it('los difíciles obligan a empezar en una esquina', () => {
    for (const nombre of reglas('dificil').figuras) expect(extremos(FIGURAS[nombre])).toHaveLength(2);
  });

  it('no se puede pintar dos veces la misma línea ni una que no existe', () => {
    const f = FIGURAS.corazon;
    const pintadas = new Set([claveArista(0, 1)]);
    expect(puedePintar(f, pintadas, 1, 0)).toBe(false);
    expect(puedePintar(f, pintadas, 1, 4)).toBe(false);
    expect(puedePintar(f, pintadas, 1, 2)).toBe(true);
  });
});

describe('la cena: la servilleta', () => {
  it('doblar a la mitad deja la mitad que no se levanta', () => {
    expect(doblar(ENTERA, 'izq')).toEqual({ x0: 2, x1: 4, y0: 0, y1: 4 });
    expect(doblar(doblar(ENTERA, 'aba'), 'der')).toEqual({ x0: 0, x1: 2, y0: 0, y1: 2 });
  });

  it('un golpe con dos dobleces deja cuatro agujeros en espejo', () => {
    // Doblada a la derecha y hacia abajo queda el cuadrante de abajo a la derecha; se golpea su esquina.
    const agujeros = desdoblar(['izq', 'arr'], [{ x: 3, y: 3 }]);
    expect(patron(agujeros)).toBe(patron([{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 0, y: 3 }, { x: 3, y: 3 }]));
    // Dos veces por el mismo lado: cuatro en fila.
    expect(patron(desdoblar(['izq', 'izq'], [{ x: 3, y: 1 }]))).toBe(patron([0, 1, 2, 3].map((x) => ({ x, y: 1 }))));
  });

  it('las cuatro opciones son distintas y solo una es la buena', () => {
    for (let k = 1; k <= 40; k++) {
      const agujeros = 1 + (k % 2);
      const s = prepararServilleta(agujeros, semilla(k));
      expect(s.opciones).toHaveLength(4);
      expect(new Set(s.opciones).size).toBe(4);
      expect(s.opciones[s.correcta]).toBe(patron(desdoblar(s.dobleces, s.golpes)));
      expect(s.golpes).toHaveLength(agujeros);
      s.opciones.forEach((o) => leerPatron(o).forEach((p) => expect(p.x >= 0 && p.x < 4 && p.y >= 0 && p.y < 4).toBe(true)));
    }
  });
});
