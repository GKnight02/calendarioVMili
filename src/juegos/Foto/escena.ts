/**
 * Foto en un parpadeo: una escena que se mira unos segundos y luego desaparece.
 * Cada objeto es un sprite puesto en (x, y) en % del escenario (centro de su base), y puede
 * aparecer, irse, moverse o cambiar de sprite (la vela que se apaga) en segundos desde el inicio.
 */
export type Objeto = {
  sprite: string;
  x: number;
  y: number;
  /** Letra de la paleta que reemplaza a R (fresa): el color de la toalla, el frasco o la mariposa. */
  tono?: string;
  /** Tamaño doble. */
  grande?: boolean;
  /** Se mece suave (mariposas, llamas). */
  flota?: boolean;
  aparece?: number;
  se_va?: number;
  mueve?: { x: number; y: number; desde: number; dura: number };
  cambia?: { sprite: string; en: number };
};

export type Pregunta = {
  texto: string;
  opciones: string[];
  /** Letras de la paleta, una por opción: las opciones se muestran como muestras de color. */
  colores?: string[];
};

export type Escena = { segundos: number; objetos: Objeto[]; preguntas: Pregunta[] };

export type EstadoObjeto = { x: number; y: number; visible: boolean; sprite: string; voltea: boolean; moviendo: boolean };

/** Cómo está un objeto a los `t` segundos. */
export function estadoEn(o: Objeto, t: number): EstadoObjeto {
  let x = o.x;
  let y = o.y;
  let moviendo = false;
  if (o.mueve) {
    const p = Math.min(1, Math.max(0, (t - o.mueve.desde) / Math.max(0.1, o.mueve.dura)));
    x = o.x + (o.mueve.x - o.x) * p;
    y = o.y + (o.mueve.y - o.y) * p;
    moviendo = p > 0 && p < 1;
  }
  const visible = t >= (o.aparece ?? 0) && (o.se_va === undefined || t < o.se_va);
  const sprite = o.cambia && t >= o.cambia.en ? o.cambia.sprite : o.sprite;
  return { x, y, visible, sprite, voltea: !!o.mueve && o.mueve.x < o.x, moviendo };
}

/** Las respuestas de una escena, en orden, como las espera el servidor. */
export function respuestaDe(elegidas: string[]): string {
  return elegidas.join(' / ');
}

/** Lo que se manda: las escenas ya aprobadas, la actual y vacías las que faltan (una parte por escena). */
export function envioDe(total: number, aprobadas: string[], actual: string): string {
  return Array.from({ length: total }, (_, i) => (i < aprobadas.length ? aprobadas[i] : i === aprobadas.length ? actual : '')).join('|');
}

/** Segundos de mirada según la dificultad: en fácil y media, un poco más. */
export function segundosDe(escena: Escena, dificultad: string): number {
  return dificultad === 'dificil' ? escena.segundos : dificultad === 'medio' ? escena.segundos + 2 : escena.segundos + 4;
}
