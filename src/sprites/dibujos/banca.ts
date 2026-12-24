/**
 * La pareja de la banca del parque, vista de espaldas (16x20): el caballero G con su yelmo, la pluma
 * y la capa roja, y una princesa con corona, pelo largo y vestido azul. Sentados, asoman sobre el respaldo.
 */
export const caballeroEspalda = [
  '.......NN.......',
  '.....NNRRNN.....',
  '....NCCRRCCN....',
  '...NCCCRRCCBN...',
  '...NCCCRRCCBN...',
  '...NCWCRRCCBN...',
  '...NCCCRRCBBN...',
  '...NCCCCCCBBN...',
  '...NCCCCCBBBN...',
  '...NBBBBBBBBN...',
  '....NNNNNNNN....',
  '..NCCCNRRNCCCN..',
  '.NCCBBNRRNBBCCN.',
  '.NRRRRRRRRRRRRN.',
  '.NRRRNRRRRNRRRN.',
  '.NRRRNRRRRNRRRN.',
  '.NRRRNRRRRNRRRN.',
  '.NRRRNRRRRNRRRN.',
  '.NRRNRRRRRRNRRN.',
  '.NNNNNNNNNNNNNN.',
];

export const princesaEspalda = [
  '....NYNYYNYN....',
  '....NYYYYYYN....',
  '...NMMMMMMMMN...',
  '..NMMKMMMMKMMN..',
  '..NMKKMMMMKMMN..',
  '..NMKMMMMMKKMN..',
  '..NMKMMKMMMKMN..',
  '..NKKMMKMMMKKN..',
  '..NKMMKKMMKMKN..',
  '...NKMKMMMKKN...',
  '.NBBCNKMMKNCBBN.',
  '.NBBBCKMMKCBBBN.',
  '.NBBBBKMKKBBBBN.',
  '.NBBBBKKMKBBBBN.',
  '.NBBBBOKKOBBBBN.',
  '.NBBBBNMMNBBBBN.',
  '.NBBBBBNNBBBBBN.',
  '.NCBCBBBBBBCBCN.',
  '.NBBBBBBBBBBBBN.',
  '.NNNNNNNNNNNNNN.',
];

/** Globo de diálogo del caballero (14x11): la cola apunta hacia abajo, a la izquierda. Los puntitos los anima el CSS. */
export const burbuja = [
  '..NNNNNNNNNN..',
  '.NWWWWWWWWWWN.',
  'NWWWWWWWWWWWWN',
  'NWWWWWWWWWWWWN',
  'NWWWWWWWWWWWWN',
  'NWWWWWWWWWWWWN',
  '.NWWWWWWWWWWN.',
  '..NNNWWNNNNN..',
  '....NWWN......',
  '.....NWN......',
  '......N.......',
];

/** Rayitas de risa (6x7), para el costado derecho de la cabeza. */
export const marcasRisa = [
  '....Y.',
  '...Y..',
  '......',
  '..YYY.',
  '......',
  '...Y..',
  '....Y.',
];

/** Corazoncito (7x6) que sube entre los dos. */
export const corazonMini = [
  '.NN.NN.',
  'NRRNRRN',
  'NRWRRRN',
  '.NRRRN.',
  '..NRN..',
  '...N...',
];

/* ---------- Nubecita del caballero (la princesa le habla, él se ríe y se sonroja) ---------- */

/** Nube de pensamiento hecha con círculos: relleno hueso, sombra azul claro abajo, contorno noche y dos burbujitas hacia su cabeza. */
function armarNube(): string[] {
  const ANCHO = 28;
  const ALTO = 25;
  const dentro = Array.from({ length: ALTO }, () => Array<boolean>(ANCHO).fill(false));
  const circulo = (cx: number, cy: number, r: number) => {
    for (let y = 0; y < ALTO; y++) for (let x = 0; x < ANCHO; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) dentro[y][x] = true;
  };
  // cuerpo (cx, cy, radio) y panza plana
  for (const [cx, cy, r] of [[8, 10, 4.2], [13, 7, 5.2], [19, 8, 5.2], [22, 12, 3.8], [11, 13, 3.6], [16, 13, 3.6]]) circulo(cx, cy, r);
  for (let y = 11; y <= 14; y++) for (let x = 9; x <= 21; x++) dentro[y][x] = true;
  // burbujitas que bajan hacia la cabeza
  circulo(15, 19, 1.7);
  circulo(17, 22, 0.9);
  const hay = (x: number, y: number) => y >= 0 && y < ALTO && x >= 0 && x < ANCHO && dentro[y][x];
  return dentro.map((fila, y) =>
    fila
      .map((d, x) => {
        if (d) return !hay(x, y + 1) || !hay(x, y + 2) ? 'C' : 'W';
        return hay(x - 1, y) || hay(x + 1, y) || hay(x, y - 1) || hay(x, y + 1) ? 'N' : '.';
      })
      .join(''),
  );
}
export const nubecita = armarNube();

/** Carita que se ríe a carcajadas (10x7), para dentro de la nube. */
export const caraRisa = [
  '..........',
  '.NN....NN.',
  'N..N..N..N',
  '..........',
  '.R.NNNN.R.',
  '...NRRN...',
  '....NN....',
];

/** Carita tímida ">w<" con las mejillas rojas (10x7). */
export const caraRubor = [
  '..........',
  '.N......N.',
  '..N....N..',
  '.N......N.',
  'RR.N..N.RR',
  'RR..NN..RR',
  '..........',
];

/** Mejillas rojas que se asoman a los lados del yelmo del caballero (mismo lienzo 16x20 que él). */
export const ruborEspalda = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '..R..........R..',
  '..RR........RR..',
  '..R..........R..',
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
];

/** Gotita de nervios (3x4). */
export const gotita = [
  '.N.',
  'NCN',
  'NWN',
  '.N.',
];

/** Brillito de cuatro puntas (5x5). */
export const brillito = [
  '..Y..',
  '..Y..',
  'YYWYY',
  '..Y..',
  '..Y..',
];
