import { useMemo, type CSSProperties } from 'react';
import { Sprite } from '../../sprites/Sprite';
import { generarGirasol } from '../../sprites/dibujos/girasol';
import estilos from './Girasol.module.css';

type Props = {
  completados: number;
  /** Muestra la barra de 25 cuadritos y el texto debajo. */
  conProgreso?: boolean;
  className?: string;
};

export function Girasol({ completados, conProgreso = true, className }: Props) {
  const dibujo = useMemo(() => generarGirasol(completados), [completados]);
  const florecio = completados >= 25;

  return (
    <figure className={`${estilos.girasol} ${florecio ? estilos.florecio : ''} ${className ?? ''}`}>
      <div className={estilos.planta}>
        <Sprite dibujo={dibujo} titulo={`Girasol con ${completados} de 25 días`} />
        {florecio && (
          <>
            <span className={`${estilos.brillo} ${estilos.b1}`} />
            <span className={`${estilos.brillo} ${estilos.b2}`} />
            <span className={`${estilos.brillo} ${estilos.b3}`} />
          </>
        )}
      </div>
      {conProgreso && (
        <figcaption className={estilos.pie}>
          <span className={estilos.barra} aria-hidden="true">
            {Array.from({ length: 25 }, (_, i) => (
              <span key={i} className={i < completados ? estilos.lleno : ''} style={{ '--i': i } as CSSProperties} />
            ))}
          </span>
          <span className={estilos.texto}>
            {florecio ? '¡Floreció!' : `${completados} de 25`}
          </span>
        </figcaption>
      )}
    </figure>
  );
}
