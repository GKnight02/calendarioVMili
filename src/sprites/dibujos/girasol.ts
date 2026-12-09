// Girasol que crece. El tallo sube un poquito con cada día superado
// y la flor pasa por 6 etapas: brote, hojas, botón, botón amarillo, media flor, flor completa.
// Y = girasol, O = girasol-oscuro, M = madera, K = caramelo, H = hoja, N = contorno.

const ANCHO = 32;
const ALTO = 60;
const SUELO = 46; // fila de la tierra

const florCompleta = [
  '.....NNNNN.....',
  '...NNYYNYYNN...',
  '..NYYYYNYYYYN..',
  '.NYYYOOOOOYYYN.',
  '.NYYOMMMMMOYYN.',
  'NYYOMMKMKMMOYYN',
  'NNYOMKMMMKMOYNN',
  'NYYOMMMKMMMOYYN',
  'NNYOMKMMMKMOYNN',
  'NYYOMMKMKMMOYYN',
  '.NYYOMMMMMOYYN.',
  '.NYYYOOOOOYYYN.',
  '..NYYYYNYYYYN..',
  '...NNYYNYYNN...',
  '.....NNNNN.....',
];

const mediaFlor = [
  '...NNNNN...',
  '..NYYNYYN..',
  '.NYYOOOYYN.',
  'NYYOMMMOYYN',
  'NNYOMKMOYNN',
  'NYYOMMMOYYN',
  '.NYYOOOYYN.',
  '..NYYNYYN..',
  '...NNNNN...',
];

const botonAmarillo = [
  '..NYN..',
  '.NYOYN.',
  'NYYOYYN',
  'NHYYYHN',
  '.NHHHN.',
  '..NHN..',
];

const boton = [
  '..NN..',
  '.NHHN.',
  'NHHHHN',
  'NHHHHN',
  '.NHHN.',
];

type Lienzo = string[][];

function lienzo(ancho: number, alto: number): Lienzo {
  return Array.from({ length: alto }, () => Array<string>(ancho).fill('.'));
}

function pon(g: Lienzo, x: number, y: number, c: string) {
  if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = c;
}

function estampar(g: Lienzo, dibujo: string[], x0: number, y0: number) {
  dibujo.forEach((fila, dy) => {
    for (let dx = 0; dx < fila.length; dx++) if (fila[dx] !== '.') pon(g, x0 + dx, y0 + dy, fila[dx]);
  });
}

function hoja(g: Lienzo, x: number, y: number, derecha: boolean) {
  const s = derecha ? 1 : -1;
  const pixeles: [number, number][] = [
    [1, 0], [2, 0], [1, -1], [2, -1], [3, -1], [4, -1], [3, -2], [4, -2], [5, -2], [5, -3],
  ];
  for (const [dx, dy] of pixeles) pon(g, x + s * dx, y + dy, 'H');
  pon(g, x + s * 3, y, 'N');
  pon(g, x + s * 5, y - 1, 'N');
  pon(g, x + s * 6, y - 3, 'N');
}

function maceta(g: Lienzo) {
  // Tierra
  for (let x = 9; x <= 22; x++) pon(g, x, SUELO, x % 3 === 0 ? 'N' : 'M');
  // Borde
  for (let y = SUELO + 1; y <= SUELO + 3; y++) {
    for (let x = 6; x <= 25; x++) {
      const contorno = x === 6 || x === 25 || y === SUELO + 1 || y === SUELO + 3;
      pon(g, x, y, contorno ? 'N' : x < 9 ? 'E' : 'K');
    }
  }
  // Cuerpo
  for (let y = SUELO + 4; y < ALTO; y++) {
    const m = Math.floor((y - SUELO - 4) / 3);
    const izq = 8 + m;
    const der = 23 - m;
    for (let x = izq; x <= der; x++) {
      const contorno = x === izq || x === der || y === ALTO - 1;
      pon(g, x, y, contorno ? 'N' : x === izq + 1 ? 'K' : 'M');
    }
  }
  // Un corazoncito pintado en la maceta
  const c = SUELO + 6;
  for (const [x, y] of [[14, c], [15, c], [17, c], [18, c], [14, c + 1], [15, c + 1], [16, c + 1], [17, c + 1], [18, c + 1], [15, c + 2], [16, c + 2], [17, c + 2], [16, c + 3]] as [number, number][]) {
    pon(g, x, y, 'R');
  }
}

/** Etapa 0 a 5 a partir de los días completados (florece completo solo con 25). */
export function etapaDe(completados: number): number {
  if (completados >= 25) return 5;
  return Math.min(4, Math.floor(completados / 6));
}

export function generarGirasol(completados: number): string[] {
  const g = lienzo(ANCHO, ALTO);
  const etapa = etapaDe(completados);
  maceta(g);

  if (completados <= 0) {
    // Brotecito
    pon(g, 15, SUELO - 1, 'H');
    pon(g, 16, SUELO - 1, 'H');
    pon(g, 14, SUELO - 2, 'H');
    pon(g, 17, SUELO - 2, 'H');
    pon(g, 13, SUELO - 3, 'H');
    pon(g, 18, SUELO - 3, 'H');
    return g.map((f) => f.join(''));
  }

  const alto = 6 + Math.min(completados, 25); // 7 a 31 píxeles de tallo
  const tope = SUELO - alto;
  for (let y = SUELO - 1; y > tope; y--) {
    pon(g, 15, y, 'H');
    pon(g, 16, y, 'H');
  }
  for (let y = SUELO - 3, i = 0; y > tope + 5; y -= 5, i++) hoja(g, i % 2 === 0 ? 17 : 14, y, i % 2 === 0);

  if (etapa <= 1) {
    for (const [x, y] of [[14, tope], [17, tope], [13, tope - 1], [18, tope - 1], [15, tope], [16, tope]] as [number, number][]) pon(g, x, y, 'H');
  } else if (etapa === 2) {
    estampar(g, boton, 13, tope - 4);
  } else if (etapa === 3) {
    estampar(g, botonAmarillo, 13, tope - 5);
  } else if (etapa === 4) {
    estampar(g, mediaFlor, 10, tope - 8);
  } else {
    estampar(g, florCompleta, 8, tope - 13);
  }
  return g.map((f) => f.join(''));
}

/** Icono 16x16 de girasol para premios y decoración. */
export function iconoGirasol(): string[] {
  return [
    '.....NNNNN......',
    '....NYYNYYN.....',
    '...NYYOOOYYN....',
    '..NYYOMMMOYYN...',
    '..NNYOMKMOYNN...',
    '..NYYOMMMOYYN...',
    '...NYYOOOYYN....',
    '....NYYNYYN.....',
    '.....NNNNN......',
    '.......HH.......',
    '.......HH.HH....',
    '..HH...HHHH.....',
    '...HHH.HH.......',
    '....HHHHH.......',
    '.......HH.......',
    '.......HH.......',
  ];
}

/** Días de muestra para ver las 6 etapas en el muestrario. */
export const ETAPAS_MUESTRA = [0, 3, 8, 13, 19, 25];
