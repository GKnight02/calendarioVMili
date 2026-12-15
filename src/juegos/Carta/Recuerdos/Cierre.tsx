import { useEffect, type CSSProperties } from 'react';
import { Sprite } from '../../../sprites/Sprite';
import { tocar } from '../../../hooks/useSonido';
import estilos from './Cierre.module.css';

/** Si no hay audio que esperar, cuánto dura el cierre. */
export const DURACION_CIERRE_MS = 7500;
/** Cuánto se queda el cierre tras acabar la canción, para que no se corte de golpe. */
const COLA_MS = 2500;

const CORAZONES = Array.from({ length: 16 }, (_, i) => ({
  x: (i * 29 + 6) % 96,
  dur: 6 + ((i * 3) % 5),
  ret: -((i * 7) % 9),
  esc: i % 3 === 0 ? 3 : 2,
}));

/**
 * Cierre de la canción: tras el último verso queda una pausa y aquí se dice, en grande,
 * "Te quiero Milagros" con un corazón latiendo. Dura lo que dure la canción y luego pasa solo a la pizarra.
 */
export function Cierre({ cancionTermino, sinAudio, onTerminar }: { cancionTermino: boolean; sinAudio: boolean; onTerminar: () => void }) {
  useEffect(() => {
    tocar('premio');
  }, []);

  // Se queda hasta que acabe la canción; solo sin audio usa un tiempo fijo.
  useEffect(() => {
    if (!cancionTermino && !sinAudio) return;
    const id = window.setTimeout(onTerminar, cancionTermino ? COLA_MS : DURACION_CIERRE_MS);
    return () => window.clearTimeout(id);
  }, [cancionTermino, sinAudio, onTerminar]);

  return (
    <div className={estilos.cierre} role="status" aria-label="Te quiero Milagros">
      <div className={estilos.lluvia} aria-hidden="true">
        {CORAZONES.map((c, i) => (
          <span key={i} style={{ left: `${c.x}%`, animationDuration: `${c.dur}s`, animationDelay: `${c.ret}s` } as CSSProperties}>
            <Sprite dibujo="corazon" escala={c.esc} />
          </span>
        ))}
      </div>

      <div className={estilos.centro}>
        <span className={estilos.halo} aria-hidden="true" />
        <span className={estilos.corazon} aria-hidden="true">
          <Sprite dibujo="corazon" escala={14} />
        </span>
        <p className={estilos.teQuiero}>
          {'Te quiero'.split('').map((l, i) => (
            <span key={i} style={{ '--i': i } as CSSProperties}>
              {l === ' ' ? ' ' : l}
            </span>
          ))}
        </p>
        <p className={estilos.nombre}>Milagros</p>
        <span className={estilos.filete} aria-hidden="true" />
      </div>
    </div>
  );
}
