/** Cifrado César, sin React: se prueba en tests. */
export const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function sinTildes(t: string) {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
}

/** Corre cada letra `giro` lugares hacia atrás (lo que muestra el disco girado `giro`). */
export function descifrar(texto: string, giro: number) {
  return [...sinTildes(texto)]
    .map((c) => {
      const i = ABC.indexOf(c);
      return i < 0 ? c : ABC[(((i - giro) % 26) + 26) % 26];
    })
    .join('');
}
