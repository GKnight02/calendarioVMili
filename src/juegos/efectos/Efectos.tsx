import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import estilos from './Efectos.module.css';

type Efecto = {
  id: number;
  x: number;
  y: number;
  texto?: string;
  color: string;
  cantidad: number;
  grande: boolean;
};

const COLORES = ['var(--girasol)', 'var(--hueso)', 'var(--fresa)', 'var(--azul-claro)'];

/**
 * Estallidos de cuadritos y textos que suben ("+1", "¡Combo!").
 * Las posiciones van en píxeles respecto del contenedor (position: relative).
 */
export function useEfectos() {
  const [efectos, setEfectos] = useState<Efecto[]>([]);
  const siguiente = useRef(0);
  const temporizadores = useRef<number[]>([]);

  useEffect(() => () => temporizadores.current.forEach((t) => window.clearTimeout(t)), []);

  const lanzar = useCallback(
    (x: number, y: number, opciones: { texto?: string; color?: string; cantidad?: number; grande?: boolean } = {}) => {
      const id = siguiente.current++;
      setEfectos((e) => [
        ...e.slice(-12),
        {
          id,
          x,
          y,
          texto: opciones.texto,
          color: opciones.color ?? COLORES[id % COLORES.length],
          cantidad: opciones.cantidad ?? 10,
          grande: !!opciones.grande,
        },
      ]);
      temporizadores.current.push(window.setTimeout(() => setEfectos((e) => e.filter((x) => x.id !== id)), 1000));
    },
    [],
  );

  /** Lanza un efecto en el centro de un elemento, relativo a su contenedor. */
  const lanzarEn = useCallback(
    (el: Element | null, contenedor: Element | null, opciones?: Parameters<typeof lanzar>[2]) => {
      if (!el || !contenedor) return;
      const a = el.getBoundingClientRect();
      const b = contenedor.getBoundingClientRect();
      lanzar(a.left - b.left + a.width / 2, a.top - b.top + a.height / 2, opciones);
    },
    [lanzar],
  );

  return { efectos, lanzar, lanzarEn };
}

export function CapaEfectos({ efectos }: { efectos: Efecto[] }) {
  return (
    <div className={estilos.capa} aria-hidden="true">
      {efectos.map((e) => (
        <div key={e.id} className={estilos.efecto} style={{ left: e.x, top: e.y }}>
          {Array.from({ length: e.cantidad }, (_, i) => {
            const angulo = (360 / e.cantidad) * i + (e.id * 37) % 30;
            const distancia = (e.grande ? 70 : 38) + ((i * 53 + e.id * 11) % 24);
            return (
              <span
                key={i}
                className={estilos.chispa}
                style={
                  {
                    '--a': `${angulo}deg`,
                    '--d': `${distancia}px`,
                    background: i % 3 === 0 ? 'var(--hueso)' : e.color,
                    width: i % 2 ? 4 : 6,
                    height: i % 2 ? 4 : 6,
                  } as CSSProperties
                }
              />
            );
          })}
          {e.texto && (
            <span className={estilos.texto} style={{ color: e.color }}>
              {e.texto}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
