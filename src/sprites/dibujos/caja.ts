// Cajitas de regalo 16x16. R = papel, Y/O = cinta, W = brillo, N = contorno.

export const cajaCerrada = [
  '....NN....NN....',
  '...NYYN..NYYN...',
  '...NYOYNNYOYN...',
  '....NYYYYYYN....',
  '.NNNNNNYYNNNNNN.',
  '.NRRRRRYYRRRRRN.',
  '.NRWRRRYYRRRRRN.',
  '.NNNNNNYYNNNNNN.',
  '..NRRRRYYRRRRN..',
  '..NRWRRYYRRRRN..',
  '..NRRRRYYRRRRN..',
  '..NRRRRYYRRRRN..',
  '..NRRRRYYRRRRN..',
  '..NRRRRYYRRRRN..',
  '..NRRRRYYRRRRN..',
  '..NNNNNNNNNNNN..',
];

/** Solo la tapa, para la animación de apertura. */
export const cajaTapa = [
  '....NN....NN....',
  '...NYYN..NYYN...',
  '...NYOYNNYOYN...',
  '....NYYYYYYN....',
  '.NNNNNNYYNNNNNN.',
  '.NRRRRRYYRRRRRN.',
  '.NRWRRRYYRRRRRN.',
  '.NNNNNNYYNNNNNN.',
];

/** Caja abierta: la mitad de arriba queda libre para el premio. */
export const cajaAbierta = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '..NNNNNNNNNNNN..',
  '..NAAAAAAAAAAN..',
  '..NRRRRYYRRRRN..',
  '..NRWRRYYRRRRN..',
  '..NRRRRYYRRRRN..',
  '..NRRRRYYRRRRN..',
  '..NRRRRYYRRRRN..',
  '..NRRRRYYRRRRN..',
  '..NRRRRYYRRRRN..',
  '..NNNNNNNNNNNN..',
];

export const candado = [
  '................',
  '.....NNNNNN.....',
  '....NCCCCCCN....',
  '...NCNNNNNNCN...',
  '...NCN....NCN...',
  '...NCN....NCN...',
  '..NNNNNNNNNNNN..',
  '..NYYYYYYYYYYN..',
  '..NYOOOOOOOOYN..',
  '..NYOYYNNYYOYN..',
  '..NYOYYNNYYOYN..',
  '..NYOYYYNYYOYN..',
  '..NYOOOOOOOOYN..',
  '..NYYYYYYYYYYN..',
  '..NNNNNNNNNNNN..',
  '................',
];

/** Colores de papel y cinta: cada día usa uno, para que el estante no sea monótono. */
export const COLORES_CAJA: Record<string, string>[] = [
  {},
  { R: 'B', Y: 'Y', O: 'O' },
  { R: 'H', Y: 'E', O: 'K' },
  { R: 'K', Y: 'R', O: 'R' },
  { R: 'C', Y: 'R', O: 'R', W: 'W' },
];

/** Caja cerrada vista "de noche": aún no abre. */
export const COLORES_BLOQUEADA: Record<string, string> = { R: 'A', Y: 'B', O: 'B', W: 'B', C: 'B', E: 'C' };

/*
 * Diseños de regalo. Cada uno es la caja cerrada (16x16, apoyada en la fila 15)
 * y "corte": la fila donde termina la tapa y empieza el cuerpo. La tapa que sale
 * volando y la caja abierta se calculan solas a partir de eso.
 */
export type DisenoRegalo = { cerrada: readonly string[]; corte: number };

export const DISENOS_REGALO: Record<string, DisenoRegalo> = {
  clasica: { cerrada: cajaCerrada, corte: 7 },
  alta: {
    corte: 5,
    cerrada: [
      '......N..N......',
      '.....NYNNYN.....',
      '......NYYN......',
      '....NNNYYNNN....',
      '....NRWYYRRN....',
      '....NNNYYNNN....',
      '....NRWYYRRN....',
      '....NRRYYRRN....',
      '....NRRYYRRN....',
      '....NRRYYRRN....',
      '....NRRYYRRN....',
      '....NRRYYRRN....',
      '....NRRYYRRN....',
      '....NRRYYRRN....',
      '....NRRYYRRN....',
      '....NNNNNNNN....',
    ],
  },
  chata: {
    corte: 10,
    cerrada: [
      '................',
      '................',
      '................',
      '................',
      '................',
      '.....NN..NN.....',
      '....NYYNNYYN....',
      '....NYOYYOYN....',
      'NNNNNNNYYNNNNNNN',
      'NRWRRRRYYRRRRRRN',
      'NNNNNNNYYNNNNNNN',
      '.NRWRRRYYRRRRRN.',
      '.NRRRRRYYRRRRRN.',
      '.NRRRRRYYRRRRRN.',
      '.NRRRRRYYRRRRRN.',
      '.NNNNNNNNNNNNNN.',
    ],
  },
  sombrerera: {
    corte: 8,
    cerrada: [
      '................',
      '................',
      '.......NN.......',
      '......NYYN......',
      '.....NYOOYN.....',
      '...NNNNYYNNNN...',
      '..NRRRRRRRRRRN..',
      '.NRWRRRRRRRRRRN.',
      '.NNNNNNNNNNNNNN.',
      '..NRRYRRRRYRRN..',
      '..NRWRRRYRRRRN..',
      '..NRRRRRRRRYRN..',
      '..NRYRRRRYRRRN..',
      '..NRRRRYRRRRRN..',
      '...NRRRRRRRRN...',
      '....NNNNNNNN....',
    ],
  },
  pila: {
    corte: 6,
    cerrada: [
      '.......NN.......',
      '......NYYN......',
      '....NNNYYNNN....',
      '....NCCYYCCN....',
      '....NCWYYCCN....',
      '....NCCYYCCN....',
      '..NNNNNNNNNNNN..',
      '..NRRRRYYRRRRN..',
      '..NRWRRYYRRRRN..',
      '..NRRRRYYRRRRN..',
      '..NRRRRYYRRRRN..',
      '..NRRRRYYRRRRN..',
      '..NRRRRYYRRRRN..',
      '..NRRRRYYRRRRN..',
      '..NRRRRYYRRRRN..',
      '..NNNNNNNNNNNN..',
    ],
  },
  bolsa: {
    corte: 4,
    cerrada: [
      '................',
      '.....NNNNNN.....',
      '....N......N....',
      '....N.EEWE.N....',
      '..NNNEEEEEENNN..',
      '..NRRRRRRRRRRN..',
      '..NRWRRRRRRRRN..',
      '..NRRRYYYYRRRN..',
      '..NRRYOOOOYRRN..',
      '..NRRRYYYYRRRN..',
      '..NRRRRRRRRRRN..',
      '..NRRRRRRRRRRN..',
      '..NRRRRRRRRRRN..',
      '..NRRRRRRRRRRN..',
      '..NRRRRRRRRRRN..',
      '..NNNNNNNNNNNN..',
    ],
  },
};


/** La tapa: todo hasta la fila de corte (incluida). */
export function tapaDe(d: DisenoRegalo): string[] {
  return d.cerrada.map((fila, y) => (y <= d.corte ? fila : '.'.repeat(fila.length)));
}

/** El cuerpo abierto: borde en la fila de corte y el interior oscuro justo debajo. */
export function abiertaDe(d: DisenoRegalo): string[] {
  return d.cerrada.map((fila, y) => {
    if (y < d.corte) return '.'.repeat(fila.length);
    if (y === d.corte) return fila.replace(/[^.]/g, 'N');
    if (y === d.corte + 1) {
      const a = fila.indexOf('N');
      const b = fila.lastIndexOf('N');
      return [...fila].map((c, x) => (x > a && x < b && c !== 'N' ? 'A' : c)).join('');
    }
    return fila;
  });
}
