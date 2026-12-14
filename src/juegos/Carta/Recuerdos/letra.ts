/** Letra sincronizada: une los tiempos de un .lrc (original) con la traducción al español, línea por línea. */
export type LineaLetra = {
  ms: number;
  /** Texto principal (español; si falta la traducción, el original). Vacío = pausa instrumental. */
  es: string;
  /** Original, para mostrar pequeño debajo. */
  original: string;
};

const MARCA = /^\[(\d+):(\d+(?:\.\d+)?)\]\s?(.*)$/;

export function unirLetra(lrc: string, traduccion: string): { lineas: LineaLetra[]; avisos: string[] } {
  const espanol = traduccion
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const lineas: LineaLetra[] = [];
  let siguiente = 0;
  for (const cruda of lrc.split(/\r?\n/)) {
    const m = cruda.trim().match(MARCA);
    if (!m) continue;
    const ms = Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000);
    const original = m[3].trim();
    if (!original) {
      lineas.push({ ms, es: '', original: '' });
      continue;
    }
    lineas.push({ ms, es: espanol[siguiente++] ?? original, original });
  }
  lineas.sort((a, b) => a.ms - b.ms);
  const avisos: string[] = [];
  if (espanol.length !== siguiente) avisos.push(`Traducción: ${espanol.length} renglones, se esperaban ${siguiente}`);
  return { lineas, avisos };
}

/** Índice de la línea que suena en `ms` (-1 si aún no empieza). */
export function lineaActiva(lineas: LineaLetra[], ms: number): number {
  let r = -1;
  for (let i = 0; i < lineas.length && lineas[i].ms <= ms; i++) r = i;
  return r;
}

/** Índice de la foto según el tiempo del audio: reparto en partes iguales entre 0 y `finMs`. */
export function indiceFoto(ms: number, total: number, finMs: number): number {
  if (total <= 0 || finMs <= 0) return 0;
  return Math.min(total - 1, Math.max(0, Math.floor(ms / (finMs / total))));
}
