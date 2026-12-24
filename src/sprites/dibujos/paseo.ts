/**
 * El caballero G y la princesa caminando de perfil (mirando a la derecha), 4 cuadros cada uno.
 * Los usa el diorama de la carta. Para que miren a la izquierda, se voltean con CSS.
 * Aparte, la princesa de frente (32x32), del mismo tamaño que el caballero G de la última página.
 * Su pelo es castaño oscuro (M) con mechas claras (K) y puntas doradas (O).
 */
const ANCHO = 18;
const ALTO = 25;

type Pintar = (x: number, y: number, w: number, h: number, c: string) => void;

function armar(dibujar: (r: Pintar) => void, ancho = ANCHO, alto = ALTO): string[] {
  const g = Array.from({ length: alto }, () => Array<string>(ancho).fill('.'));
  dibujar((x, y, w, h, c) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j]?.[i] !== undefined) g[j][i] = c;
  });
  // contorno noche alrededor de todo lo pintado
  const lleno = (x: number, y: number) => !!g[y]?.[x] && g[y][x] !== '.' && g[y][x] !== 'N';
  return g.map((fila, y) =>
    fila.map((c, x) => (c === '.' && (lleno(x - 1, y) || lleno(x + 1, y) || lleno(x, y - 1) || lleno(x, y + 1)) ? 'N' : c)).join(''),
  );
}

/** Cuadro 0 y 2: zancada. 1 y 3: pies juntos y el cuerpo sube un píxel. */
const paso = (n: number) => ({ sube: n % 2, zancada: n % 2 === 0, cambio: n === 2 });

function caballero(n: number) {
  const { sube, zancada, cambio } = paso(n);
  return armar((r) => {
    const y = 1 - sube;
    // capa al viento: la punta ondea
    const vuelo = [0, 1, 2, 1][n];
    r(5, y + 10, 3, 4, 'R');
    r(4, y + 12, 3, 4, 'R');
    r(3, y + 14, 3, 4, 'R');
    r(3 - vuelo, y + 16 + (n === 3 ? 1 : 0), 3, 2, 'R');
    r(5, y + 11, 1, 5, 'M');
    // piernas
    if (zancada) {
      r(6, 18, 3, 3, cambio ? 'B' : 'A');
      r(5, 21, 3, 2, 'M');
      r(10, 18, 3, 3, cambio ? 'A' : 'B');
      r(11, 21, 4, 2, 'M');
    } else {
      r(8, 17, 3, 4, 'B');
      r(8, 21, 4, 2 - (n === 3 ? 1 : 0), 'M');
    }
    // torso
    r(7, y + 10, 6, 8, 'C');
    r(7, y + 10, 2, 8, 'B');
    r(10, y + 12, 2, 2, 'R');
    r(7, y + 16, 6, 1, 'M');
    r(11, y + 16, 1, 1, 'Y');
    // brazo que se balancea
    const b = [1, 0, -1, 0][n];
    r(9 + b, y + 11, 2, 4, 'B');
    r(9 + b * 2, y + 15, 2, 2, 'E');
    // yelmo con la visera abierta
    r(8, y + 3, 5, 1, 'C');
    r(7, y + 4, 7, 6, 'C');
    r(7, y + 5, 1, 5, 'B');
    r(11, y + 5, 3, 4, 'E');
    r(12, y + 6, 1, 2, 'N');
    r(13, y + 8, 1, 1, 'R');
    r(8, y + 4, 2, 1, 'W');
    // pluma que se mece
    r(8, y + 2, 3, 1, 'R');
    r(6 - (n % 2), y + 1, 4, 1, 'R');
    r(5 - (n % 2), y + 2 + (n === 2 ? 1 : 0), 2, 2, 'R');
  });
}

function princesa(n: number) {
  const { sube, zancada } = paso(n);
  return armar((r) => {
    const y = 1 - sube;
    const vuelo = [0, 1, 1, 0][n];
    // pelo largo, detrás
    r(6, y + 4, 5, 8, 'M');
    r(5, y + 7, 3, 7, 'M');
    r(4 - vuelo, y + 11, 3, 4, 'M');
    r(6, y + 6, 1, 4, 'K');
    r(7, y + 9, 1, 4, 'K');
    r(5, y + 11, 1, 3, 'K');
    r(4 - vuelo, y + 13, 1, 2, 'O');
    r(6, y + 13, 1, 1, 'O');
    // zapatos
    if (zancada) {
      r(6, 22, 2, 1, 'M');
      r(12, 22, 2, 1, 'M');
    } else r(9, 22, 3, 1, 'M');
    // vestido acampanado
    const ala = zancada ? 1 : 0;
    r(8, y + 11, 4, 4, 'B');
    r(7, y + 15, 6, 2, 'B');
    r(6, y + 17, 8, 2, 'B');
    r(5 - ala, y + 19, 10 + ala * 2, 3 - (1 - sube), 'B');
    r(5 - ala, 21, 10 + ala * 2, 1, 'C');
    r(8, y + 14, 4, 1, 'Y');
    r(11, y + 15, 1, 5, 'C');
    // brazo
    const b = [1, 0, -1, 0][n];
    r(9, y + 11, 2, 2, 'C');
    r(9 + b, y + 13, 2, 2, 'E');
    // cara
    r(9, y + 5, 5, 5, 'E');
    r(10, y + 10, 3, 1, 'E');
    r(9, y + 4, 4, 2, 'M');
    r(12, y + 6, 1, 2, 'N');
    r(12, y + 8, 1, 1, 'R');
    // pelo arriba y corona
    r(7, y + 3, 6, 2, 'M');
    r(8, y + 4, 1, 2, 'K');
    r(11, y + 3, 1, 1, 'K');
    r(8, y + 2, 5, 1, 'Y');
    r(8, y + 1, 1, 1, 'Y');
    r(10, y, 1, 2, 'Y');
    r(12, y + 1, 1, 1, 'Y');
    r(10, y + 2, 1, 1, 'R');
  });
}

/** De frente, para la escena final: corona, pelo largo y liso con raya al medio y vestido azul. */
function princesaFrente(n: number) {
  const { sube, zancada, cambio } = paso(n);
  return armar(
    (r) => {
      const y = 1 - sube;
      const vaiven = [0, 1, 0, -1][n];
      // melena detrás, hasta la cintura
      r(10, y + 5, 12, 2, 'M');
      r(9, y + 7, 14, 10, 'M');
      r(8, y + 11, 16, 9, 'M');
      r(8 + vaiven, y + 20, 5, 3, 'M');
      r(19 + vaiven, y + 20, 5, 3, 'M');
      // zapatos
      r(12, zancada && !cambio ? 28 : 29, 3, 1, 'M');
      r(17, zancada && cambio ? 28 : 29, 3, 1, 'M');
      // vestido
      r(12, y + 17, 8, 6, 'B');
      r(11, y + 22, 10, 2, 'B');
      r(10, y + 24, 12, 2, 'B');
      r(9, y + 26, 14, 28 - (y + 26), 'B');
      r(8, 28, 16, 1, 'C');
      r(12, y + 17, 1, 5, 'C');
      r(12, y + 22, 8, 1, 'Y');
      r(16, y + 23, 1, 28 - (y + 23), 'C');
      // mangas y manos juntas
      r(10, y + 17, 2, 4, 'C');
      r(20, y + 17, 2, 4, 'C');
      r(12, y + 20, 2, 2, 'E');
      r(18, y + 20, 2, 2, 'E');
      r(14, y + 21, 4, 1, 'E');
      // cara y cuello
      r(11, y + 9, 10, 6, 'E');
      r(12, y + 15, 8, 1, 'E');
      r(14, y + 16, 4, 2, 'E');
      r(13, y + 11, 1, 2, 'N');
      r(18, y + 11, 1, 2, 'N');
      r(12, y + 13, 1, 1, 'R');
      r(19, y + 13, 1, 1, 'R');
      r(15, y + 14, 2, 1, 'R');
      // raya al medio y flequillo que cae a los lados
      r(10, y + 7, 12, 2, 'M');
      r(11, y + 9, 3, 1, 'M');
      r(18, y + 9, 3, 1, 'M');
      r(11, y + 10, 1, 2, 'M');
      r(20, y + 10, 1, 2, 'M');
      r(15, y + 6, 1, 2, 'N');
      // mechones delanteros
      r(9, y + 9, 2, 12, 'M');
      r(21, y + 9, 2, 12, 'M');
      // mechas claras y puntas doradas
      r(12, y + 7, 2, 1, 'K');
      r(19, y + 6, 1, 2, 'K');
      r(10, y + 9, 1, 8, 'K');
      r(21, y + 10, 1, 9, 'K');
      r(9, y + 15, 1, 6, 'K');
      r(22, y + 17, 1, 4, 'K');
      r(8 + vaiven, y + 18, 1, 3, 'K');
      r(23 + vaiven, y + 19, 1, 2, 'K');
      r(10, y + 17, 1, 2, 'K');
      r(9, y + 21, 1, 2, 'O');
      r(11 + vaiven, y + 21, 1, 2, 'O');
      r(21 + vaiven, y + 21, 1, 2, 'O');
      r(22, y + 19, 1, 2, 'O');
      // corona
      r(12, y + 4, 8, 2, 'Y');
      r(12, y + 2, 1, 2, 'Y');
      r(15, y + 1, 2, 3, 'Y');
      r(19, y + 2, 1, 2, 'Y');
      r(12, y + 5, 8, 1, 'O');
      r(15, y + 4, 2, 1, 'R');
    },
    32,
    32,
  );
}

export const CUADROS_PASEO: Record<string, string[]> = Object.fromEntries(
  [0, 1, 2, 3].flatMap((n) => [
    [`paseo_caballero_${n}`, caballero(n)],
    [`paseo_princesa_${n}`, princesa(n)],
    [`paseo_princesa_frente_${n}`, princesaFrente(n)],
  ]),
);
