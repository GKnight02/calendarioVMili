/**
 * Modo ligero del recopilatorio: en celulares (y equipos modestos) se conservan todas las escenas y detalles,
 * pero se quitan los efectos que más cuestan al pintar (desenfoques, brillos animados, capas decorativas
 * repetidas) y se actualiza la letra con menos frecuencia. En PC todo queda como siempre.
 */

export type Entorno = {
  /** Resultado de matchMedia para cada consulta. */
  media: (consulta: string) => boolean;
  nucleos?: number;
  memoriaGb?: number;
  /** Valor de ?ligero= en la dirección ('1' lo fuerza, '0' lo apaga). */
  forzar?: string | null;
};

export function esLigero(e: Entorno): boolean {
  if (e.forzar === '1') return true;
  if (e.forzar === '0') return false;
  const tactil = e.media('(pointer: coarse)') && e.media('(hover: none)');
  const chico = e.media('(max-width: 700px)');
  const modesto = (e.nucleos ?? 8) <= 4 || (e.memoriaGb ?? 8) <= 4;
  return tactil || chico || modesto;
}

/** Lee el navegador de verdad. Sin ventana (pruebas, servidor) devuelve false. */
export function detectarLigero(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return esLigero({
    media: (c) => window.matchMedia(c).matches,
    nucleos: navigator.hardwareConcurrency,
    memoriaGb: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    forzar: new URLSearchParams(window.location.search).get('ligero'),
  });
}

/** Cada cuántos ms se refresca la letra y las fotos (0 = en cada cuadro). */
export const REFRESCO_MS = { ligero: 100, completo: 0 } as const;

/** Decide si toca refrescar: siempre la primera vez (-Infinity) y cuando se retrocede (saltos de tiempo). */
export function tocaRefrescar(t: number, ultimo: number, cada: number): boolean {
  return t < ultimo || t - ultimo >= cada;
}

/** Avance de la canción en pasos de 0,5 % (completo) o 1 % (ligero), en la escala 0-200 del fondo. */
export function pasoFondo(progreso: number, ligero: boolean): number {
  const p = Math.min(1, Math.max(0, progreso));
  return ligero ? Math.round(p * 100) * 2 : Math.round(p * 200);
}
