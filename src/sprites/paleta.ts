/** Letra → color. Los mismos 12 colores de tokens.css; '.' es transparente. */
export const PALETA: Record<string, string> = {
  N: '#14121a', // noche
  A: '#1f2a4d', // azul-noche
  B: '#3b5ba5', // azul
  C: '#7fa3d9', // azul-claro
  M: '#6b4226', // madera
  K: '#a8703a', // caramelo
  E: '#f2e6c9', // crema
  W: '#fff8ea', // hueso
  Y: '#f4c430', // girasol
  O: '#c98f1c', // girasol-oscuro
  R: '#d94a5a', // fresa
  H: '#4f7a3a', // hoja
};

export type Dibujo = readonly string[];

/** Cambia letras por otras (p. ej. cajas de otro color). */
export function recolorear(dibujo: Dibujo, cambios: Record<string, string>): string[] {
  return dibujo.map((fila) => [...fila].map((c) => cambios[c] ?? c).join(''));
}

/** Copia del dibujo con píxeles sueltos cambiados: [x, y, letra]. */
export function conPixeles(dibujo: Dibujo, pixeles: [number, number, string][]): string[] {
  const g = dibujo.map((f) => [...f]);
  for (const [x, y, c] of pixeles) if (g[y] && x >= 0 && x < g[y].length) g[y][x] = c;
  return g.map((f) => f.join(''));
}
