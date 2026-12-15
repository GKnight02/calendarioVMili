// Adornos navideños del estante, 16x16. R fresa, Y girasol, W hueso, H hoja, C azul-claro.

/** Pino con luces; arbolitoB es el mismo con las luces cambiadas (parpadea). */
export const arbolito = [
  '................',
  '.......NN.......',
  '......NYYN......',
  '.....NHHHHN.....',
  '....NHHRHHHN....',
  '...NNNHHHCNNN...',
  '....NHHHHHHN....',
  '...NHHWHHHRHN...',
  '..NHHHHHHHHHHN..',
  '.NNNNHHHHHHNNNN.',
  '..NHHRHHHWHHHN..',
  '.NHHHHHCHHHHRHN.',
  'NHHWHHHHHHHHHHHN',
  'NNNNNNNMMNNNNNNN',
  '......NMMN......',
  '......NNNN......',
];

export const arbolitoB = arbolito.map((f) => [...f].map((c) => ({ R: 'W', W: 'C', C: 'R' })[c as 'R' | 'W' | 'C'] ?? c).join(''));

export const muneco = [
  '................',
  '......NNNN......',
  '.....NAAAAN.....',
  '...NNNNNNNNNN...',
  '.....NWWWWN.....',
  '....NWNWWNWN....',
  '....NWWOOWWN....',
  '.....NWWWWN.....',
  '....NRRRRRRN....',
  '...NWWWWRRWWN...',
  '..NWWWWWWRRWWN..',
  '..NWWNWWWWWWEN..',
  '..NWWWWWWWNWEN..',
  '..NWWNWWWWWEEN..',
  '...NWWWWWWEEN...',
  '....NNNNNNNN....',
];

export const calcetin = [
  '....NNNNNNN.....',
  '....NWWWWWN.....',
  '....NWEWEWN.....',
  '....NNNNNNN.....',
  '....NRRRRRN.....',
  '....NRRRRRN.....',
  '....NRRRRRN.....',
  '....NRRRRRN.....',
  '....NRRRRRN.....',
  '....NRRRRRN.....',
  '....NRRRRRNNNN..',
  '...NRRRRRRRRRRN.',
  '..NRRRRWWRRWWRN.',
  '..NRRRRWWRRWWRN.',
  '...NNRRRRRRRRN..',
  '.....NNNNNNNN...',
];

export const baston = [
  '................',
  '......NNNNN.....',
  '.....NRWRWRN....',
  '....NRWNNNWRN...',
  '....NWRN..NRWN..',
  '....NRWN..NWRN..',
  '....NWRN...NNN..',
  '....NRWN........',
  '....NWRN........',
  '....NRWN........',
  '....NWRN........',
  '....NRWN........',
  '....NWRN........',
  '....NRWN........',
  '....NNNN........',
  '................',
];

export const campana = [
  '.......NN.......',
  '......NRRN......',
  '......NNNN......',
  '.....NYYWYN.....',
  '....NYYWYYON....',
  '....NYYYYYON....',
  '....NYYYYYON....',
  '...NYYYYYYYON...',
  '...NYYYYYYYON...',
  '..NYYYYYYYYYON..',
  '..NNNNNNNNNNNN..',
  '......NOON......',
  '.......NN.......',
  '................',
  '................',
  '................',
];

/** Montoncito de nieve para el borde de los techos. */
export const nieve = [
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
  '.....NNNN.......',
  '...NNWWWWNN.....',
  '..NWWWWWWWWNN...',
  '.NWWWWWEWWWWWN..',
  'NWWWEWWWWWWEWWN.',
];

/** Reno de perfil, mirando a la derecha: nariz fresa y cuernos caramelo. */
export const reno = [
  '..........K..K..',
  '..........KKKK..',
  '...........MM...',
  '.........NMMMMN.',
  '.........NMNMMMN',
  '..........NMMMRN',
  '.....NNNNNNMMMN.',
  '...NNMMMMMMMNN..',
  '..NMMMMMMMMMMN..',
  '..NMMMMEEMMMMN..',
  '..NMMMMEEMMMMN..',
  '..NNMMMMMMMMNN..',
  '...NMNN..NMNN...',
  '...NMN....NMN...',
  '...NMN....NMN...',
  '...NNN....NNN...',
];

/** Trineo de Santa de perfil, mirando a la derecha. */
export const trineo = [
  '......WW........',
  '.....RRRR.......',
  '....NRRRRN......',
  '....NEEEEN......',
  '...NRRRRRRN.....',
  '..NRRRRRRRRN....',
  '.NRRRRRRRRRRRN..',
  '.NKKKKKKKKKKKKN.',
  'NNNNNNNNNNNNNNNN',
  'YYYYYYYYYYYYYYYO',
  '..O..........O..',
];
