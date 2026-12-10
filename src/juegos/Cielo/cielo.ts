/**
 * Cielo de cinco estrellas: la lógica pura de cada parte (sin React), para poder probarla.
 * Las cinco partes: luces que cantan (simon), luna en el punto, une los puntos, linterna y el brindis.
 */
import type { Dificultad } from '../ambientes';

export const PARTES = 5;
export const NOMBRES_PARTE = ['Luces que cantan', 'Luna en el punto', 'Une los puntos', 'Linterna', 'El brindis'];
/** Cuántos pads tiene la parte 1. */
export const PADS = 4;

export type Azar = () => number;
export type Punto = { x: number; y: number };

const por = <T>(nivel: Dificultad, v: [T, T, T]): T => v[nivel === 'facil' ? 0 : nivel === 'medio' ? 1 : 2];

export type Reglas = {
  /** Parte 1: cuántas luces tiene que repetir. */
  largo: number;
  /** Parte 2: ancho de la zona dorada en cada acierto (de 0 a 1 de la barra) y cuántos ciclos por segundo da la luna. */
  zonas: number[];
  ciclos: number;
  /** Parte 3: cuántas estrellas numeradas y de cuánto tiempo (s) se dispone. */
  puntos: number;
  segundos: number;
  /** Parte 4: radio de la luz (de 0 a 1 del ancho del cielo) y cuántas estrellas esconde. */
  radio: number;
  escondidas: number;
  /** Parte 5: el latido dura `periodo` ms, se perdona `tolerancia` ms a cada lado y hay que juntar `racha` seguidos. */
  periodo: number;
  tolerancia: number;
  racha: number;
};

/** Las reglas salen de la dificultad (el día 24 es difícil). */
export function reglas(nivel: Dificultad): Reglas {
  return {
    largo: por(nivel, [4, 5, 6]),
    zonas: por(nivel, [[0.3, 0.24, 0.18], [0.24, 0.18, 0.14], [0.2, 0.15, 0.11]]),
    ciclos: por(nivel, [0.55, 0.7, 0.85]),
    puntos: por(nivel, [5, 6, 7]),
    segundos: por(nivel, [16, 13, 11]),
    radio: por(nivel, [0.2, 0.17, 0.15]),
    escondidas: 5,
    periodo: por(nivel, [1000, 900, 800]),
    tolerancia: por(nivel, [190, 160, 130]),
    racha: 5,
  };
}

/** Parte 1: una secuencia de pads al azar. */
export function crearSecuencia(largo: number, azar: Azar): number[] {
  return Array.from({ length: largo }, () => Math.floor(azar() * PADS));
}

/** Parte 2: la luna va y viene (onda triangular de 0 a 1). `t` en ms, `ciclos` por segundo. */
export function posicionLuna(t: number, ciclos: number): number {
  const fase = (((t / 1000) * ciclos) % 1 + 1) % 1;
  return fase < 0.5 ? fase * 2 : 2 - fase * 2;
}

/** La zona dorada de ancho `ancho` queda entera dentro de la barra: devuelve su centro. */
export function centroZona(ancho: number, azar: Azar): number {
  return ancho / 2 + azar() * (1 - ancho);
}

export function enZona(pos: number, centro: number, ancho: number): boolean {
  return Math.abs(pos - centro) <= ancho / 2;
}

/** Acertar suma uno; fallar quita uno (sin bajar de cero). */
export function rachaLuna(actual: number, acierto: boolean): number {
  return acierto ? actual + 1 : Math.max(0, actual - 1);
}

/** Parte 3: `n` estrellas en una cuadrícula de 4x5 (una por casilla, con un poco de holgura), numeradas al azar. */
export function colocarPuntos(n: number, azar: Azar): Punto[] {
  const celdas = Array.from({ length: 20 }, (_, i) => i);
  for (let i = celdas.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [celdas[i], celdas[j]] = [celdas[j], celdas[i]];
  }
  return celdas.slice(0, n).map((c) => ({
    x: ((c % 4) + 0.25 + azar() * 0.5) / 4,
    y: (Math.floor(c / 4) + 0.25 + azar() * 0.5) / 5,
  }));
}

export function distancia(a: Punto, b: Punto): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Parte 4: `n` estrellas escondidas, separadas entre sí por lo menos `separacion` y lejos de los bordes. */
export function esconder(n: number, separacion: number, azar: Azar): Punto[] {
  const salida: Punto[] = [];
  for (let intento = 0; salida.length < n && intento < 500; intento++) {
    const p = { x: 0.08 + azar() * 0.84, y: 0.08 + azar() * 0.84 };
    if (salida.every((q) => distancia(p, q) >= separacion)) salida.push(p);
  }
  return salida;
}

/** Una estrella escondida se ve cuando la luz la alcanza. */
export function iluminada(luz: Punto, estrella: Punto, radio: number): boolean {
  return distancia(luz, estrella) <= radio;
}

/** Cuánto falta (ms) para el latido más cercano; sirve para juzgar el toque. */
export function errorLatido(t: number, periodo: number): number {
  const resto = ((t % periodo) + periodo) % periodo;
  return Math.min(resto, periodo - resto);
}

/** Número del latido más cercano a `t` (para no contar dos veces el mismo). */
export function numeroLatido(t: number, periodo: number): number {
  return Math.round(t / periodo);
}

/** Acertar suma uno; fallar quita dos (sin bajar de cero): se perdona un tropiezo, no un descontrol. */
export function rachaBrindis(actual: number, acierto: boolean): number {
  return acierto ? actual + 1 : Math.max(0, actual - 2);
}
