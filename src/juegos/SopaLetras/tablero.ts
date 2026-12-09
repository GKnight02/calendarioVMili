/** Lógica de la sopa de letras, sin React: se prueba en tests. */
import type { Dificultad } from '../ambientes';
import { por } from '../ambientes';
import { aleatorio } from '../azar';

export type Direccion = 'horizontal' | 'vertical' | 'diagonal' | 'reves';

const PASOS: Record<Direccion, [number, number][]> = {
  horizontal: [[1, 0]],
  vertical: [[0, 1]],
  diagonal: [
    [1, 1],
    [1, -1],
  ],
  // al revés: las mismas líneas leídas de atrás para adelante
  reves: [
    [-1, 0],
    [0, -1],
    [-1, -1],
    [-1, 1],
  ],
};

/** Pasos (dx, dy) permitidos: los de la config o, si no hay, los de la dificultad. */
export function direccionesDe(direcciones: Direccion[] | undefined, nivel: Dificultad): [number, number][] {
  const elegidas: Direccion[] = direcciones?.length
    ? direcciones
    : por<Direccion[]>(nivel, [['horizontal', 'vertical'], ['horizontal', 'vertical', 'diagonal'], ['horizontal', 'vertical', 'diagonal', 'reves']]);
  let pasos = elegidas.flatMap((d) => PASOS[d] ?? []);
  // "reves" solo invierte las direcciones que sí se usan
  if (elegidas.includes('reves')) {
    const derechas = elegidas.filter((d) => d !== 'reves').flatMap((d) => PASOS[d] ?? []);
    pasos = [...derechas, ...derechas.map(([x, y]) => [0 - x, 0 - y] as [number, number])];
  }
  return pasos.length ? pasos : PASOS.horizontal;
}

const RELLENO = 'ABCDEFGHIJLMNOPRSTUV';

/** "Corazón" → "CORAZON": sin tildes, espacios ni signos. */
export function limpiar(p: string) {
  return p
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

/** Coloca las palabras con una semilla fija: el tablero es el mismo cada vez que entra. null si no caben. */
export function generar(palabras: string[], tamano: number, semilla: number, direcciones: [number, number][]): string[] | null {
  for (let intento = 0; intento < 40; intento++) {
    const azar = aleatorio(semilla + intento * 977);
    const g: string[] = Array(tamano * tamano).fill('');
    let ok = true;
    for (const p of [...palabras].sort((a, b) => b.length - a.length)) {
      let puesto = false;
      for (let k = 0; k < 300 && !puesto; k++) {
        const [dx, dy] = direcciones[Math.floor(azar() * direcciones.length)];
        const x0 = Math.floor(azar() * tamano);
        const y0 = Math.floor(azar() * tamano);
        const x1 = x0 + dx * (p.length - 1);
        const y1 = y0 + dy * (p.length - 1);
        if (x1 < 0 || x1 >= tamano || y1 < 0 || y1 >= tamano) continue;
        let cabe = true;
        for (let i = 0; i < p.length; i++) {
          const c = g[(y0 + dy * i) * tamano + x0 + dx * i];
          if (c && c !== p[i]) cabe = false;
        }
        if (!cabe) continue;
        for (let i = 0; i < p.length; i++) g[(y0 + dy * i) * tamano + x0 + dx * i] = p[i];
        puesto = true;
      }
      if (!puesto) {
        ok = false;
        break;
      }
    }
    if (ok) return g.map((c) => c || RELLENO[Math.floor(azar() * RELLENO.length)]);
  }
  return null;
}

/** Celdas en línea recta entre dos puntos (horizontal, vertical o diagonal). */
export function linea(a: number, b: number, tamano: number): number[] | null {
  const ax = a % tamano, ay = Math.floor(a / tamano);
  const bx = b % tamano, by = Math.floor(b / tamano);
  const dx = Math.sign(bx - ax), dy = Math.sign(by - ay);
  const largo = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  if (ax !== bx && ay !== by && Math.abs(bx - ax) !== Math.abs(by - ay)) return null;
  return Array.from({ length: largo + 1 }, (_, i) => (ay + dy * i) * tamano + ax + dx * i);
}
