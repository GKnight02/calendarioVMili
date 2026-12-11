import { recolorear } from '../paleta';
import { osito } from './premios';

/** Peluches de la peluchera (día 14): 16x16, con el osito de premios.ts como cuarto de la familia. */

export const conejo = [
  '................',
  '...NN......NN...',
  '..NWWN....NWWN..',
  '..NWRN....NRWN..',
  '..NWRN....NRWN..',
  '..NWWWWWWWWWWN..',
  '.NWWWWWWWWWWWWN.',
  '.NWWNWWWWWWNWWN.',
  '.NWWWWWRRWWWWWN.',
  '..NWWWWNNWWWWN..',
  '...NNWWWWWWNN...',
  '..NWWWWRRWWWWN..',
  '.NWWNWWRRWWNWWN.',
  '.NWWNWWWWWWNWWN.',
  '..NNNWWWWWWNNN..',
  '...NNN....NNN...',
];

/** Gatito gris azulado (no se confunde con el patito amarillo). */
export const gato = [
  '................',
  '..NN........NN..',
  '..NCNN....NNCN..',
  '..NCCNNNNNNCCN..',
  '..NCCCCCCCCCCN..',
  '.NCCCCCCCCCCCCN.',
  '.NCCNCCCCCCNCCN.',
  '.NCCCCCRRCCCCCN.',
  '.NCBCCCNNCCCBCN.',
  '..NCCCCCCCCCCN..',
  '...NNCCCCCCNN...',
  '..NCCCBBBBCCCN..',
  '.NCCNCCCCCCNCCN.',
  '.NCCNCBCCBCNCCN.',
  '..NNNCCCCCCNNN..',
  '...NNN....NNN...',
];

export const pato = [
  '................',
  '.....NNNNNN.....',
  '....NYYYYYYN....',
  '...NYYYYYYYYN...',
  '...NYYNYYNYYN...',
  '...NYYYYYYYYN...',
  '...NYOOOOOOYN...',
  '....NYOOOOYN....',
  '.....NNNNNN.....',
  '..NNNYYYYYYNNN..',
  '.NYYYYYYYYYYYYN.',
  '.NYYOYYYYYYOYYN.',
  '.NYYOOYYYYOOYYN.',
  '.NYYYYYYYYYYYYN.',
  '..NNYYYYYYYYNN..',
  '...NOON....NOON.',
];

/** El osito dorado: vale por el pedido de cualquier peluche y regala intentos. */
export const ositoDorado = recolorear(osito, { M: 'O', K: 'Y', B: 'R' });
