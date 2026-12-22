import { useEffect, type RefObject } from 'react';
import { esCelular } from './celular';

function sinMovimiento() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Escribe --px y --py (de −1 a 1, suavizados) en el elemento: dónde está el puntero respecto al centro
 * de la ventana. Sin puntero (celular) deriva solo, como respirando. Con movimiento reducido no hace nada.
 * El CSS usa esas variables para inclinar, desplazar y encender cosas.
 */
export function usePuntero(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || sinMovimiento() || esCelular()) return;
    let objetivoX = 0;
    let objetivoY = 0;
    let x = 0;
    let y = 0;
    let marco = 0;
    let ultimo = 0;

    function mover(e: PointerEvent) {
      ultimo = performance.now();
      objetivoX = (e.clientX / window.innerWidth) * 2 - 1;
      objetivoY = (e.clientY / window.innerHeight) * 2 - 1;
    }

    function paso(t: number) {
      if (t - ultimo > 2500) {
        objetivoX = Math.sin(t / 4300) * 0.6;
        objetivoY = Math.cos(t / 5900) * 0.4;
      }
      x += (objetivoX - x) * 0.06;
      y += (objetivoY - y) * 0.06;
      el!.style.setProperty('--px', x.toFixed(4));
      el!.style.setProperty('--py', y.toFixed(4));
      marco = requestAnimationFrame(paso);
    }

    window.addEventListener('pointermove', mover, { passive: true });
    marco = requestAnimationFrame(paso);
    return () => {
      window.removeEventListener('pointermove', mover);
      cancelAnimationFrame(marco);
    };
  }, [ref]);
}
