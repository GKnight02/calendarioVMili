import { useCallback, useEffect, useState } from 'react';

/**
 * Pantalla completa del recopilatorio en celulares: la barra del navegador tapa parte de la escena,
 * así que antes de reproducir se pide pantalla completa. Donde el navegador no la permite (el iPhone
 * solo la da a los videos) o la rechaza, no se bloquea: se deja reproducir igual.
 */

type DocumentoWebkit = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> | void };
type ElementoWebkit = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

export type EntornoPantalla = {
  media: (consulta: string) => boolean;
  /** El navegador ofrece requestFullscreen (con o sin prefijo). */
  soporta: boolean;
};

/** Se pide en celulares (táctiles o de pantalla chica) cuyo navegador sí permite pantalla completa. */
export function pidePantallaCompleta(e: EntornoPantalla): boolean {
  if (!e.soporta) return false;
  const tactil = e.media('(pointer: coarse)') && e.media('(hover: none)');
  return tactil || e.media('(max-width: 700px)');
}

function elementoEnPantallaCompleta(): Element | null {
  const d = document as DocumentoWebkit;
  return d.fullscreenElement ?? d.webkitFullscreenElement ?? null;
}

function soportaPantallaCompleta(): boolean {
  const raiz = document.documentElement as ElementoWebkit;
  const d = document as Document & { webkitFullscreenEnabled?: boolean };
  return (typeof raiz.requestFullscreen === 'function' || typeof raiz.webkitRequestFullscreen === 'function') && (d.fullscreenEnabled ?? d.webkitFullscreenEnabled ?? true);
}

export function usePantallaCompleta() {
  const [pide] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && pidePantallaCompleta({ media: (c) => window.matchMedia(c).matches, soporta: soportaPantallaCompleta() }));
  const [activa, setActiva] = useState(() => typeof document !== 'undefined' && !!elementoEnPantallaCompleta());
  /** El navegador la rechazó: se deja seguir sin ella. */
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    const cambio = () => setActiva(!!elementoEnPantallaCompleta());
    document.addEventListener('fullscreenchange', cambio);
    document.addEventListener('webkitfullscreenchange', cambio);
    return () => {
      document.removeEventListener('fullscreenchange', cambio);
      document.removeEventListener('webkitfullscreenchange', cambio);
    };
  }, []);

  // Al salir del recopilatorio se devuelve la pantalla como estaba.
  useEffect(
    () => () => {
      if (!elementoEnPantallaCompleta()) return;
      const d = document as DocumentoWebkit;
      Promise.resolve(d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.()).catch(() => {});
    },
    [],
  );

  /** Debe llamarse desde un toque (el navegador solo la concede así). */
  const pedir = useCallback(() => {
    const raiz = document.documentElement as ElementoWebkit;
    try {
      const r = raiz.requestFullscreen ? raiz.requestFullscreen({ navigationUI: 'hide' }) : raiz.webkitRequestFullscreen?.();
      Promise.resolve(r).catch(() => setFallo(true));
      // Algunos Safari con prefijo no avisan si la rechazan: si no llegó en un rato, se sigue sin ella.
      window.setTimeout(() => {
        if (!elementoEnPantallaCompleta()) setFallo(true);
      }, 1500);
    } catch {
      setFallo(true);
    }
  }, []);

  return {
    /** Hay que pedirla antes de reproducir. */
    falta: pide && !activa && !fallo,
    pedir,
  };
}
