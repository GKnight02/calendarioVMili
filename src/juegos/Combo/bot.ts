/**
 * Una jugadora automática para el Combo de cine: la usan las pruebas (¿se puede ganar?) y el e2e.
 * Prueba cada intercambio posible en un tablero de ensayo y se queda con el que más piezas del pedido saca.
 */
import { aleatorio } from '../azar';
import { PIEZAS, intercambio, jugadas, resolver, type Celda, type Pedido } from './tablero';

/** Cuántas piezas de cada tipo faltan para cumplir el pedido (0 si ya no hacen falta). */
export function faltan(pedidos: Pedido[], llevamos: number[]): number[] {
  const f = PIEZAS.map(() => 0);
  for (const p of pedidos) f[p.tipo] = Math.max(0, p.cantidad - llevamos[p.tipo]);
  return f;
}

export function mejorJugada(celdas: readonly Celda[], falta: number[], tipos: number): [number, number] | null {
  let mejor: [number, number] | null = null;
  let puntos = -1;
  for (const [a, b] of jugadas(celdas)) {
    const r = resolver(intercambio(celdas, a, b), [a, b], { n: 1_000_000 }, tipos, aleatorio(a * 49 + b + 3));
    let p = 0;
    r.cuentas.forEach((n, t) => (p += Math.min(n, falta[t]) * 3 + Math.max(0, n - falta[t]) * 0.3));
    p += r.pasos.reduce((s, x) => s + x.creadas.length, 0) * 2;
    if (p > puntos) {
      puntos = p;
      mejor = [a, b];
    }
  }
  return mejor;
}
