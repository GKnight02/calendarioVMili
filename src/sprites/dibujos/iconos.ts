import { conPixeles } from '../paleta';

export const buho = [
  '................',
  '..NN........NN..',
  '..NKN......NKN..',
  '..NKKNNNNNNKKN..',
  '..NKKKKKKKKKKN..',
  '.NKWWWKKKKWWWKN.',
  '.NKWNWKKKKWNWKN.',
  '.NKWWWKYYKWWWKN.',
  '.NKKKKKOOKKKKKN.',
  '.NKKEEEEEEEEKKN.',
  '.NKKEMEEEEMEKKN.',
  '.NKKEEEMMEEEKKN.',
  '..NKKEEEEEEKKN..',
  '...NKKKKKKKKN...',
  '....NYN..NYN....',
  '................',
];

export const gota = [
  '.......NN.......',
  '......NCCN......',
  '.....NCCCCN.....',
  '....NCWCCCCN....',
  '....NCWCCCCN....',
  '....NCCCCCBN....',
  '.....NCCCBN.....',
  '......NNNN......',
];

export const luna = [
  '................',
  '.....WWWWW......',
  '...WWWWEE.......',
  '..WWWWE.........',
  '.WWWWE..........',
  '.WWWE...........',
  'WWWWE...........',
  'WWWWE...........',
  'WWWWE...........',
  'WWWWE...........',
  '.WWWE...........',
  '.WWWWE..........',
  '..WWWWE.........',
  '...WWWWEE.......',
  '.....WWWWW......',
  '................',
];

const parlante = [
  '................',
  '................',
  '.......NN.......',
  '......NWN.......',
  '.....NWWN.......',
  '.NNNNWWWN.......',
  '.NWWWWWWN.......',
  '.NWWWWWWN.......',
  '.NWWWWWWN.......',
  '.NNNNWWWN.......',
  '.....NWWN.......',
  '......NWN.......',
  '.......NN.......',
  '................',
  '................',
  '................',
];

export const sonidoSi = conPixeles(parlante, [
  [10, 6, 'W'], [10, 7, 'W'], [10, 8, 'W'],
  [12, 4, 'W'], [13, 5, 'W'], [13, 6, 'W'], [13, 7, 'W'], [13, 8, 'W'], [13, 9, 'W'], [12, 10, 'W'],
]);

export const sonidoNo = conPixeles(parlante, [
  [10, 5, 'R'], [14, 5, 'R'], [11, 6, 'R'], [13, 6, 'R'], [12, 7, 'R'],
  [11, 8, 'R'], [13, 8, 'R'], [10, 9, 'R'], [14, 9, 'R'],
]);

/** Estrellita de 8x8 para el laberinto. */
export const estrellaChica = [
  '...NN...',
  '...YY...',
  'NNYYYYNN',
  '.NYYYYN.',
  '..YYYY..',
  '.NYNNYN.',
  '.NN..NN.',
  '........',
];

/** Corazón de 8x8 para el laberinto. */
export const corazonChico = [
  '........',
  '.RR..RR.',
  'RWRRRRRR',
  'RRRRRRRR',
  '.RRRRRR.',
  '..RRRR..',
  '...RR...',
  '........',
];

/** Caja de 8x8 para el laberinto. */
export const cajaChica = [
  '..Y..Y..',
  '...YY...',
  'NNNYYNNN',
  'NRRYYRRN',
  'NRRYYRRN',
  'NRRYYRRN',
  'NRRYYRRN',
  'NNNNNNNN',
];

/** Canasta de 24x10 para Lluvia de dulces. */
export const canasta = [
  'NN....................NN',
  'NKN..................NKN',
  'NNNNNNNNNNNNNNNNNNNNNNNN',
  'NKKMKKMKKMKKMKKMKKMKKMKN',
  'NMKKMKKMKKMKKMKKMKKMKKMN',
  '.NKKMKKMKKMKKMKKMKKMKKN.',
  '.NMKKMKKMKKMKKMKKMKKMKN.',
  '..NKKMKKMKKMKKMKKMKKMN..',
  '..NNNNNNNNNNNNNNNNNNNN..',
  '........................',
];

/** Girasol de 8x8: la ficha del laberinto del día 22. */
export const girasolChico = [
  '..Y..Y..',
  '.YYYYYY.',
  'YYMMMMYY',
  '.YMKKMY.',
  '.YMKKMY.',
  'YYMMMMYY',
  '.YYYYYY.',
  '..Y..Y..',
];
