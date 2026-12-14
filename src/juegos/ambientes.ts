/**
 * Ambientes: el decorado de cada día. La config de un día elige uno con "ambiente"
 * y así dos días con el mismo juego (siete preguntas, tres acertijos) se ven distintos.
 * Si cambias un juego de día, elige aquí el ambiente que mejor le quede.
 *
 * Solo datos: los colores y fondos de cada uno están en Cabina.module.css ([data-ambiente]),
 * pensados para el juego que lo usa hoy (mercado es claro, como la sopa de letras).
 */
export type Dificultad = 'facil' | 'medio' | 'dificil';

/** Forma de la tarjeta de la pregunta. */
export type Tarjeta = 'cartel' | 'calendario' | 'felicitacion' | 'menu' | 'papel' | 'paleta' | 'pizarra' | 'expediente';

export type Ambiente = {
  /** Sprites que adornan la etiqueta y rodean al protagonista en la pantalla de título. */
  adornos: string[];
  /** Protagonista de la pantalla de título (si no, el ícono del juego). */
  icono?: string;
  /** Rótulo pequeño sobre la pregunta o nombre del personaje que habla. */
  rotulo?: string;
  /** Solo pregunta: forma de la tarjeta. */
  tarjeta?: Tarjeta;
};

export const AMBIENTES: Record<string, Ambiente> = {
  calendario: { adornos: ['bombon', 'corazon', 'estrella'], icono: 'corazon', rotulo: 'Agosto', tarjeta: 'calendario' },
  cocina: { adornos: ['crepe', 'gota', 'estrella'], rotulo: 'Búho pastelero' },
  chocolateria: { adornos: ['chocolate', 'bombon', 'ferrero'], icono: 'chocolate' },
  floreria: { adornos: ['tulipan', 'rosa', 'girasol'], icono: 'tulipan' },
  karaoke: { adornos: ['nota', 'microfono', 'estrella'], icono: 'microfono' },
  mercado: { adornos: ['jugo_fresa', 'papaya', 'crepe'], icono: 'papaya' },
  cumpleanos: { adornos: ['regalo', 'rosa', 'tulipan'], icono: 'regalo', rotulo: 'Tu cumpleaños', tarjeta: 'felicitacion' },
  album: { adornos: ['camara', 'corazon', 'estrella'], icono: 'camara' },
  polleria: { adornos: ['pollo', 'estrella', 'gota'], icono: 'pollo', rotulo: 'Menú del día', tarjeta: 'menu' },
  dulceria: { adornos: ['gomitas', 'bombon', 'chocolate'], icono: 'gomitas' },
  viaje: { adornos: ['mapa', 'estrella', 'luna'], icono: 'mapa', rotulo: 'Búho viajero' },
  carta: { adornos: ['sobre', 'corazon', 'carta'], icono: 'sobre', rotulo: 'Lo que te dije', tarjeta: 'papel' },
  pintura: { adornos: ['estrella', 'corazon', 'regalo'], icono: 'estrella', rotulo: 'Paleta', tarjeta: 'paleta' },
  pizarra: { adornos: ['crepe', 'estrella', 'nota'], icono: 'nota', rotulo: 'Verdadero o falso', tarjeta: 'pizarra' },
  jardin: { adornos: ['ferrero', 'tulipan', 'rosa'] },
  desayuno: { adornos: ['crepe', 'jugo_fresa', 'estrella'], icono: 'crepe', rotulo: 'Búho cocinero' },
  pizzeria: { adornos: ['pizza', 'ing_pepperoni', 'ing_albahaca'], icono: 'pizza', rotulo: 'Búho pizzero' },
  hamburgueseria: { adornos: ['hamburguesa', 'estrella', 'gota'], icono: 'hamburguesa' },
  granja: { adornos: ['polluelo', 'girasol', 'estrella'], icono: 'polluelo' },
  heladeria: { adornos: ['helado', 'gota', 'estrella'], icono: 'helado' },
  cine: { adornos: ['pelicula', 'estrella', 'corazon'], icono: 'pelicula' },
  boveda: { adornos: ['candado', 'corazon', 'sobre'] },
  recuerdos: { adornos: ['camara', 'corazon', 'sobre'], icono: 'camara' },
  raspadita: { adornos: ['estrella', 'vale', 'corazon'] },
  perfil: { adornos: ['hamburguesa', 'estrella', 'nota'], icono: 'buho', rotulo: 'Expediente', tarjeta: 'expediente' },
  feria: { adornos: ['estrella', 'gomitas', 'regalo'], icono: 'ruleta' },
  girasol: { adornos: ['girasol', 'corazon', 'estrella'], icono: 'girasol' },
  detective: { adornos: ['estrella', 'postre', 'corazon'] },
  peluchera: { adornos: ['osito', 'estrella', 'corazon'], icono: 'osito', rotulo: 'Peluchera' },
  estrellas: { adornos: ['girasol', 'estrella', 'luna'], icono: 'girasol', rotulo: 'Búho sabio' },
  cuaderno: { adornos: ['girasol', 'ferrero', 'crepe'], icono: 'lapiz' },
  medianoche: { adornos: ['chocolate', 'palomitas', 'pizza'], icono: 'luna' },
  spa: { adornos: ['vela', 'toalla', 'mariposa'], icono: 'camara' },
  cena: { adornos: ['vela', 'copa', 'pan'], icono: 'cena' },
};

export function ambienteDe(nombre: unknown): (Ambiente & { nombre: string }) | null {
  return typeof nombre === 'string' && AMBIENTES[nombre] ? { ...AMBIENTES[nombre], nombre } : null;
}

/** La misma regla que el servidor: 1–10 fácil, 11–20 media, 21–25 difícil; la config puede forzarla. */
export function dificultadDe(config: { dificultad?: unknown } | null | undefined, dia: number): Dificultad {
  const d = config?.dificultad;
  if (d === 'facil' || d === 'medio' || d === 'dificil') return d;
  return dia <= 10 ? 'facil' : dia <= 20 ? 'medio' : 'dificil';
}

export const NOMBRES_DIFICULTAD: Record<Dificultad, string> = { facil: 'Fácil', medio: 'Media', dificil: 'Difícil' };

/** Elige un valor según la dificultad: por(nivel, [fácil, media, difícil]). */
export function por<T>(nivel: Dificultad, valores: [T, T, T]): T {
  return valores[nivel === 'facil' ? 0 : nivel === 'medio' ? 1 : 2];
}
