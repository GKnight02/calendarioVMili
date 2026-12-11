/**
 * La peluchera: la lógica pura del juego (sin React), para poder probarla.
 * Una cinta lleva los peluches hacia la salida, acelerando y frenando; la garra baja, aprieta, sube y los lleva a ella.
 * Las medidas van en "unidades" de la vitrina: 0 es el borde izquierdo y 100 el derecho.
 */
import { por, type Dificultad } from '../ambientes';

export type Azar = () => number;

/** Los peluches del pedido, en orden. El dorado no se pide: es un premio extra. */
export const TIPOS = ['osito', 'conejo', 'gato', 'pato'] as const;
export const DORADO = 'osito_dorado';
export type Tipo = (typeof TIPOS)[number] | typeof DORADO;

export const NOMBRES: Record<string, string> = {
  osito: 'Osito',
  conejo: 'Conejito',
  gato: 'Gatito',
  pato: 'Patito',
  [DORADO]: 'Osito dorado',
};

/** Ancho de un peluche, la cinta (que da la vuelta por fuera de la vitrina) y dónde queda la salida. */
export const ANCHO = 13;
export const MIN = -10;
export const MAX = 110;
export const LARGO = MAX - MIN;
export const RANURAS = 7;
export const POZO = 9;
/** Hasta dónde puede ir la garra al jugar y dónde espera al empezar. */
export const GARRA_MIN = 22;
export const GARRA_MAX = 94;
export const GARRA_INICIO = 58;

type Config = { pedido?: number; intentos?: number };

export type Reglas = {
  /** Cuántos peluches hay que sacar en total (de 3 a 12; se reparten por igual entre los cuatro tipos). */
  pedido: number;
  /** Cuántas veces se puede bajar la garra. */
  intentos: number;
  /** Intentos que regala el osito dorado. */
  extra: number;
  /** Velocidad media de la cinta (unidades por segundo) y cada cuántos ms completa un ciclo de acelerar y frenar. */
  banda: number;
  ola: number;
  /** Hasta qué distancia de su centro la garra lo agarra firme y hasta cuál lo agarra flojo. */
  firme: number;
  flojo: number;
  /** Cuánto dura el "¡se resbala!" en el que se puede apretar (ms). */
  ventana: number;
};

const entre = (n: number, a: number, b: number) => Math.max(a, Math.min(b, Math.round(n)));

/** Las reglas salen de la dificultad (el día 14 es media); la config puede ajustar pedido e intentos. */
export function reglas(nivel: Dificultad, config: Config = {}): Reglas {
  const pedido = entre(config.pedido ?? 8, 3, 12);
  return {
    pedido,
    intentos: entre(config.intentos ?? por(nivel, [18, 15, 13]), pedido + 2, 24),
    extra: 2,
    banda: por(nivel, [4.5, 5.5, 7]),
    ola: por(nivel, [9000, 7500, 6000]),
    firme: por(nivel, [3.8, 3.1, 2.4]),
    flojo: por(nivel, [6.4, 5.8, 5.0]),
    ventana: por(nivel, [1100, 850, 650]),
  };
}

/** Los peluches que se piden en esta partida, en el orden en que se muestran (osito, conejito, gatito, patito, osito...). */
export const pedidoDe = (r: Reglas): Tipo[] => Array.from({ length: r.pedido }, (_, i) => TIPOS[i % TIPOS.length]);

/** Lo que aún falta del pedido: cada peluche entregado tacha uno de su tipo. */
export function faltanDe(pedido: readonly string[], entregados: readonly string[]): string[] {
  const resto = [...pedido];
  for (const t of entregados) {
    const i = resto.indexOf(t);
    if (i >= 0) resto.splice(i, 1);
  }
  return resto;
}

/** Mantiene una posición dentro de la cinta: lo que sale por un lado entra por el otro, fuera de la vista. */
export function envolver(x: number): number {
  return ((((x - MIN) % LARGO) + LARGO) % LARGO) + MIN;
}

/** ¿Se ve (aunque sea un pedazo) un peluche con su centro en `x`? */
export const enVista = (x: number) => x > -ANCHO / 2 && x < 100 + ANCHO / 2;

/**
 * Velocidad de la cinta con signo (negativa: hacia la salida, a la izquierda). Nunca se detiene ni da marcha atrás,
 * así todos los peluches terminan pasando por la vitrina; solo acelera y frena, y acelera un poco con cada entrega.
 */
export const velocidad = (r: Reglas, ms: number, entregados: number): number =>
  -r.banda * (1 + 0.08 * entregados) * (1 + 0.6 * Math.sin((2 * Math.PI * ms) / r.ola));

/** Mientras la garra baja la cinta casi se detiene, pero no del todo: hay que anticiparse un poco. */
export const FRENO = 0.35;

export type Agarre = { id: number; firme: boolean };

/** Qué agarra la garra al cerrarse en `x`: el peluche más cercano, firme si cae casi al centro, flojo si apenas lo roza. */
export function agarre(x: number, peluches: { id: number; x: number }[], r: Reglas): Agarre | null {
  let mejor: { id: number; d: number } | null = null;
  for (const p of peluches) {
    const d = Math.abs(p.x - x);
    if (!mejor || d < mejor.d) mejor = { id: p.id, d };
  }
  if (!mejor || mejor.d > r.flojo) return null;
  return { id: mejor.id, firme: mejor.d <= r.firme };
}

export type Entrega = 'pedido' | 'dorado' | 'otro';

/** Qué pasa cuando un peluche cae por la salida: cuenta para el pedido, regala intentos o no era el que faltaba. */
export function entrega(tipo: string, faltan: readonly string[]): Entrega {
  if (tipo === DORADO) return 'dorado';
  return faltan.includes(tipo) ? 'pedido' : 'otro';
}

/** Tipos iniciales de las ranuras: siempre hay de todos los tipos que se piden, y el resto al azar. */
export function tiposIniciales(r: Reglas, azar: Azar): Tipo[] {
  const lista: Tipo[] = [...new Set(pedidoDe(r))];
  while (lista.length < RANURAS) lista.push(TIPOS[Math.floor(azar() * TIPOS.length)]);
  // Barajar (Fisher-Yates) para que no salgan siempre en el mismo orden.
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

/** Posición de cada ranura al empezar: repartidas a lo largo de toda la cinta. */
export const baseDe = (ranura: number): number => MIN + (ranura * LARGO) / RANURAS;

/**
 * Qué peluche entra a la cinta cuando una ranura vuelve a la vista. Primero se repone lo que falta en la cinta
 * (así el pedido nunca queda imposible); después, de vez en cuando, un osito dorado; si no, uno cualquiera.
 */
export function nuevoTipo(faltan: readonly string[], enJuego: readonly string[], azar: Azar): Tipo {
  const sinCinta = faltan.filter((t) => !enJuego.includes(t)) as Tipo[];
  if (sinCinta.length) return sinCinta[Math.floor(azar() * sinCinta.length)];
  if (!enJuego.includes(DORADO) && azar() < 0.22) return DORADO;
  return TIPOS[Math.floor(azar() * TIPOS.length)];
}
