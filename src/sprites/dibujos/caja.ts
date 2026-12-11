// Cajitas de regalo en 3D (16x16). Los diseños se generan en regalos3d.ts:
// cada cara lleva su tono (tapa clara, frente, costado en sombra) y cada día su papel, adorno y cinta.
import { ESQUEMAS, ESQUEMA_BLOQUEADO, colorear, generarRegalo, type Regalo } from './regalos3d';

export { DISENOS_REGALO, ESQUEMAS, ESQUEMA_BLOQUEADO, colorear, estiloDelDia, generarRegalo, type Estilo, type Regalo } from './regalos3d';

const porDefecto = { esquema: 0, patron: 'liso', cinta: 'cruz' } as const;
const clasica: Regalo = generarRegalo('clasica', porDefecto);

/** La cajita de siempre (fresa y girasol): icono "regalo" y meta del laberinto. */
export const cajaCerrada = colorear(clasica.cerrada, ESQUEMAS[0]);
export const cajaAbierta = colorear(clasica.abierta, ESQUEMAS[0]);
/** La misma, dormida y en tonos de noche (errores, días bloqueados). */
export const cajaBloqueada = colorear(clasica.cerrada, ESQUEMA_BLOQUEADO);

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

