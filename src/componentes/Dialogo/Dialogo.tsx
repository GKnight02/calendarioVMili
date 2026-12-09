import { useEffect, useRef, useState } from 'react';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import estilos from './Dialogo.module.css';

type Props = {
  texto: string;
  /** Sprite que habla, a la izquierda. */
  personaje?: string;
  nombre?: string;
  /** Milisegundos por letra. */
  velocidad?: number;
  variante?: 'noche' | 'papel';
  sonido?: boolean;
  onTerminar?: () => void;
  className?: string;
};

function sinMovimiento() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Caja de diálogo estilo RPG: el texto aparece letra por letra. Tocar la completa. */
export function Dialogo({ texto, personaje, nombre, velocidad = 28, variante = 'noche', sonido = true, onTerminar, className }: Props) {
  const [visibles, setVisibles] = useState(() => (sinMovimiento() ? texto.length : 0));
  const terminar = useRef(onTerminar);
  terminar.current = onTerminar;
  const completo = visibles >= texto.length;

  useEffect(() => {
    setVisibles(sinMovimiento() ? texto.length : 0);
  }, [texto]);

  useEffect(() => {
    if (completo) {
      terminar.current?.();
      return;
    }
    const t = window.setTimeout(() => {
      setVisibles((v) => {
        const siguiente = v + 1;
        if (sonido && siguiente % 3 === 0 && texto[siguiente] !== ' ') tocar('letra');
        return siguiente;
      });
    }, /[.,!?¿¡:;]/.test(texto[visibles - 1] ?? '') ? velocidad * 6 : velocidad);
    return () => window.clearTimeout(t);
  }, [visibles, completo, texto, velocidad, sonido]);

  return (
    <div
      className={`${estilos.dialogo} ${estilos[variante]} ${className ?? ''}`}
      onClick={() => setVisibles(texto.length)}
      role="group"
    >
      {personaje && (
        <div className={estilos.retrato}>
          <Sprite dibujo={personaje} />
        </div>
      )}
      <div className={estilos.contenido}>
        {nombre && <p className={estilos.nombre}>{nombre}</p>}
        <p className={estilos.texto} aria-hidden="true">
          {texto.slice(0, visibles)}
          <span className={estilos.resto}>{texto.slice(visibles)}</span>
        </p>
        <p className="solo-lector" aria-live="polite">
          {texto}
        </p>
        {completo && <span className={estilos.flecha} aria-hidden="true" />}
      </div>
    </div>
  );
}
