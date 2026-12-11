import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import estilos from './Ajustar.module.css';

type Props = {
  /** Ancho natural del contenido, en px: el contenido se arma a este ancho y luego se encoge o agranda. */
  ancho: number;
  /** Cuánto se permite agrandar en pantallas enormes. */
  max?: number;
  children: ReactNode;
};

/**
 * Hace que un contenido de tamaño fijo (el estante 3D) quepa entero en el espacio que le deja la
 * pantalla, sin barras de desplazamiento: mide el hueco disponible y lo escala centrado.
 * El contenido se dibuja siempre con sus medidas naturales, así sus sprites no cambian de escala entera.
 */
export function Ajustar({ ancho, max = 1.3, children }: Props) {
  const marco = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLDivElement>(null);
  const [factor, setFactor] = useState(1);

  useLayoutEffect(() => {
    const m = marco.current;
    const l = lienzo.current;
    if (!m || !l) return;
    const medir = () => {
      if (!m.clientWidth || !m.clientHeight || !l.offsetHeight) return;
      const f = Math.min(m.clientWidth / ancho, m.clientHeight / l.offsetHeight, max);
      setFactor(Math.max(0.2, Math.floor(f * 100) / 100));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(m);
    ro.observe(l);
    return () => ro.disconnect();
  }, [ancho, max]);

  return (
    <div ref={marco} className={estilos.marco}>
      <div ref={lienzo} className={estilos.lienzo} style={{ width: ancho, '--f': factor } as CSSProperties}>
        {children}
      </div>
    </div>
  );
}
