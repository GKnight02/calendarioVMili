import { recolorear } from '../paleta';

/**
 * Heladería (día 11). Todo 16x16 y apoyado en la fila 15, para apilar con offsets enteros:
 * el cono tiene su borde en la fila 5 y cada bola mide 10 filas (6 a 15).
 */

/** Cono de barquillo, boca arriba. */
export const cono = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '..NNNNNNNNNNNN..',
  '..NKKOKKOKKOKN..',
  '...NKOKKOKKON...',
  '...NOKKOKKOKN...',
  '....NKOKKOKN....',
  '....NOKKOKKN....',
  '.....NKOKKN.....',
  '.....NOKKON.....',
  '......NKKN......',
  '......NOKN......',
  '.......NN.......',
];

/** Bola base: R color, W brillo, B sombra. Cada sabor la recolorea. */
const bolaBase = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.....NNNNNN.....',
  '...NNRRRRRRNN...',
  '..NRRWWRRRRRRN..',
  '.NRRWWRRRRRRRRN.',
  '.NRRWRRRRRRRRRN.',
  '.NRRRRRRRRRRRRN.',
  '.NRRRRRRRRRRBBN.',
  'NNRBRRRBRRBBBBNN',
  '.NNN.NRRN.NRRNN.',
  '....NNNN..NNNN..',
];

export const bolaFresa = recolorear(bolaBase, { B: 'M' });
export const bolaVainilla = recolorear(bolaBase, { R: 'E', B: 'K' });
export const bolaChocolate = recolorear(bolaBase, { R: 'M', W: 'K', B: 'N' });
export const bolaMaracuya = recolorear(bolaBase, { R: 'Y', B: 'O' });

/** Gorro de heladero (se pone sobre el búho). */
export const gorro = [
  '................',
  '................',
  '................',
  '......NNNN......',
  '....NNWWWWNN....',
  '...NWWWWWWWWN...',
  '..NWWWWEWWWWWN..',
  '..NWWWWWWWWWWN..',
  '...NWWEWWWEWN...',
  '...NNWWWWWWNN...',
  '....NWWWWWWN....',
  '....NEEEEEEN....',
  '....NNNNNNNN....',
  '................',
  '................',
  '................',
];
