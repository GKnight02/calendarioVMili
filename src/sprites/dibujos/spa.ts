/**
 * Foto en un parpadeo (día 23): un rincón de spa. Dibujos originales de 16x16, apoyados en la fila 15.
 * La toalla, el frasco y la mariposa usan R (fresa) como color principal: la escena los recolorea con "tono".
 */

const cuerpoVela = [
  '......NNNN......',
  '.....NWEEEN.....',
  '.....NWEEEN.....',
  '.....NWEEEN.....',
  '.....NWEEEN.....',
  '.....NWEEEN.....',
  '.....NWEEEN.....',
  '....NNNNNNNN....',
  '....NKKKKKKN....',
  '....NNNNNNNN....',
];

export const vela = [
  '.......R........',
  '......RYR.......',
  '......YWY.......',
  '......YWY.......',
  '.......YO.......',
  '.......N........',
  ...cuerpoVela,
];

export const velaApagada = [
  '........C.......',
  '.......C........',
  '........C.......',
  '.......C........',
  '........C.......',
  '.......N........',
  ...cuerpoVela,
];

export const toalla = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '.NNNNNNNNNNNNNN.',
  'NRRRRRRRRRRRRRRN',
  'NWWWWWWWWWWWWWWN',
  'NRRRRRRRRRRRRRRN',
  'NNNNNNNNNNNNNNNN',
  'NRRRRRRRRRRRRRRN',
  'NRRRRRRRRRRRRRRN',
  'NWWWWWWWWWWWWWWN',
  'NRRRRRRRRRRRRRRN',
  'NRRRRRRRRRRRRRRN',
  '.NNNNNNNNNNNNNN.',
];

export const frasco = [
  '................',
  '................',
  '......NNNN......',
  '......NKKN......',
  '......NKKN......',
  '.....NNNNNN.....',
  '......NWWN......',
  '.....NWWWWN.....',
  '....NWWWWWWN....',
  '....NWRRRRRN....',
  '....NWRRRRRN....',
  '....NRRRRRRN....',
  '....NRRRRRRN....',
  '....NRRRRRRN....',
  '....NRRRRRRN....',
  '.....NNNNNN.....',
];

export const mariposa = [
  '................',
  '................',
  '................',
  '..NNN.....NNN...',
  '.NRRRN...NRRRN..',
  '.NRWRRN.NRRWRN..',
  '.NRRRRNNNRRRRN..',
  '..NRRRNNNRRRN...',
  '...NNRNNNRNN....',
  '..NRRRNNNRRRN...',
  '..NRYRN.NRYRN...',
  '...NNN...NNN....',
  '................',
  '................',
  '................',
  '................',
];
