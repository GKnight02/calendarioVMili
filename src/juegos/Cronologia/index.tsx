import { useMemo } from 'react';
import type { PropsJuego } from '../../tipos';
import Ordenar, { type ConfigOrdenar, type ItemOrden } from '../Ordenar';

/** fotos: [{id, src}]. La respuesta son los id en orden, separados por "|" (por eso son letras sueltas). */
type Config = Partial<ConfigOrdenar> & { enunciado: string; fotos?: { id: string; src: string }[] };

/** Ordenar fotos o momentos en una línea de tiempo. */
export default function Cronologia({ config, ...props }: PropsJuego<Config>) {
  const items = useMemo<ItemOrden[]>(
    () => (config.fotos?.length ? config.fotos.map((f) => ({ texto: f.id, imagen: f.src })) : (config.items ?? [])),
    [config.fotos, config.items],
  );
  return <Ordenar {...props} config={{ ...config, items }} variante="cronologia" />;
}
