/** Azar con y sin semilla. Sin React: se puede probar y usar desde cualquier lado. */

/** Generador con semilla (para que el tablero sea siempre el mismo ese día). */
export function aleatorio(semilla: number) {
  let s = Math.abs(Math.floor(semilla)) % 2147483646 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function barajar<T>(lista: T[], azar: () => number = Math.random): T[] {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Semilla a partir de un texto. */
export function semillaDe(texto: string): number {
  let h = 7;
  for (const c of texto) h = (h * 31 + c.charCodeAt(0)) % 2147483646;
  return h || 1;
}
