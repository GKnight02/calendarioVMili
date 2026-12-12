/**
 * Lógica de la caja fuerte, sin React: se prueba en tests.
 * Una combinación es una lista de índices de símbolo (0..n-1).
 */

export type Pista = { exactos: number; cerca: number };

/** Corazones: símbolo correcto en su lugar. Estrellitas: el símbolo está, pero en otro lugar. */
export function comparar(secreto: number[], intento: number[]): Pista {
  let exactos = 0;
  const restoS = new Map<number, number>();
  const restoI = new Map<number, number>();
  secreto.forEach((s, i) => {
    if (s === intento[i]) exactos++;
    else {
      restoS.set(s, (restoS.get(s) ?? 0) + 1);
      restoI.set(intento[i], (restoI.get(intento[i]) ?? 0) + 1);
    }
  });
  let cerca = 0;
  restoI.forEach((n, s) => (cerca += Math.min(n, restoS.get(s) ?? 0)));
  return { exactos, cerca };
}

/** Combinación al azar. Sin repetidos, cada símbolo sale una vez como máximo. */
export function sortear(simbolos: number, largo: number, repetidos: boolean, azar: () => number = Math.random): number[] {
  const bolsa = Array.from({ length: simbolos }, (_, i) => i);
  return Array.from({ length: largo }, () => {
    const i = Math.floor(azar() * bolsa.length);
    return repetidos ? bolsa[i] : bolsa.splice(i, 1)[0];
  });
}

/** Todas las combinaciones posibles (para el solucionador). */
export function todas(simbolos: number, largo: number, repetidos: boolean): number[][] {
  const out: number[][] = [];
  const armar = (actual: number[]) => {
    if (actual.length === largo) return void out.push(actual);
    for (let s = 0; s < simbolos; s++) if (repetidos || !actual.includes(s)) armar([...actual, s]);
  };
  armar([]);
  return out;
}

const iguales = (a: Pista, b: Pista) => a.exactos === b.exactos && a.cerca === b.cerca;

/**
 * Solucionador (para las pruebas): elige, entre las combinaciones que aún son posibles,
 * la que deja menos candidatas en el peor caso. Así se comprueba que la caja se puede abrir a tiempo.
 */
export function proximoIntento(universo: number[][], historial: { intento: number[]; pista: Pista }[]): number[] {
  const posibles = universo.filter((c) => historial.every((h) => iguales(comparar(c, h.intento), h.pista)));
  if (posibles.length <= 2) return posibles[0];
  let mejor = posibles[0];
  let peor = Infinity;
  for (const g of posibles) {
    const grupos = new Map<string, number>();
    for (const c of posibles) {
      const p = comparar(c, g);
      const k = `${p.exactos},${p.cerca}`;
      grupos.set(k, (grupos.get(k) ?? 0) + 1);
    }
    const m = Math.max(...grupos.values());
    if (m < peor) {
      peor = m;
      mejor = g;
    }
  }
  return mejor;
}

export type Dificultad = 'facil' | 'medio' | 'dificil';
export const SIMBOLOS_POR_DEFECTO = ['corazon', 'girasol', 'luna', 'nota', 'llave', 'tulipan'];

/** Reglas según la dificultad; lo que diga la config manda. Lo usan el juego y las pruebas. */
export function reglas(
  dificultad: Dificultad,
  config: { simbolos?: string[]; largo?: number; intentos?: number; repetidos?: boolean },
): { simbolos: string[]; largo: number; intentos: number; repetidos: boolean } {
  const base = { facil: { largo: 3, intentos: 10 }, medio: { largo: 4, intentos: 8 }, dificil: { largo: 4, intentos: 8 } }[dificultad];
  const simbolos = config.simbolos?.length ? config.simbolos : SIMBOLOS_POR_DEFECTO;
  const repetidos = config.repetidos ?? dificultad === 'dificil';
  const largo = Math.min(5, Math.max(3, config.largo ?? base.largo), repetidos ? 5 : simbolos.length);
  return { simbolos, largo, intentos: Math.max(5, config.intentos ?? base.intentos), repetidos };
}
