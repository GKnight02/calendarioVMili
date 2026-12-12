/**
 * Escapada a la cocina, sin React: se prueba en tests.
 * El caballero cruza el pasillo de puntitas mientras el perrito duerme. Si se mueve cuando
 * el perrito está despierto, lo descubren y vuelve al último punto seguro (el último antojo).
 * Las unidades del mundo son "u": el pasillo mide 90 u de alto.
 */
import { aleatorio } from '../azar';

export type Perro = 'dormido' | 'inquieto' | 'despierto';
export type Dificultad = 'facil' | 'medio' | 'dificil';

export type Reglas = {
  /** u por segundo al caminar. */
  velocidad: number;
  /** Segundos que duerme (entre mínimo y máximo). */
  dormido: [number, number];
  /** Segundos de aviso antes de abrir los ojos (se le mueve la oreja). */
  aviso: number;
  /** Segundos con los ojos abiertos. */
  despierto: [number, number];
  /** Probabilidad de que el aviso sea falsa alarma y siga durmiendo. */
  engano: number;
  /** Margen para reaccionar cuando abre los ojos. */
  gracia: number;
};

export function reglas(dificultad: Dificultad): Reglas {
  const todas: Record<Dificultad, Reglas> = {
    facil: { velocidad: 26, dormido: [2.6, 5], aviso: 1.1, despierto: [1.2, 2], engano: 0.15, gracia: 0.25 },
    medio: { velocidad: 24, dormido: [1.8, 4.2], aviso: 0.75, despierto: [1.5, 2.6], engano: 0.3, gracia: 0.15 },
    dificil: { velocidad: 22, dormido: [1.4, 3.4], aviso: 0.55, despierto: [1.8, 3], engano: 0.4, gracia: 0.08 },
  };
  return todas[dificultad];
}

export type Antojo = { x: number; sprite: string };

export type Nivel = {
  largo: number;
  inicio: number;
  /** Donde está la refri: llegar ahí (con todos los antojos) es ganar. */
  refri: number;
  /** Donde duerme el perrito, junto a la cocina. */
  perro: number;
  antojos: Antojo[];
  /** Tablas que crujen: dónde empieza cada una. Miden ANCHO_TABLA. */
  crujidos: number[];
};

export const ANCHO_TABLA = 14;
export const LLEGADA = 34; // u antes de la refri en que ya se alcanza la manija

/** Arma el pasillo: antojos repartidos y tablas que crujen entre ellos (siempre las mismas para esa semilla). */
export function armarNivel(largo: number, antojos: string[], semilla = 18): Nivel {
  const azar = aleatorio(semilla);
  const inicio = 24;
  const refri = largo - 24;
  const perro = largo - 92;
  const tramo = (perro - 40 - inicio) / (antojos.length + 0.5);
  const lista = antojos.map((sprite, i) => ({ sprite, x: Math.round(inicio + tramo * (i + 1) + (azar() - 0.5) * tramo * 0.3) }));
  // Dos o tres tablas por tramo, lejos de los antojos (ahí se para a recoger).
  const crujidos: number[] = [];
  const puntos = [inicio, ...lista.map((a) => a.x), perro - 30];
  for (let i = 0; i < puntos.length - 1; i++) {
    const a = puntos[i] + 26;
    const b = puntos[i + 1] - 26 - ANCHO_TABLA;
    if (b <= a) continue;
    const n = 2 + (azar() < 0.5 ? 1 : 0);
    for (let k = 0; k < n; k++) crujidos.push(Math.round(a + ((b - a) * (k + 0.2 + azar() * 0.6)) / n));
  }
  return { largo, inicio, refri, perro, antojos: lista, crujidos: crujidos.sort((x, y) => x - y) };
}

export type Estado = {
  x: number;
  perro: Perro;
  /** Segundos que le quedan al perrito en su estado. */
  t: number;
  /** Segundos que lleva despierto (para el margen de reacción). */
  despiertoHace: number;
  /** Último punto seguro. */
  seguro: number;
  recogidos: number;
  /** Segundos que dura el susto (descubierta): mientras tanto no se mueve. */
  susto: number;
  llego: boolean;
  /** Veces que la descubrieron. */
  sustos: number;
};

export type Evento = 'recogido' | 'crujido' | 'atrapada' | 'vuelve' | 'perro' | 'llego';

const entre = ([a, b]: [number, number], azar: () => number) => a + (b - a) * azar();

export function estadoInicial(nivel: Nivel, r: Reglas, azar: () => number = Math.random): Estado {
  return { x: nivel.inicio, perro: 'dormido', t: entre(r.dormido, azar), despiertoHace: 0, seguro: nivel.inicio, recogidos: 0, susto: 0, llego: false, sustos: 0 };
}

export const DURACION_SUSTO = 1.4;

/** Un paso de simulación. `avanzando`: si ella está manteniendo apretado. */
export function paso(e: Estado, nivel: Nivel, r: Reglas, dt: number, avanzando: boolean, azar: () => number = Math.random): { estado: Estado; eventos: Evento[] } {
  const s = { ...e };
  const eventos: Evento[] = [];
  if (s.llego) return { estado: s, eventos };

  if (s.susto > 0) {
    s.susto -= dt;
    if (s.susto <= 0) {
      s.susto = 0;
      s.x = s.seguro;
      s.perro = 'dormido';
      s.t = entre(r.dormido, azar);
      eventos.push('vuelve', 'perro');
    }
    return { estado: s, eventos };
  }

  // El perrito
  s.t -= dt;
  if (s.perro === 'despierto') s.despiertoHace += dt;
  if (s.t <= 0) {
    if (s.perro === 'dormido') {
      s.perro = 'inquieto';
      s.t = r.aviso;
    } else if (s.perro === 'inquieto') {
      if (azar() < r.engano) {
        s.perro = 'dormido';
        s.t = entre(r.dormido, azar);
      } else {
        s.perro = 'despierto';
        s.t = entre(r.despierto, azar);
        s.despiertoHace = 0;
      }
    } else {
      s.perro = 'dormido';
      s.t = entre(r.dormido, azar);
    }
    eventos.push('perro');
  }

  if (!avanzando) return { estado: s, eventos };

  // Moverse con los ojos abiertos (pasado el margen) = descubierta.
  if (s.perro === 'despierto' && s.despiertoHace >= r.gracia) {
    s.susto = DURACION_SUSTO;
    s.sustos++;
    eventos.push('atrapada');
    return { estado: s, eventos };
  }

  const antes = s.x;
  s.x = Math.min(nivel.refri - LLEGADA, s.x + r.velocidad * dt);
  // Una tabla que cruje despierta a medias al perrito (si dormía).
  if (nivel.crujidos.some((c) => antes < c && s.x >= c)) {
    eventos.push('crujido');
    if (s.perro === 'dormido') {
      s.perro = 'inquieto';
      s.t = r.aviso;
      eventos.push('perro');
    }
  }
  const sig = nivel.antojos[s.recogidos];
  if (sig && s.x >= sig.x) {
    s.recogidos++;
    s.seguro = sig.x;
    eventos.push('recogido');
  }
  if (s.x >= nivel.refri - LLEGADA && s.recogidos === nivel.antojos.length) {
    s.llego = true;
    eventos.push('llego');
  }
  return { estado: s, eventos };
}
