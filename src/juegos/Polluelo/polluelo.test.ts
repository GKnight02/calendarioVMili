import { describe, expect, it } from 'vitest';
import { decidir } from './bot';
import { PASO_SIM, construirNivel, crearPollo, llegoAMama, paso, posMovil, puestoActual, SUELO_Y, T, type Nivel } from './nivel';

/** Juega el nivel entero con el jugador automático: devuelve cuánto tardó y cuántas veces cayó. */
function jugar(n: Nivel, coyote = 0.09) {
  const par = { coyote };
  let ultimo = 0;
  let p = crearPollo(n.puestos[0]);
  let t = 0;
  let caidas = 0;
  const memoria = { saltando: false };
  let saltoAntes = false;
  for (let i = 0; i < 60 * 400; i++) {
    const e = decidir(p, n, t, par, memoria);
    const ev = paso(p, { ...e, saltoNuevo: e.salto && !saltoAntes }, n, t, PASO_SIM, par);
    saltoAntes = e.salto;
    t += PASO_SIM;
    ultimo = puestoActual(n, p.x, ultimo);
    if (ev.includes('cae')) {
      caidas++;
      p = crearPollo(n.puestos[ultimo]);
    }
    if (llegoAMama(p, n)) return { llego: true, segundos: t, caidas };
  }
  return { llego: false, segundos: t, caidas };
}

describe('polluelo: el nivel', () => {
  const n = construirNivel();

  it('los puestos están sobre el césped y la gallina también', () => {
    const sobreSuelo = (x: number) => n.suelo.some((r) => x >= r.x + 4 && x <= r.x + r.w - 4 && r.y === SUELO_Y);
    for (const x of n.puestos) expect(sobreSuelo(x), `puesto en ${x}`).toBe(true);
    expect(sobreSuelo(n.gallina)).toBe(true);
    expect(n.largo).toBeGreaterThan(900);
  });

  it('hay zanjas, cajas, tablones y plataformas móviles', () => {
    expect(n.suelo.length).toBeGreaterThanOrEqual(10);
    expect(n.cajas.length).toBeGreaterThan(4);
    expect(n.tablones.length).toBeGreaterThan(3);
    expect(n.moviles.length).toBe(2);
    expect(n.semillas.length).toBeGreaterThan(25);
  });

  it('ninguna zanja es más ancha de lo que se puede saltar sin ayuda (4 baldosas) salvo las que tienen apoyo', () => {
    const tramos = [...n.suelo].sort((a, b) => a.x - b.x);
    for (let i = 1; i < tramos.length; i++) {
      const ancho = tramos[i].x - (tramos[i - 1].x + tramos[i - 1].w);
      if (ancho <= 4 * T) continue;
      const apoyo =
        n.tablones.some((r) => r.x >= tramos[i - 1].x + tramos[i - 1].w - T && r.x <= tramos[i].x) ||
        n.moviles.some((m) => m.x >= tramos[i - 1].x + tramos[i - 1].w - 2 * T && m.x <= tramos[i].x);
      expect(apoyo, `zanja de ${ancho}px sin apoyo en ${tramos[i - 1].x + tramos[i - 1].w}`).toBe(true);
    }
  });

  it('se puede llegar a mamá: el jugador automático lo logra, sin caerse, en un tiempo razonable', () => {
    const r = jugar(n);
    expect(r.llego, 'llegó').toBe(true);
    expect(r.caidas, 'caídas').toBe(0);
    // Caminando sin parar son ~20 s; una persona tarda el doble o más. Ni muy corto ni muy largo.
    expect(r.segundos).toBeGreaterThan(20);
    expect(r.segundos).toBeLessThan(75);
  });

  it('también se puede con menos gracia (coyote corto) y plataformas más lentas', () => {
    const r = jugar(construirNivel(1.15), 0.06);
    expect(r.llego).toBe(true);
  });
});

describe('polluelo: carretas móviles', () => {
  const n = construirNivel();
  const par = { coyote: 0.09 };
  const sinEntrada = { izq: false, der: false, salto: false, saltoNuevo: false };

  it('lleva consigo al polluelo que está encima, sin que se resbale ni se hunda', () => {
    const m = n.moviles[0];
    let t = m.periodo * 0.2; // a mitad de camino, sobre la zanja
    const q = posMovil(m, t);
    const p = crearPollo(q.x + m.w / 2);
    p.y = m.y - 2;
    let sobre = 0;
    const x0 = p.x;
    for (let i = 0; i < 60 * 3; i++) {
      paso(p, sinEntrada, n, t, PASO_SIM, par);
      t += PASO_SIM;
      if (p.sobre === 0 || p.sobre === 1) sobre++;
      expect(p.y).toBeLessThan(m.y + 0.5);
    }
    expect(sobre).toBeGreaterThan(60 * 3 - 10);
    expect(Math.abs(p.x - x0)).toBeGreaterThan(5);
  });

  it('si salta desde la carreta conserva su impulso', () => {
    const m = n.moviles[0];
    let t = m.periodo * 0.2; // la carreta va hacia la derecha, sobre la zanja
    const p = crearPollo(posMovil(m, t).x + m.w / 2);
    p.y = m.y;
    for (let i = 0; i < 20; i++, t += PASO_SIM) paso(p, sinEntrada, n, t, PASO_SIM, par);
    expect(p.sobre).toBeGreaterThanOrEqual(0);
    paso(p, { ...sinEntrada, salto: true, saltoNuevo: true }, n, t, PASO_SIM, par);
    expect(p.vx).toBeGreaterThan(5);
  });
});
