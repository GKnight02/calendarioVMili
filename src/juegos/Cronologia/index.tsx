import type { PropsJuego } from '../../tipos';
import Ordenar, { type ConfigOrdenar } from '../Ordenar';

/** Ordenar momentos en una línea de tiempo. Respuesta: textos en orden, separados por "|". */
export default function Cronologia(props: PropsJuego<ConfigOrdenar>) {
  return <Ordenar {...props} variante="cronologia" />;
}
