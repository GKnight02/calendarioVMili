import type { HTMLAttributes, ReactNode } from 'react';
import estilos from './MarcoPixel.module.css';

type Props = HTMLAttributes<HTMLElement> & {
  variante?: 'papel' | 'noche' | 'madera' | 'cielo';
  como?: 'div' | 'section' | 'article';
  relleno?: 'chico' | 'normal' | 'grande';
  children: ReactNode;
};

/** Panel con borde de 4 px y esquinas mordidas. */
export function MarcoPixel({ variante = 'papel', como = 'div', relleno = 'normal', className, children, ...resto }: Props) {
  const Etiqueta = como;
  return (
    <Etiqueta className={`${estilos.marco} ${estilos[variante]} ${estilos[relleno]} ${className ?? ''}`} {...resto}>
      {children}
    </Etiqueta>
  );
}
