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
};

export const NOMBRES_JUEGO: Record<string, string> = {
  pregunta: 'Pregunta',
  acertijo: 'Acertijo',
  ordenar: 'Ordenar',
  memoria: 'Memoria',
  sopaletras: 'Sopa de letras',
  ahorcado: 'Ahorcado',
  atrapadulces: 'Lluvia de dulces',
  rompecabezas: 'Rompecabezas',
  rascagana: 'Raspa y gana',
  ruleta: 'Ruleta',
  laberinto: 'Laberinto',
  diferencias: 'Diferencias',
  cesar: 'Mensaje en clave',
  emojis: 'Emojis',
  cronologia: 'Cronología',
  cancion: 'Canción',
  carta: 'Carta',
};
