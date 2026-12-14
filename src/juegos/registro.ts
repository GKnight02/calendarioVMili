import type { ComponentType } from 'react';
import type { PropsJuego } from '../tipos';
import Pregunta from './Pregunta';
import Acertijo from './Acertijo';
import Ordenar from './Ordenar';
import Memoria from './Memoria';
import SopaLetras from './SopaLetras';
import Ahorcado from './Ahorcado';
import AtrapaDulces from './AtrapaDulces';
import Rompecabezas from './Rompecabezas';
import RascaGana from './RascaGana';
import Ruleta from './Ruleta';
import Laberinto from './Laberinto';
import Diferencias from './Diferencias';
import Cesar from './Cesar';
import Emojis from './Emojis';
import Cronologia from './Cronologia';
import Cancion from './Cancion';
import Carta from './Carta';
import Colorear from './Colorear';
import Pizzeria from './Pizzeria';
import Heladero from './Heladero';
import Panqueques from './Panqueques';
import Hamburguesa from './Hamburguesa';
import Ramo from './Ramo';
import Polluelo from './Polluelo';
import Combo from './Combo';
import Cielo from './Cielo';
import Peluchera from './Peluchera';
import Crucigrama from './Crucigrama';
import CajaFuerte from './CajaFuerte';
import Escapada from './Escapada';
import Nonograma from './Nonograma';
import Tuberias from './Tuberias';
import Foto from './Foto';
import Cena from './Cena';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Juego = ComponentType<PropsJuego<any>>;

/** tipo (columna dias.tipo) → componente. Un componente por tipo, no por día. */
export const JUEGOS: Record<string, Juego> = {
  pregunta: Pregunta,
  acertijo: Acertijo,
  ordenar: Ordenar,
  memoria: Memoria,
  sopaletras: SopaLetras,
  ahorcado: Ahorcado,
  atrapadulces: AtrapaDulces,
  rompecabezas: Rompecabezas,
  rascagana: RascaGana,
  ruleta: Ruleta,
  laberinto: Laberinto,
  diferencias: Diferencias,
  cesar: Cesar,
  emojis: Emojis,
  cronologia: Cronologia,
  cancion: Cancion,
  carta: Carta,
  colorear: Colorear,
  pizzeria: Pizzeria,
  heladero: Heladero,
  panqueques: Panqueques,
  hamburguesa: Hamburguesa,
  ramo: Ramo,
  polluelo: Polluelo,
  combo: Combo,
  cielo: Cielo,
  peluchera: Peluchera,
  crucigrama: Crucigrama,
  cajafuerte: CajaFuerte,
  escapada: Escapada,
  nonograma: Nonograma,
  tuberias: Tuberias,
  foto: Foto,
  cena: Cena,
};

export const NOMBRES_JUEGO: Record<string, string> = {
  pregunta: 'Pregunta',
  acertijo: 'Acertijo',
  ordenar: 'Ordenar',
  memoria: 'Memoria',
  sopaletras: 'Sopa de letras',
  ahorcado: 'Me quiere...',
  atrapadulces: 'Lluvia de dulces',
  rompecabezas: 'Rompecabezas',
  rascagana: 'Raspa y gana',
  ruleta: 'Ruleta',
  laberinto: 'Laberinto',
  diferencias: 'Diferencias',
  cesar: 'Mensaje en clave',
  emojis: 'Función de cine',
  cronologia: 'Cronología',
  cancion: 'Canción',
  carta: 'Carta',
  colorear: 'Pinta por números',
  pizzeria: 'La pizzería de G',
  heladero: 'Helados',
  panqueques: 'Panqueques',
  hamburguesa: 'Hamburguesa',
  ramo: 'Florería',
  polluelo: 'Mamá gallina',
  combo: 'Combo de cine',
  cielo: 'Cielo de cinco estrellas',
  peluchera: 'Peluchera',
  crucigrama: 'Crucigrama',
  cajafuerte: 'Caja fuerte',
  escapada: 'Escapada a la cocina',
  nonograma: 'Dibujos escondidos',
  tuberias: 'Enciende la brasa',
  foto: 'Foto en un parpadeo',
  cena: 'La cena de cinco tiempos',
};

/** Sprite y color de cartucho de cada tipo (sala de juegos y panel). */
export const CARTUCHOS: Record<string, { icono: string; color: string }> = {
  pregunta: { icono: 'estrella', color: 'var(--fresa)' },
  acertijo: { icono: 'buho', color: 'var(--madera)' },
  ordenar: { icono: 'estrella', color: 'var(--caramelo)' },
  memoria: { icono: 'corazon', color: 'var(--azul)' },
  sopaletras: { icono: 'nota', color: 'var(--girasol-oscuro)' },
  ahorcado: { icono: 'girasol', color: 'var(--hoja)' },
  atrapadulces: { icono: 'gomitas', color: 'var(--fresa)' },
  rompecabezas: { icono: 'girasol', color: 'var(--madera)' },
  rascagana: { icono: 'vale', color: 'var(--girasol-oscuro)' },
  ruleta: { icono: 'estrella', color: 'var(--fresa)' },
  laberinto: { icono: 'corazon', color: 'var(--hoja)' },
  diferencias: { icono: 'tulipan', color: 'var(--azul-noche)' },
  cesar: { icono: 'candado', color: 'var(--azul)' },
  emojis: { icono: 'estrella', color: 'var(--fresa)' },
  cronologia: { icono: 'sobre', color: 'var(--hoja)' },
  cancion: { icono: 'nota', color: 'var(--caramelo)' },
  carta: { icono: 'sobre', color: 'var(--fresa)' },
  colorear: { icono: 'osito', color: 'var(--azul)' },
  pizzeria: { icono: 'pizza', color: 'var(--fresa)' },
  heladero: { icono: 'helado', color: 'var(--azul-claro)' },
  panqueques: { icono: 'crepe', color: 'var(--girasol)' },
  hamburguesa: { icono: 'hamburguesa', color: 'var(--fresa)' },
  ramo: { icono: 'tulipan', color: 'var(--hoja)' },
  polluelo: { icono: 'polluelo', color: 'var(--girasol-oscuro)' },
  combo: { icono: 'palomitas', color: 'var(--fresa)' },
  cielo: { icono: 'estrella', color: 'var(--azul)' },
  peluchera: { icono: 'osito', color: 'var(--violeta-claro)' },
  crucigrama: { icono: 'lapiz', color: 'var(--caramelo)' },
  cajafuerte: { icono: 'candado', color: 'var(--azul-noche)' },
  escapada: { icono: 'luna', color: 'var(--violeta)' },
  nonograma: { icono: 'lapiz', color: 'var(--fresa)' },
  tuberias: { icono: 'llama', color: 'var(--girasol-oscuro)' },
  foto: { icono: 'camara', color: 'var(--azul-claro)' },
  cena: { icono: 'cena', color: 'var(--fresa)' },
};
