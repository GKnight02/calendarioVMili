/**
 * Minúsculas, sin tildes ni signos, espacios juntos.
 * Conserva "|" porque separa los ítems en Ordenar y Cronología.
 */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9|\s]/g, ' ')
    .replace(/\s*\|\s*/g, '|')
    .replace(/\s+/g, ' ')
    .trim();
}

export function esCorrecta(respuesta: string, validas: string[]): boolean {
  const r = normalizar(respuesta);
  if (!r) return false;
  return validas.some((v) => normalizar(v) === r);
}

/** Para el ahorcado: una letra normalizada (sin tilde), o null si no es letra/número. */
export function letraNormalizada(letra: string): string | null {
  const n = normalizar(letra).replace(/[\s|]/g, '');
  return /^[a-z0-9]$/.test(n) ? n : null;
}

/** Máscara pública del ahorcado: "_" por letra, conserva espacios. */
export function mascara(palabra: string): string {
  return normalizar(palabra).replace(/[|]/g, ' ').replace(/[a-z0-9]/g, '_');
}

/** Posiciones (en la versión normalizada) donde aparece la letra. */
export function posicionesDeLetra(palabra: string, letra: string): number[] {
  const p = normalizar(palabra);
  const out: number[] = [];
  for (let i = 0; i < p.length; i++) if (p[i] === letra) out.push(i);
  return out;
}

/** Comparación de longitud constante para secretos. */
export function igualSeguro(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  const n = Math.max(ea.length, eb.length);
  for (let i = 0; i < n; i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
}
