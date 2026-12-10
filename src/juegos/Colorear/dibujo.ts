/** Lógica sin React (se prueba en tests): colores numerados y celdas que hay que pintar. */
export function prepararDibujo(filas: readonly string[], nombres: Record<string, string> = {}) {
  const usados = [...new Set(filas.join('').replace(/\./g, ''))];
  const orden = [...Object.keys(nombres).filter((c) => usados.includes(c)), ...usados.filter((c) => !(c in nombres))];
  const celdas = filas.flatMap((f, y) => [...f].map((c, x) => ({ x, y, c }))).filter((k) => k.c !== '.');
  return { colores: orden, celdas, ancho: filas[0]?.length ?? 0, alto: filas.length };
}
