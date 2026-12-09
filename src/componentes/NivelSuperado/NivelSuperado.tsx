import { type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Sprite } from '../../sprites/Sprite';
import { Confeti } from '../Confeti/Confeti';
import estilos from './NivelSuperado.module.css';

const TEXTO = '¡Nivel superado!';

/** Pantalla de victoria entre el acierto y el vale, como al pasar de nivel. */
export function NivelSuperado({ dia, premio }: { dia: number; premio?: string }) {
  // En <body>: ningún contenedor con transform puede recortar el velo.
  return createPortal(
    <div className={estilos.velo} role="status" aria-live="assertive">
      <Confeti cantidad={48} />
      <div className={estilos.centro}>
        <span className={estilos.rayos} aria-hidden="true" />
        <div className={estilos.estrellas} aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <Sprite key={i} dibujo="estrella" className={estilos.estrella} style={{ '--i': i } as CSSProperties} />
          ))}
        </div>
        <p className={estilos.texto}>
          {[...TEXTO].map((c, i) => (
            <span key={i} style={{ '--i': i } as CSSProperties}>
              {c === ' ' ? ' ' : c}
            </span>
          ))}
        </p>
        <p className={estilos.dia}>Día {dia} completado</p>
        {premio && <Sprite dibujo={premio} className={estilos.premio} />}
      </div>
    </div>,
    document.body,
  );
}
