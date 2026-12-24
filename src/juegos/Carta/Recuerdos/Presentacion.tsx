import { memo, type CSSProperties } from 'react';
import { FOTOS } from './fotos';
import { Imagen } from './Imagen';
import estilos from './Presentacion.module.css';

/**
 * Cómo se acomoda cada cuadro en el espacio (x, ex, ox en vw; y, ey, oy en vh):
 * dónde se queda, de dónde llega, hacia dónde se aleja, cuánto se gira y qué marco lleva.
 */
type Colocacion = { x: number; y: number; ry: number; rz: number; ex: number; ey: number; ox: number; oy: number; marco: 'polaroid' | 'madera' | 'cinta' };

const COLOCACIONES: Colocacion[] = [
  { x: -14, y: -3, ry: 14, rz: -3, ex: -80, ey: 12, ox: 38, oy: -18, marco: 'polaroid' },
  { x: 16, y: -1, ry: -16, rz: 2.5, ex: 80, ey: -34, ox: -42, oy: 22, marco: 'madera' },
  { x: -3, y: -4, ry: 7, rz: -1.5, ex: 6, ey: 78, ox: -8, oy: -46, marco: 'cinta' },
  { x: 20, y: 0, ry: -22, rz: 4, ex: 74, ey: 64, ox: -64, oy: -34, marco: 'polaroid' },
  { x: -20, y: -2, ry: 20, rz: -4, ex: -74, ey: -62, ox: 52, oy: 32, marco: 'madera' },
  { x: 7, y: -4, ry: -9, rz: 1, ex: -6, ey: -78, ox: 6, oy: 44, marco: 'cinta' },
  { x: -11, y: 1, ry: 24, rz: -2, ex: -92, ey: 4, ox: 60, oy: 6, marco: 'polaroid' },
  { x: 13, y: -3, ry: -12, rz: 3, ex: 90, ey: 14, ox: -56, oy: -6, marco: 'madera' },
];

/** Cuántos cuadros se ven a la vez: el actual y los que se van alejando hacia el fondo. */
const VISIBLES = 3;

/** `actual` es el índice de la foto que toca (-1 = todavía ninguna). Memo: no se repinta con cada refresco de la letra. */
function PresentacionBase({ actual }: { actual: number }) {
  const cuadros = [];
  for (let edad = VISIBLES; actual >= 0 && edad >= 0; edad--) {
    const i = actual - edad;
    if (i < 0) continue;
    const c = COLOCACIONES[i % COLOCACIONES.length];
    const estilo = {
      '--x': `${c.x}vw`,
      '--y': `${c.y}vh`,
      '--ry': `${c.ry}deg`,
      '--rz': `${c.rz}deg`,
      '--ex': `${c.ex}vw`,
      '--ey': `${c.ey}vh`,
      '--ox': `${c.ox}vw`,
      '--oy': `${c.oy}vh`,
      '--dur': `${9 + (i % 4) * 2}s`,
    } as CSSProperties;
    const foto = FOTOS[i];
    cuadros.push(
      <div key={i} className={`${estilos.cuadro} ${estilos[`edad${Math.min(edad, 3)}`]}`} style={estilo}>
        <div className={estilos.flota}>
          <figure className={`${estilos.marco} ${estilos[c.marco]}`}>
            {/* El reflejo vive dentro de la foto y se recorta con ella: el marco de cinta no recorta nada. */}
            <div className={estilos.lamina}>
              <Imagen foto={foto} className={estilos.foto} />
              <span className={estilos.brillo} />
            </div>
            {c.marco === 'polaroid' && foto.src && foto.texto && <figcaption>{foto.texto}</figcaption>}
          </figure>
        </div>
      </div>,
    );
  }
  return (
    <div className={estilos.mundo}>
      <div className={estilos.balanceo}>{cuadros}</div>
    </div>
  );
}

export const Presentacion = memo(PresentacionBase);
