import { describe, expect, it } from 'vitest';
import { aleatorio } from '../azar';
import { ANCHO_TABLA, armarNivel, DURACION_SUSTO, estadoInicial, LLEGADA, paso, reglas, type Estado, type Nivel, type Reglas } from './escapada';

const ANTOJOS = ['chocolate', 'palomitas', 'pizza'];
const DT = 1 / 60;

/** Juega con una regla para decidir si camina en cada cuadro. Devuelve el estado final y los segundos. */
function jugar(nivel: Nivel, r: Reglas, semilla: number, decide: (e: Estado) => boolean, limite = 600) {
  const azar = aleatorio(semilla);
  let e = estadoInicial(nivel, r, azar);
  let t = 0;
  while (!e.llego && t < limite) {
    e = paso(e, nivel, r, DT, decide(e), azar).estado;
    t += DT;
  }
  return { e, t };
}

describe('escapada a la cocina', () => {
  it('el pasillo pone los antojos en orden y las tablas lejos de ellos', () => {
    const n = armarNivel(720, ANTOJOS);
    expect(n.antojos.map((a) => a.sprite)).toEqual(ANTOJOS);
    const xs = n.antojos.map((a) => a.x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    expect(xs[0]).toBeGreaterThan(n.inicio);
    expect(xs[xs.length - 1]).toBeLessThan(n.perro);
    expect(n.crujidos.length).toBeGreaterThanOrEqual(6);
    for (const c of n.crujidos) for (const x of xs) expect(Math.abs(c + ANCHO_TABLA / 2 - x)).toBeGreaterThan(20);
    expect(armarNivel(720, ANTOJOS)).toEqual(n);
  });

  for (const nivel of ['facil', 'medio', 'dificil'] as const) {
    it(`en ${nivel}, caminar solo cuando duerme llega sin que la descubran`, () => {
      const r = reglas(nivel);
      const n = armarNivel(720, ANTOJOS);
      for (let semilla = 1; semilla <= 8; semilla++) {
        const { e, t } = jugar(n, r, semilla, (s) => s.perro === 'dormido');
        expect(e.llego, `semilla ${semilla}`).toBe(true);
        expect(e.sustos).toBe(0);
        expect(e.recogidos).toBe(3);
        expect(t).toBeLessThan(240);
        expect(t).toBeGreaterThan(720 / r.velocidad);
      }
    });
  }

  it('caminar sin mirar al perrito termina en susto y vuelve al último antojo', () => {
    const r = reglas('medio');
    const n = armarNivel(720, ANTOJOS);
    const azar = aleatorio(3);
    let e = estadoInicial(n, r, azar);
    let visto = false;
    for (let k = 0; k < 60 * 120 && !visto; k++) {
      const { estado, eventos } = paso(e, n, r, DT, true, azar);
      if (eventos.includes('atrapada')) {
        visto = true;
        expect(estado.perro).toBe('despierto');
        const seguro = estado.seguro;
        let s = estado;
        // durante el susto no avanza aunque siga apretando
        for (let i = 0; i < Math.ceil(DURACION_SUSTO / DT) + 2; i++) s = paso(s, n, r, DT, true, azar).estado;
        expect(s.x).toBeLessThanOrEqual(seguro + r.velocidad * DT * 3);
        expect(s.perro).not.toBe('despierto');
      }
      e = estado;
    }
    expect(visto).toBe(true);
  });

  it('pisar una tabla que cruje mientras duerme lo pone inquieto', () => {
    const r = reglas('medio');
    const n = armarNivel(720, ANTOJOS);
    const e: Estado = { ...estadoInicial(n, r, () => 0.99), x: n.crujidos[0] - 0.1, t: 50 };
    const { estado, eventos } = paso(e, n, r, DT, true, () => 0.5);
    expect(eventos).toContain('crujido');
    expect(estado.perro).toBe('inquieto');
    expect(estado.t).toBeCloseTo(r.aviso);
  });

  it('no se gana sin llegar a la refri, y se para en la manija', () => {
    const r = reglas('facil');
    const n = armarNivel(400, ANTOJOS);
    const { e } = jugar(n, r, 2, (s) => s.perro === 'dormido');
    expect(e.llego).toBe(true);
    expect(e.x).toBe(n.refri - LLEGADA);
  });
});
