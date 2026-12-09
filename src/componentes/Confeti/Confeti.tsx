import { useMemo, type CSSProperties } from 'react';
import estilos from './Confeti.module.css';

const COLORES = ['var(--girasol)', 'var(--fresa)', 'var(--hueso)', 'var(--azul-claro)', 'var(--hoja)'];

/** Estallido de cuadritos de colores que suben, giran y caen. */
export function Confeti({ cantidad = 36 }: { cantidad?: number }) {
  const piezas = useMemo(
    () =>
      Array.from({ length: cantidad }, (_, i) => ({
        id: i,
        x: 35 + Math.floor(Math.random() * 30),
        color: COLORES[i % COLORES.length],
        retraso: Math.floor(Math.random() * 250),
        duracion: 1600 + Math.floor(Math.random() * 1200),
        ancho: Math.random() > 0.6 ? 8 : 4,
        alto: Math.random() > 0.5 ? 4 : 8,
        deriva: Math.floor(Math.random() * 520) - 260,
        salto: -(120 + Math.floor(Math.random() * 220)),
        giro: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.floor(Math.random() * 540)),
      })),
    [cantidad],
  );
  return (
    <div className={estilos.confeti} aria-hidden="true">
      {piezas.map((p) => (
        <span
          key={p.id}
          style={
            {
              left: `${p.x}%`,
              width: p.ancho,
              height: p.alto,
              background: p.color,
              animationDelay: `${p.retraso}ms`,
              animationDuration: `${p.duracion}ms`,
              '--deriva': `${p.deriva}px`,
              '--salto': `${p.salto}px`,
              '--giro': `${p.giro}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
