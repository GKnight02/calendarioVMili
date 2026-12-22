import { useEffect, type RefObject } from 'react';

/** Las animaciones de la historia del parque duran 16 s y van coordinadas: no se pausan por separado. */
const COORDINADAS = /(^|, )16s(,|$)/;

/** Más de estos px de desplazamiento = el elemento viaja (avión, aves, coches, peatones) y entra solo a la pantalla. */
const VIAJE_PX = 40;

function viaja(el: Element) {
  return el.getAnimations().some((a) =>
    (a.effect as KeyframeEffect).getKeyframes().some((k) => {
      const movimiento = `${k.transform ?? ''} ${k.translate ?? ''}`;
      return [...movimiento.matchAll(/(-?[\d.]+)(px|vw|vh)/g)].some((m) => Math.abs(Number(m[1])) > VIAJE_PX);
    }),
  );
}

/**
 * La escena es una tira de cuatro pantallas de ancho: lo que está fuera de la pantalla se pausa
 * (marca data-fuera) y se reanuda poco antes de entrar. Lo que viaja con su propia animación nunca se pausa:
 * quieto afuera, no llegaría a entrar. No cambia nada de lo que se ve.
 */
export function usePausarFueraDeVista(ref: RefObject<HTMLElement | null>, activo: boolean) {
  useEffect(() => {
    const raiz = ref.current;
    if (!activo || !raiz || typeof IntersectionObserver === 'undefined') return;
    const vigia = new IntersectionObserver(
      (entradas) => entradas.forEach((e) => e.target.toggleAttribute('data-fuera', !e.isIntersecting)),
      { root: raiz, rootMargin: '0px 20%' },
    );
    raiz.querySelectorAll('*').forEach((el) => {
      const { animationName, animationDuration } = getComputedStyle(el);
      if (animationName !== 'none' && !COORDINADAS.test(animationDuration) && !viaja(el)) vigia.observe(el);
    });
    return () => vigia.disconnect();
  }, [ref, activo]);
}
