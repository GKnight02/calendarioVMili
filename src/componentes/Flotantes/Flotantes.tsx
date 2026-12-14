import type { CSSProperties } from 'react';
import { Sprite } from '../../sprites/Sprite';
import estilos from './Flotantes.module.css';

export type PiezaFlotante = {
  sprite: string;
  /** Posición en % del contenedor. */
  x: number;
  y: number;
  /** Profundidad: cuanto mayor, más se desplaza con el puntero (como si estuviera más cerca). */
  prof: number;
  /** Escala entera del sprite (1 a 3). */
  escala?: number;
  /** Segundos que tarda en subir y bajar. */
  dur?: number;
  /** Gira sobre sí misma en perspectiva, como una moneda. */
  gira?: boolean;
};

/**
 * Sprites que flotan a distintas profundidades. Se desplazan con --px y --py (hooks/usePuntero)
 * del ancestro más cercano que los defina. Decorativos: no reciben clics ni los lee el lector de pantalla.
 */
export function Flotantes({ piezas, className }: { piezas: PiezaFlotante[]; className?: string }) {
  return (
    <div className={`${estilos.capa} ${className ?? ''}`} aria-hidden="true">
      {piezas.map((p, i) => (
        <span
          key={i}
          className={estilos.pieza}
          style={{ left: `${p.x}%`, top: `${p.y}%`, '--prof': p.prof } as CSSProperties}
        >
          <span
            className={`${estilos.cuerpo} ${p.gira ? estilos.gira : ''}`}
            style={{ '--dur': `${p.dur ?? 6 + (i % 4)}s`, '--retraso': `${-(i * 1.7)}s` } as CSSProperties}
          >
            <Sprite dibujo={p.sprite} escala={p.escala ?? 2} />
          </span>
        </span>
      ))}
    </div>
  );
}
