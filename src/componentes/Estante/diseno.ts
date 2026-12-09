/**
 * DISEÑO DEL ESTANTE — edita este archivo para cambiar la forma del mueble.
 *
 * El estante es una cuadrícula de COLUMNAS x filas. Cada compartimento ocupa un
 * rectángulo (col, fila, ancho, alto) y guarda uno o más días. Los huecos que
 * no ocupa ningún compartimento quedan vacíos: así la silueta es irregular.
 *
 * Reglas (las revisa diseno.test.ts):
 *   - Los días 1 a 25 aparecen exactamente una vez.
 *   - Ningún compartimento se sale de la cuadrícula ni se pisa con otro.
 */

export const COLUMNAS = 6;

/**
 * Forma del compartimento:
 *  - repisa:    hueco simple con fondo de tablas.
 *  - saliente:  sobresale hacia ti, con ménsulas debajo.
 *  - vitrina:   tiene un vidrio delante con reflejos.
 *  - torre:     alto y angosto, con un entrepaño en medio (los días se apilan).
 *  - cajon:     un cajón abierto que sale del mueble; las cajitas asoman dentro.
 *  - colgante:  las cajitas cuelgan de un hilo y se balancean.
 *  - atico:     lleva un techito a dos aguas encima.
 *  - pedestal:  escenario con foco de luz; la última cajita se ve más grande.
 */
export type Forma = 'repisa' | 'saliente' | 'vitrina' | 'torre' | 'cajon' | 'colgante' | 'atico' | 'pedestal';

/** Tono de la madera del compartimento (siempre colores de la paleta). */
export type Tono = 'madera' | 'caramelo' | 'fresa' | 'azul' | 'crema' | 'hoja';

export type Adorno = {
  sprite: string;
  /** encima: apoyado sobre el techo del compartimento. dentro: junto a las cajitas. */
  donde: 'encima' | 'dentro';
  /** Posición horizontal en %, de 0 (izquierda) a 100 (derecha). */
  x: number;
  /** Si es true, se puede tocar y muestra el mensaje secreto. */
  secreto?: boolean;
};

export type Compartimento = {
  id: string;
  forma: Forma;
  /** Columna inicial (1 a COLUMNAS) y fila inicial (desde 1). */
  col: number;
  fila: number;
  /** Cuántas columnas y filas ocupa. */
  ancho: number;
  alto: number;
  /** Días que guarda, en el orden en que se ven. */
  dias: number[];
  tono?: Tono;
  /**
   * Cuánto sobresale (+) o se hunde (−) respecto del frente del mueble,
   * en "pasos" de profundidad. 0 = al ras. Las salientes y cajones ya
   * sobresalen solos; esto suma.
   */
  relieve?: number;
  adornos?: Adorno[];
  /**
   * Diseño de cada regalo, en el mismo orden que dias. Si falta, se elige uno
   * de REGALOS_POR_DEFECTO según el número de día. Diseños: clasica, alta,
   * chata, sombrerera, pila, bolsa (ver src/sprites/dibujos/caja.ts).
   */
  regalos?: string[];
};

/** Rotación de diseños cuando un compartimento no dice cuáles usar. */
export const REGALOS_POR_DEFECTO = ['clasica', 'alta', 'sombrerera', 'chata', 'bolsa', 'pila'];

export function disenoDelDia(c: Compartimento, n: number): string {
  const i = c.dias.indexOf(n);
  return c.regalos?.[i] ?? REGALOS_POR_DEFECTO[(n * 5) % REGALOS_POR_DEFECTO.length];
}

export const COMPARTIMENTOS: Compartimento[] = [
  {
    id: 'atico',
    forma: 'atico',
    col: 3,
    fila: 1,
    ancho: 2,
    alto: 1,
    dias: [1, 2],
    tono: 'fresa',
    adornos: [{ sprite: 'estrella', donde: 'encima', x: 50 }],
  },
  {
    id: 'flores',
    forma: 'repisa',
    col: 1,
    fila: 2,
    ancho: 2,
    alto: 1,
    dias: [3, 4],
    relieve: -1,
    adornos: [
      { sprite: 'tulipan', donde: 'encima', x: 22 },
      { sprite: 'rosa', donde: 'encima', x: 42 },
      { sprite: 'tulipan', donde: 'encima', x: 62 },
    ],
  },
  { id: 'vitrina', forma: 'vitrina', col: 3, fila: 2, ancho: 2, alto: 1, dias: [5, 6], tono: 'azul' },
  {
    id: 'balcon',
    forma: 'saliente',
    col: 5,
    fila: 2,
    ancho: 2,
    alto: 1,
    dias: [7, 8],
    tono: 'caramelo',
    adornos: [{ sprite: 'jugo', donde: 'encima', x: 78, secreto: true }],
  },
  { id: 'torre-izq', forma: 'torre', col: 1, fila: 3, ancho: 1, alto: 2, dias: [9, 10], tono: 'hoja' },
  { id: 'centro', forma: 'repisa', col: 2, fila: 3, ancho: 3, alto: 1, dias: [11, 12, 13] },
  { id: 'columpio', forma: 'colgante', col: 5, fila: 3, ancho: 1, alto: 1, dias: [14], tono: 'crema' },
  { id: 'torre-der', forma: 'torre', col: 6, fila: 3, ancho: 1, alto: 2, dias: [15, 16], tono: 'fresa', relieve: 1 },
  { id: 'cajon', forma: 'cajon', col: 2, fila: 4, ancho: 2, alto: 1, dias: [17, 18], tono: 'caramelo' },
  { id: 'repisa-baja', forma: 'saliente', col: 4, fila: 4, ancho: 2, alto: 1, dias: [19, 20], tono: 'azul' },
  { id: 'base', forma: 'repisa', col: 1, fila: 5, ancho: 3, alto: 1, dias: [21, 22, 23], tono: 'madera' },
  {
    id: 'escenario',
    forma: 'pedestal',
    col: 4,
    fila: 5,
    ancho: 3,
    alto: 1,
    dias: [24, 25],
    tono: 'fresa',
  },
];

/**
 * Guirnaldas de lucecitas. Cada una cuelga entre dos esquinas de la cuadrícula,
 * escritas como [línea de columna, línea de fila]: [1, 1] es la esquina de
 * arriba a la izquierda y [COLUMNAS + 1, filas + 1] la de abajo a la derecha.
 * Se admiten medios (1.5). caida = cuánto se cuelga en el medio (en % del alto).
 * Deja la lista vacía para quitarlas.
 */
export type Guirnalda = { desde: [number, number]; hasta: [number, number]; caida: number; focos: number };

export const GUIRNALDAS: Guirnalda[] = [
  { desde: [1, 2], hasta: [3, 1.35], caida: 7, focos: 6 },
  { desde: [5, 1.35], hasta: [7, 2], caida: 7, focos: 6 },
];

/** Profundidad de cada hueco en "pasos" (8 px por paso en celular, 12 px en pantallas anchas). */
export const PROFUNDIDAD = 4;

/** Cuánto se inclina el mueble al mover el puntero, en grados. 0 lo deja quieto. */
export const INCLINACION = { x: 9, y: 5 };
