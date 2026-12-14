/**
 * La cena de cinco tiempos (día 24): vajilla y utensilios. Dibujos originales de 16x16, apoyados en la fila 15,
 * más el plato grande y el anillo del candelabro, que se generan a partir de círculos de píxeles.
 */

export const pan = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.....NNNNNN.....',
  '...NNYYOOOONN...',
  '..NYYEOOOEOOON..',
  '.NYOOEOOOOEOOKN.',
  'NYOOOOOOOOOOOOKN',
  'NKKKKKKKKKKKKKKN',
  'NMKKKKKKKKKKKKMN',
  '.NMMMMMMMMMMMMN.',
  '..NNNNNNNNNNNN..',
];

export const copa = [
  '....NNNNNNNN....',
  '....NWCCCCCN....',
  '....NWCCCCCN....',
  '....NRRRRRRN....',
  '....NRWRRRRN....',
  '....NRWRRRRN....',
  '.....NRRRRN.....',
  '......NNNN......',
  '.......NN.......',
  '.......CN.......',
  '.......CN.......',
  '.......CN.......',
  '.......NN.......',
  '.....NNNNNN.....',
  '....NWWCCCCN....',
  '.....NNNNNN.....',
];

export const jarra = [
  '................',
  '................',
  '.NN.............',
  '.NWNNNNNNNNN....',
  '..NWCCCCCCCBN...',
  '...NCCCCCCCBNNN.',
  '...NWCCCCCCBN.N.',
  '...NWCWWCCCBN.N.',
  '...NWCWWCCCBN.N.',
  '...NWCCCCCCBN.N.',
  '...NWCCCCCCBNNN.',
  '...NWCCCCCCBN...',
  '...NCCCCCCCBN...',
  '...NBBBBBBBBN...',
  '...NAAAAAAAAN...',
  '...NNNNNNNNNN...',
];

export const servilleta = [
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '.......NN.......',
  '......NWRN......',
  '.....NWRWRN.....',
  '....NWRWRWRN....',
  '...NWRWRWRWRN...',
  '..NWRWRWRWRWRN..',
  '.NWRWRWRWRWRWRN.',
  'NWRWRWRWRWRWRWRN',
  'NEEEEEEEEEEEEEEN',
  'NNNNNNNNNNNNNNNN',
];

/** Cuchillo de pan con la hoja hacia abajo (sigue al dedo al cortar). */
export const cuchillo = [
  '.......NN.......',
  '......NKKN......',
  '......NMKN......',
  '......NKKN......',
  '......NMKN......',
  '......NKKN......',
  '.....NNNNNN.....',
  '......NWCN......',
  '......NWCN......',
  '......NWNN......',
  '......NWCN......',
  '......NWNN......',
  '......NWCN......',
  '.......NCN......',
  '.......NN.......',
  '.......N........',
];

/** Salsero con la boquilla hacia abajo: la punta queda en el centro de la última fila. */
export const salsero = [
  '....NNNNNNNN....',
  '....NRRRRRRN....',
  '...NWRRRRRRRN...',
  '...NWRRRRRRRN...',
  '...NREEEEEERN...',
  '...NREMMMMERN...',
  '...NREEEEEERN...',
  '...NWRRRRRRRN...',
  '...NWRRRRRRRN...',
  '...NRRRRRRRRN...',
  '....NRRRRRRN....',
  '.....NNNNNN.....',
  '......NWWN......',
  '.......NN.......',
  '.......NN.......',
  '.......RR.......',
];

/** El puño del mozo con guante, sosteniendo la bandeja desde abajo. */
export const mano = [
  '....NNNNNNNN....',
  '...NWWWWWWWWN...',
  '...NWEWEWEWWN...',
  '...NWEWEWEWWN...',
  '...NWWWWWWWWN...',
  '....NWWWWWWN....',
  '....NWWWWWWN....',
  '.....NWWWWN.....',
  '....NNNNNNNN....',
  '....NAAAAAAN....',
  '....NAAWAAAN....',
  '....NAAAAAAN....',
  '....NAAAAAAN....',
  '....NAAAAAAN....',
  '....NAAAAAAN....',
  '....NAAAAAAN....',
];

/**
 * Plato grande visto desde arriba, de `lado` píxeles: borde con filete dorado, ala y fondo.
 * Es un círculo de píxeles, nítido a cualquier escala entera.
 */
export function platoGrande(lado: number): string[] {
  const c = (lado - 1) / 2;
  const r = lado / 2;
  return Array.from({ length: lado }, (_, y) =>
    Array.from({ length: lado }, (_, x) => {
      const d = Math.hypot(x - c, y - c) / r;
      if (d > 1) return '.';
      if (d > 0.93) return 'N';
      if (d > 0.88) return x + y < lado * 0.9 ? 'W' : 'E';
      if (d > 0.84) return 'O';
      if (d > 0.66) return x + y < lado * 0.9 ? 'W' : 'E';
      if (d > 0.63) return 'E';
      // El fondo, con la sombrita del ala abajo a la derecha.
      return d > 0.55 && x + y > lado ? 'E' : 'W';
    }).join(''),
  );
}

/** El anillo dorado del candelabro visto en perspectiva: una elipse con grosor. */
export function anilloCandelabro(ancho: number, alto: number): string[] {
  const cx = (ancho - 1) / 2;
  const cy = (alto - 4) / 2;
  const elipse = (x: number, y: number) => Math.hypot((x - cx) / (ancho / 2), (y - cy) / ((alto - 3) / 2));
  return Array.from({ length: alto }, (_, y) =>
    Array.from({ length: ancho }, (_, x) => {
      const arriba = elipse(x, y);
      const canto = elipse(x, y - 3);
      if (arriba <= 1 && arriba > 0.72) {
        if (arriba > 0.93 || arriba < 0.78) return 'N';
        return y < cy ? 'Y' : 'O';
      }
      if (canto <= 1 && canto > 0.72 && y > cy) return canto > 0.93 || y === alto - 1 ? 'N' : 'M';
      return '.';
    }).join(''),
  );
}
