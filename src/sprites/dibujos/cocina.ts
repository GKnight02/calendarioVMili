import { recolorear } from '../paleta';

/**
 * Cocina (días 12 y 20). Todo 16x16.
 * Las piezas de la hamburguesa se apoyan en la fila 15 y ocupan solo sus últimas filas:
 * así se apilan con un desplazamiento entero (ver FILAS_CAPA al final).
 */

/** Sartén vista desde arriba, con el mango a la derecha (el cuerpo ocupa las columnas 0 a 12). */
export const sarten = [
  '................',
  '................',
  '...NNNNNNN......',
  '.NNAAAAAAANN....',
  '.NAAAAAAAAAN....',
  'NAAAAAAAAAAAN...',
  'NAAAAAAAAAAANMMM',
  'NAAAAAAAAAAANMMM',
  'NAAAAAAAAAAAN...',
  '.NAAAAAAAAAN....',
  '.NNAAAAAAANN....',
  '...NNNNNNN......',
  '................',
  '................',
  '................',
  '................',
];

/** Panqueque visto desde arriba, centrado sobre la sartén. W brillo, R masa. */
const tortaBase = [
  '................',
  '................',
  '................',
  '....NNNNN.......',
  '...NRRRRRN......',
  '..NRWWRRRRN.....',
  '..NRWRRRRRN.....',
  '..NRRRRRRBN.....',
  '...NRRRRRN......',
  '....NNNNN.......',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
];

export const tortaCruda = recolorear(tortaBase, { R: 'W', W: 'W', B: 'E' });
export const tortaDorada = recolorear(tortaBase, { R: 'K', W: 'Y', B: 'O' });
export const tortaQuemada = recolorear(tortaBase, { R: 'M', W: 'K', B: 'N' });

/** Panqueque de lado, para apilar en el plato (ocupa las filas 12 a 15). */
export const tortaLado = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '..NNNNNNNNNNNN..',
  '.NKKYYKKKKYKKKN.',
  '.NOOKKOOKKKOKON.',
  '..NNNNNNNNNNNN..',
];

/** Plato hondo para el desayuno. */
export const plato = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  'NNNNNNNNNNNNNNNN',
  'NWWWWWWWWWWWWWWN',
  '.NNEEEEEEEEEENN.',
];

/** Mantequilla encima de la pila. */
export const mantequilla = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '......NNNN......',
  '.....NYYYYN.....',
  '.....NYYOON.....',
  '......NNNN......',
];

/* ---------- Hamburguesa: capas de 16 de ancho, apoyadas en la fila 15 ---------- */

const vacia = '................';
const rellenar = (filas: string[]) => [...Array<string>(16 - filas.length).fill(vacia), ...filas];

export const panBase = rellenar([
  '.NNNNNNNNNNNNNN.',
  'NKKKKKKKKKKKKKKN',
  'NKKKKKKKKKKKKKKN',
  'NOOKKKKKKKKKKOON',
  '.NNNNNNNNNNNNNN.',
]);

export const panTope = rellenar([
  '....NNNNNNNN....',
  '..NNKKKKKKKKNN..',
  '.NKKWKKKKWKKKKN.',
  'NKKKKKKWKKKKKKKN',
  'NKKKWKKKKKKKWKKN',
  'NKKKKKKKKKKKKOON',
  '.NNNNNNNNNNNNNN.',
]);

export const carne = rellenar([
  '.NNNNNNNNNNNNNN.',
  'NMMMMMMMMMMMMMMN',
  'NMMNMMMMMNMMMMMN',
  '.NNNNNNNNNNNNNN.',
]);

export const queso = rellenar([
  'NYYYYYYYYYYYYYYN',
  'NYYYYYYYYYYYYYYN',
  '.NNNYYNNNNNNYYN.',
]);

export const tomate = rellenar([
  '.NNNNNNNNNNNNNN.',
  'NRRRWRRRRRWRRRRN',
  '.NNNNNNNNNNNNNN.',
]);

export const lechuga = rellenar([
  '.NNHHNNHHNNHHNN.',
  'NHHHHHHHHHHHHHHN',
  '.NNNNNNNNNNNNNN.',
]);

/** Cuántas filas de sprite ocupa cada capa (para apilar). */
export const FILAS_CAPA: Record<string, number> = {
  capa_pan_base: 5,
  capa_pan_tope: 7,
  capa_carne: 4,
  capa_queso: 3,
  capa_tomate: 3,
  capa_lechuga: 3,
};

/** Pizza con pepperoni, vista desde arriba (premio). */
export const pizza = [
  '.......NN.......',
  '....NNNKKNNN....',
  '...NKKKKKKKKN...',
  '..NKKKYYYYKOON..',
  '.NKKKRRYHYYOOON.',
  '.NKKYRROYYYYOON.',
  '.NKYYYYYYRRYYON.',
  'NKKYHYYHYRRYYOON',
  'NKKYYYYYYYYYYOON',
  '.NKYORRYHYOYYON.',
  '.NKKYRRYYRRYOON.',
  '.NKOOYYYYYYOOON.',
  '..NOOOYYYYOOON..',
  '...NOOOOOOOON...',
  '....NNNOONNN....',
  '.......NN.......',
];
