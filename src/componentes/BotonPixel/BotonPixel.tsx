import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { Sprite } from '../../sprites/Sprite';
import { tocar, type NombreSonido } from '../../hooks/useSonido';
import estilos from './BotonPixel.module.css';

type Variante = 'primario' | 'secundario' | 'noche' | 'fresa' | 'hoja';
type Tamano = 'chico' | 'normal' | 'grande';

type Comunes = {
  variante?: Variante;
  tamano?: Tamano;
  /** Nombre de sprite que va antes del texto. */
  icono?: string;
  /** Ocupa todo el ancho disponible. */
  ancho?: boolean;
  sonido?: NombreSonido | false;
  children?: ReactNode;
};

function clases({ variante = 'primario', tamano = 'normal', ancho }: Comunes, extra?: string) {
  return [estilos.boton, estilos[variante], estilos[tamano], ancho ? estilos.ancho : '', extra ?? ''].join(' ');
}

export function BotonPixel({
  variante,
  tamano,
  icono,
  ancho,
  sonido = 'click',
  children,
  className,
  onClick,
  type = 'button',
  ...resto
}: Comunes & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={clases({ variante, tamano, ancho }, className)}
      onClick={(e) => {
        if (sonido) tocar(sonido);
        onClick?.(e);
      }}
      {...resto}
    >
      {icono && <Sprite dibujo={icono} className={estilos.icono} />}
      {children && <span>{children}</span>}
    </button>
  );
}

export function EnlacePixel({
  variante,
  tamano,
  icono,
  ancho,
  sonido = 'click',
  children,
  className,
  onClick,
  ...resto
}: Comunes & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      className={clases({ variante, tamano, ancho }, className)}
      onClick={(e) => {
        if (sonido) tocar(sonido);
        onClick?.(e);
      }}
      {...resto}
    >
      {icono && <Sprite dibujo={icono} className={estilos.icono} />}
      {children && <span>{children}</span>}
    </a>
  );
}
