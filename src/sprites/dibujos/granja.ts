import { conPixeles, recolorear } from '../paleta';

/**
 * Granja (día 9). Polluelo y gallina, 16x16. El polluelo mira a la derecha y apoya los pies en la fila 14;
 * la gallina es el mismo cuerpo, volteado y recolorado, con cresta, papada y cola.
 */

/** Polluelo quieto. */
export const polluelo = [
  '................',
  '................',
  '................',
  '......NNNNNN....',
  '.....NYYYYYYN...',
  '....NYYYYYYYNNN.',
  '....NYYYYNYYOON.',
  '....NYYYYYYYNNN.',
  '....NYYYYYYYYN..',
  '...NYOOYYYYYYN..',
  '...NYYOOYYYYYN..',
  '....NYYYYYYYN...',
  '.....NNNNNNN....',
  '......O..O......',
  '.....OOO.OOO....',
  '................',
];

/** Paso al caminar: los pies se abren. */
export const polluelo_paso = [
  ...polluelo.slice(0, 13),
  '.....O....O.....',
  '....OOO..OOO....',
  '................',
];

/** En el aire: alita arriba y patitas recogidas. */
export const polluelo_salto = conPixeles(
  [...polluelo.slice(0, 13), '......OO.OO.....', '................', '................'],
  [
    [2, 6, 'N'],
    [2, 7, 'O'],
    [3, 7, 'O'],
    [3, 8, 'O'],
    [3, 6, 'N'],
    [1, 5, 'N'],
    [2, 5, 'O'],
    [3, 5, 'O'],
    [4, 5, 'N'],
    [4, 9, 'Y'],
    [4, 10, 'Y'],
    [5, 9, 'Y'],
    [5, 10, 'Y'],
  ],
);

const espejo = (d: readonly string[]) => d.map((f) => [...f].reverse().join(''));

/** Mamá gallina, mirando a la izquierda (hacia donde viene el polluelo). */
export const gallina = conPixeles(recolorear(espejo(polluelo), { Y: 'W', O: 'E' }), [
  // pico, ojo y patas conservan su color de pollo
  [1, 6, 'O'],
  [2, 6, 'O'],
  // cresta
  [5, 2, 'R'],
  [6, 2, 'R'],
  [7, 2, 'R'],
  [8, 2, 'R'],
  [6, 1, 'R'],
  [8, 1, 'R'],
  // papada
  [3, 7, 'R'],
  [3, 8, 'R'],
  // cola
  [13, 8, 'N'],
  [14, 7, 'N'],
  [14, 8, 'E'],
  [14, 9, 'E'],
  [15, 6, 'N'],
  [15, 7, 'E'],
  [15, 8, 'N'],
  [13, 9, 'N'],
  [13, 7, 'N'],
  [13, 10, 'N'],
  [14, 10, 'N'],
  // patas
  [6, 13, 'O'],
  [9, 13, 'O'],
  ...[4, 5, 6, 8, 9, 10].map((x): [number, number, string] => [x, 14, 'O']),
]);
