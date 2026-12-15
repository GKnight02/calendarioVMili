/**
 * Lee docs/CONTENIDO.md, revisa cada día y escribe la migración SQL con los 25 días.
 *
 *   npm run contenido                                  → migrations/0004_dias_reales.sql
 *   npm run contenido -- migrations/0005_cambios.sql   → otro archivo (para contenido ya publicado)
 *
 * Son UPSERT: si el día ya existe se actualiza y el progreso y los vales se mantienen.
 * Corre con Node 23+ (entiende TypeScript sin compilar).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export type DiaContenido = {
  dia: number;
  titulo: string;
  tipo: string;
  config: Record<string, unknown>;
  respuestas: string[] | null;
  pistas: string[] | null;
  puntaje_min: number | null;
  premio: string;
  premio_sprite: string;
  media_premio: string | null;
  mensaje: string | null;
};

type Campos = { obligatorios: string[]; opcionales: string[]; habilidad: boolean };

const COMUNES = ['ambiente', 'dificultad'];

/** Contrato de cada juego: los campos de config que lee su componente (src/juegos/<Tipo>/index.tsx). */
export const CAMPOS: Record<string, Campos> = {
  pregunta: { obligatorios: ['preguntas'], opcionales: ['categoria'], habilidad: false },
  acertijo: { obligatorios: ['enunciado'], opcionales: ['placeholder', 'pistas_visibles', 'personaje', 'nombre'], habilidad: false },
  ordenar: { obligatorios: ['enunciado', 'items'], opcionales: ['arriba', 'abajo'], habilidad: false },
  cronologia: { obligatorios: ['enunciado', 'fotos'], opcionales: ['arriba', 'abajo'], habilidad: false },
  memoria: { obligatorios: ['enunciado', 'cartas'], opcionales: ['vistazo'], habilidad: true },
  cancion: { obligatorios: ['enunciado', 'audio'], opcionales: ['opciones', 'placeholder', 'etiqueta'], habilidad: false },
  sopaletras: { obligatorios: ['enunciado', 'palabras'], opcionales: ['tamano', 'semilla', 'direcciones'], habilidad: true },
  rompecabezas: { obligatorios: ['enunciado'], opcionales: ['imagen', 'sprite', 'piezas'], habilidad: true },
  panqueques: { obligatorios: ['enunciado'], opcionales: ['meta'], habilidad: true },
  hamburguesa: { obligatorios: ['enunciado'], opcionales: ['pisos', 'rapidas'], habilidad: true },
  polluelo: { obligatorios: ['enunciado'], opcionales: [], habilidad: true },
  ramo: { obligatorios: ['enunciado'], opcionales: ['ramos'], habilidad: true },
  peluchera: { obligatorios: ['enunciado'], opcionales: ['pedido', 'intentos'], habilidad: true },
  cielo: { obligatorios: ['enunciado'], opcionales: [], habilidad: true },
  cena: { obligatorios: ['enunciado'], opcionales: [], habilidad: true },
  combo: { obligatorios: ['enunciado'], opcionales: ['movimientos', 'pedidos'], habilidad: true },
  heladero: { obligatorios: ['enunciado'], opcionales: ['rondas'], habilidad: true },
  pizzeria: { obligatorios: ['enunciado'], opcionales: ['pedido'], habilidad: true },
  colorear: { obligatorios: ['enunciado', 'dibujo'], opcionales: ['nombres'], habilidad: true },
  atrapadulces: { obligatorios: ['enunciado', 'duracion_seg'], opcionales: ['dulces', 'velocidad', 'aviso'], habilidad: true },
  ahorcado: { obligatorios: ['enunciado'], opcionales: ['max_errores', 'pistas_palabras'], habilidad: false },
  emojis: { obligatorios: ['enunciado'], opcionales: ['emojis', 'peliculas', 'placeholder'], habilidad: false },
  cesar: { obligatorios: ['enunciado', 'cifrado'], opcionales: ['desplazamiento', 'placeholder'], habilidad: false },
  rascagana: { obligatorios: ['enunciado'], opcionales: ['texto', 'sprite'], habilidad: true },
  ruleta: { obligatorios: ['enunciado', 'segmentos'], opcionales: [], habilidad: true },
  laberinto: { obligatorios: ['enunciado'], opcionales: ['tamano', 'ancho', 'alto', 'semilla', 'niebla', 'meta', 'llaves', 'ramas'], habilidad: true },
  crucigrama: { obligatorios: ['enunciado', 'palabras'], opcionales: [], habilidad: false },
  nonograma: { obligatorios: ['enunciado'], opcionales: ['nombres'], habilidad: false },
  tuberias: { obligatorios: ['enunciado', 'partes'], opcionales: [], habilidad: false },
  foto: { obligatorios: ['enunciado', 'escenas'], opcionales: [], habilidad: false },
  cajafuerte: { obligatorios: ['enunciado'], opcionales: ['simbolos', 'largo', 'intentos', 'repetidos'], habilidad: true },
  escapada: { obligatorios: ['enunciado'], opcionales: ['antojos', 'largo'], habilidad: true },
  diferencias: { obligatorios: ['enunciado'], opcionales: ['imagen_a', 'imagen_b', 'zonas', 'sprite', 'cambios'], habilidad: true },
  carta: { obligatorios: ['enunciado', 'lineas'], opcionales: ['firma', 'vinetas', 'revelacion'], habilidad: true },
};

const CAMPOS_PREGUNTA = ['enunciado', 'opciones', 'placeholder', 'audio', 'inicio_seg', 'duracion_seg'];
const DIFICULTADES = ['facil', 'medio', 'dificil'];

/** Saca los bloques ```json con "dia" del Markdown. */
export function leerContenido(markdown: string): DiaContenido[] {
  const bloques = [...markdown.matchAll(/```json\s*\n([\s\S]*?)```/g)].map((m) => m[1]);
  return bloques
    .map((b, i) => {
      try {
        return JSON.parse(b) as DiaContenido;
      } catch (e) {
        throw new Error(`El bloque JSON n.º ${i + 1} no es JSON válido: ${(e as Error).message}`);
      }
    })
    .filter((d) => typeof d.dia === 'number')
    .sort((a, b) => a.dia - b.dia);
}

function cesar(texto: string, paso: number): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 65 + paso) % 26 + 26) % 26 + 65));
}

function tieneTodo(valor: unknown): boolean {
  return JSON.stringify(valor ?? null).includes('TODO');
}

/** Los que usan los juegos si la config no trae los suyos (igual que sus componentes). */
export const SIMBOLOS_CAJA = ['corazon', 'girasol', 'luna', 'nota', 'llave', 'tulipan'];
export const ANTOJOS_ESCAPADA = ['chocolate', 'palomitas', 'pizza'];

type PalabraCrucigrama = { pista?: unknown; fila?: unknown; col?: unknown; dir?: unknown; largo?: unknown };

/** Letras de una respuesta del crucigrama tal como se escriben en la grilla. */
export const letrasCrucigrama = (t: string) => comparable(t).replace(/[^a-z]/g, '');

/**
 * Cada palabra cabe en la grilla, mide lo que dice "largo", y donde dos palabras se cruzan
 * ponen la misma letra. Si no, el crucigrama no se puede llenar.
 */
export function revisarCrucigrama(palabras: unknown, respuestas: string[]): string[] {
  const errores: string[] = [];
  if (!Array.isArray(palabras) || palabras.length < 2) return ['"palabras" necesita al menos 2 palabras'];
  const ps = palabras as PalabraCrucigrama[];
  ps.forEach((p, i) => {
    if (typeof p.pista !== 'string' || !p.pista) errores.push(`la palabra ${i + 1} no tiene "pista"`);
    if (p.dir !== 'h' && p.dir !== 'v') errores.push(`la palabra ${i + 1}: "dir" es "h" (horizontal) o "v" (vertical)`);
    for (const k of ['fila', 'col', 'largo'] as const) {
      if (!Number.isInteger(p[k]) || (p[k] as number) < (k === 'largo' ? 2 : 0)) errores.push(`la palabra ${i + 1}: "${k}" debe ser un número entero`);
    }
  });
  if (errores.length) return errores;
  ps.forEach((p, i) => {
    const fin = ((p.dir === 'h' ? p.col : p.fila) as number) + (p.largo as number);
    if (fin > 13) errores.push(`la palabra ${i + 1} se sale de la grilla (máximo 13 casillas por lado)`);
  });
  for (const r of respuestas) {
    if (tieneTodo(r)) continue;
    const partes = r.split('|').map(letrasCrucigrama);
    if (partes.length !== ps.length) {
      errores.push(`la respuesta debe tener ${ps.length} palabras unidas por |, en el orden de "palabras"`);
      continue;
    }
    const grilla = new Map<string, { letra: string; palabra: number }>();
    partes.forEach((w, i) => {
      const p = ps[i];
      if (w.length !== p.largo) errores.push(`"${w.toUpperCase()}" tiene ${w.length} letras, pero la palabra ${i + 1} dice "largo": ${p.largo}`);
      for (let k = 0; k < Math.min(w.length, p.largo as number); k++) {
        const x = (p.col as number) + (p.dir === 'h' ? k : 0);
        const y = (p.fila as number) + (p.dir === 'v' ? k : 0);
        const antes = grilla.get(`${x},${y}`);
        if (antes && antes.letra !== w[k]) {
          errores.push(`las palabras ${antes.palabra + 1} y ${i + 1} se cruzan en fila ${y}, col ${x} con letras distintas (${antes.letra.toUpperCase()} y ${w[k].toUpperCase()})`);
        }
        grilla.set(`${x},${y}`, { letra: w[k], palabra: i });
      }
    });
  }
  const inicios = ps.map((p) => `${p.fila},${p.col},${p.dir}`);
  if (new Set(inicios).size !== inicios.length) errores.push('dos palabras empiezan en la misma casilla y dirección');
  return errores;
}

/** Largo de cada tramo pintado de una línea: [1,1,0,1] → [2,1]. */
function tramos(linea: number[]): number[] {
  return linea.join('').split('0').filter(Boolean).map((t) => t.length);
}

/** Todas las formas de poner los tramos `pista` en una línea de `largo` casillas. */
function colocaciones(pista: number[], largo: number): number[][] {
  const salida: number[][] = [];
  const poner = (i: number, desde: number, linea: number[]) => {
    if (i === pista.length) {
      salida.push([...linea, ...Array(largo - linea.length).fill(0)]);
      return;
    }
    const resto = pista.slice(i + 1).reduce((s, n) => s + n + 1, 0);
    for (let x = desde; x + pista[i] + resto <= largo; x++) {
      const nueva = [...linea, ...Array(x - linea.length).fill(0), ...Array(pista[i]).fill(1)];
      if (i < pista.length - 1) nueva.push(0);
      poner(i + 1, nueva.length, nueva);
    }
  };
  poner(0, 0, []);
  return salida;
}

/**
 * Resuelve un nonograma solo con lógica, línea por línea (sin adivinar), como lo haría ella.
 * Devuelve cuántas casillas quedaron sin deducir (0 = se resuelve) y cuántas pasadas hicieron falta.
 */
export function resolverNonograma(dibujo: number[][]): { sinResolver: number; pasadas: number } {
  const alto = dibujo.length;
  const ancho = dibujo[0].length;
  const filas = dibujo.map(tramos);
  const columnas = dibujo[0].map((_, x) => tramos(dibujo.map((f) => f[x])));
  const g = Array.from({ length: alto }, () => Array<number>(ancho).fill(-1));
  let pasadas = 0;
  for (let cambio = true; cambio; ) {
    cambio = false;
    pasadas++;
    const lineas: [number[], number, boolean][] = [...filas.map((p, i) => [p, i, true] as [number[], number, boolean]), ...columnas.map((p, i) => [p, i, false] as [number[], number, boolean])];
    for (const [pista, i, esFila] of lineas) {
      const largo = esFila ? ancho : alto;
      const leer = (j: number) => (esFila ? g[i][j] : g[j][i]);
      const posibles = colocaciones(pista, largo).filter((l) => l.every((c, j) => leer(j) < 0 || leer(j) === c));
      for (let j = 0; j < largo && posibles.length; j++) {
        if (leer(j) >= 0 || !posibles.every((l) => l[j] === posibles[0][j])) continue;
        if (esFila) g[i][j] = posibles[0][j];
        else g[j][i] = posibles[0][j];
        cambio = true;
      }
    }
  }
  return { sinResolver: g.flat().filter((c) => c < 0).length, pasadas };
}

/** Cada parte es una grilla de 0 y 1 ("0110/1001"), cabe en la pantalla y se resuelve con lógica. */
export function revisarNonograma(config: Record<string, unknown>, respuestas: string[]): string[] {
  if (respuestas.length !== 1) return ['el nonograma usa una sola respuesta: las partes van unidas por | en ella'];
  if (tieneTodo(respuestas)) return [];
  const errores: string[] = [];
  const partes = respuestas[0].split('|');
  if (partes.length < 1 || partes.length > 3) errores.push('el nonograma lleva de 1 a 3 partes');
  if (respuestas[0].length > 300) errores.push('la respuesta pasa de 300 caracteres (usa partes más chicas)');
  const nombres = config.nombres as unknown[] | undefined;
  if (nombres && nombres.length !== partes.length) errores.push(`"nombres" debe tener ${partes.length} textos, uno por parte`);
  partes.forEach((t, i) => {
    const filas = t.split('/');
    const ancho = filas[0].length;
    if (!filas.every((f) => f.length === ancho && /^[01]+$/.test(f))) {
      errores.push(`la parte ${i + 1} debe ser filas de 0 y 1 del mismo largo, separadas por /`);
      return;
    }
    if (filas.length < 5 || filas.length > 10 || ancho < 5 || ancho > 10) errores.push(`la parte ${i + 1} mide ${ancho}×${filas.length}: va de 5×5 a 10×10`);
    const dibujo = filas.map((f) => [...f].map(Number));
    const { sinResolver } = resolverNonograma(dibujo);
    if (sinResolver) errores.push(`la parte ${i + 1} no se puede resolver solo con lógica (${sinResolver} casillas quedan en duda): cambia el dibujo`);
  });
  return errores;
}

/** Tuberías: un cuarto de vuelta a la derecha de una pieza (bocas: arriba 1, derecha 2, abajo 4, izquierda 8). */
const girarTubo = (m: number) => ((m << 1) | (m >> 3)) & 15;

/** Cuartos de vuelta para pasar de la pieza `a` a la `b` (null si no es la misma pieza). */
function cuartosDeVuelta(a: number, b: number): number | null {
  for (let k = 0, m = a; k < 4; k++, m = girarTubo(m)) if (m === b) return k;
  return null;
}

function tableroDe(texto: unknown): number[][] | null {
  if (typeof texto !== 'string') return null;
  const filas = texto.split('/');
  if (!filas.every((f) => f.length === filas[0].length && /^[0-9a-f]+$/.test(f))) return null;
  return filas.map((f) => [...f].map((c) => parseInt(c, 16)));
}

/** El gas que entra por la izquierda de la fila `gas` sale por la derecha de la fila `horno`. */
function gasLlega(t: number[][], gas: number, horno: number): boolean {
  const lados = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]];
  if (!(t[gas][0] & 8)) return false;
  const vistos = new Set([`0,${gas}`]);
  const cola = [[0, gas]];
  while (cola.length) {
    const [x, y] = cola.shift()!;
    if (x === t[0].length - 1 && y === horno && t[y][x] & 2) return true;
    for (const [dx, dy, boca, recibe] of lados) {
      const nx = x + dx;
      const ny = y + dy;
      if (!(t[y][x] & boca) || !((t[ny]?.[nx] ?? 0) & recibe) || vistos.has(`${nx},${ny}`)) continue;
      vistos.add(`${nx},${ny}`);
      cola.push([nx, ny]);
    }
  }
  return false;
}

/**
 * Cada parte: el tablero revuelto (público), la fila del gas y la del horno. La respuesta son los
 * mismos tableros resueltos: mismas piezas giradas, con el gas llegando; y con `giros`, que alcancen.
 */
export function revisarTuberias(config: Record<string, unknown>, respuestas: string[]): string[] {
  if (respuestas.length !== 1) return ['tuberías usa una sola respuesta: los tableros resueltos unidos por |'];
  const partes = config.partes as { tablero?: unknown; gas?: unknown; horno?: unknown; giros?: unknown }[] | undefined;
  if (!Array.isArray(partes) || partes.length < 1 || partes.length > 3) return ['"partes" lleva de 1 a 3 tableros'];
  if (tieneTodo(respuestas)) return [];
  const errores: string[] = [];
  const resueltos = respuestas[0].split('|');
  if (respuestas[0].length > 300) errores.push('la respuesta pasa de 300 caracteres (usa tableros más chicos)');
  if (resueltos.length !== partes.length) errores.push(`la respuesta debe tener ${partes.length} tableros unidos por |`);
  partes.forEach((p, i) => {
    const n = `la parte ${i + 1}`;
    const t = tableroDe(p.tablero);
    if (!t) return void errores.push(`${n}: "tablero" son filas de dígitos hex (0-9, a-f) del mismo largo, separadas por /`);
    const alto = t.length;
    const ancho = t[0].length;
    if (alto < 4 || alto > 8 || ancho < 4 || ancho > 8) errores.push(`${n} mide ${ancho}×${alto}: va de 4×4 a 8×8`);
    const fila = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < alto;
    if (!fila(p.gas) || !fila(p.horno)) return void errores.push(`${n}: "gas" y "horno" son filas de 0 a ${alto - 1}`);
    if (p.giros !== undefined && p.giros !== null && (!Number.isInteger(p.giros) || (p.giros as number) < 1)) errores.push(`${n}: "giros" es un número mayor que 0`);
    if (gasLlega(t, p.gas as number, p.horno as number)) errores.push(`${n}: el tablero ya llega al horno sin girar nada: revuélvelo`);
    const r = tableroDe(resueltos[i]);
    if (!r || r.length !== alto || r[0].length !== ancho) return void errores.push(`${n}: la respuesta no tiene el tamaño del tablero`);
    let cuartos = 0;
    t.forEach((f, y) =>
      f.forEach((m, x) => {
        const k = cuartosDeVuelta(m, r[y][x]);
        if (k === null) errores.push(`${n}: la pieza de fila ${y}, col ${x} de la respuesta no es la del tablero girada`);
        else cuartos += k;
      }),
    );
    if (!gasLlega(r, p.gas as number, p.horno as number)) errores.push(`${n}: en la respuesta el gas no llega al horno`);
    if (typeof p.giros === 'number' && cuartos > p.giros) errores.push(`${n}: la respuesta necesita ${cuartos} giros y "giros" da ${p.giros}`);
  });
  return errores;
}

/**
 * Foto en un parpadeo: cada escena se mira unos segundos y luego vienen sus preguntas.
 * La respuesta de una escena son las opciones correctas en orden, unidas por " / ", y las escenas por "|".
 */
export function revisarFoto(config: Record<string, unknown>, respuestas: string[]): string[] {
  if (respuestas.length !== 1) return ['la foto usa una sola respuesta: las escenas unidas por |'];
  type Obj = { sprite?: unknown; x?: unknown; y?: unknown; tono?: unknown; aparece?: unknown; se_va?: unknown; mueve?: Record<string, unknown>; cambia?: Record<string, unknown> };
  type Preg = { texto?: unknown; opciones?: unknown; colores?: unknown };
  const escenas = config.escenas as { segundos?: unknown; objetos?: Obj[]; preguntas?: Preg[] }[] | undefined;
  if (!Array.isArray(escenas) || escenas.length < 1 || escenas.length > 3) return ['"escenas" lleva de 1 a 3 escenas'];
  const errores: string[] = [];
  const partes = respuestas[0].split('|');
  if (respuestas[0].length > 300) errores.push('la respuesta pasa de 300 caracteres (usa opciones más cortas)');
  if (!tieneTodo(respuestas) && partes.length !== escenas.length) errores.push(`la respuesta debe tener ${escenas.length} partes unidas por |, una por escena`);
  const enRango = (v: unknown, min: number, max: number) => typeof v === 'number' && v >= min && v <= max;
  escenas.forEach((e, i) => {
    const n = `la escena ${i + 1}`;
    if (!enRango(e.segundos, 4, 15)) errores.push(`${n}: "segundos" va de 4 a 15`);
    const objetos = Array.isArray(e.objetos) ? e.objetos : [];
    if (objetos.length < 3) errores.push(`${n}: necesita al menos 3 objetos`);
    objetos.forEach((o, k) => {
      const m = `${n}, objeto ${k + 1}`;
      if (typeof o.sprite !== 'string') errores.push(`${m}: falta "sprite"`);
      if (!enRango(o.x, -20, 120) || !enRango(o.y, 0, 100)) errores.push(`${m}: "x" va de -20 a 120 e "y" de 0 a 100 (% del escenario)`);
      if (o.tono !== undefined && !(typeof o.tono === 'string' && /^[NABCMKEWYORH]$/.test(o.tono))) errores.push(`${m}: "tono" es una letra de la paleta`);
      for (const t of [o.aparece, o.se_va]) if (t !== undefined && !enRango(t, 0, 15)) errores.push(`${m}: "aparece" y "se_va" van en segundos`);
      if (o.mueve && !(enRango(o.mueve.x, -20, 120) && enRango(o.mueve.y, 0, 100) && enRango(o.mueve.desde, 0, 15) && enRango(o.mueve.dura, 0.1, 15)))
        errores.push(`${m}: "mueve" lleva x, y (%) y desde, dura (segundos)`);
      if (o.cambia && !(typeof o.cambia.sprite === 'string' && enRango(o.cambia.en, 0, 15))) errores.push(`${m}: "cambia" lleva sprite y en (segundos)`);
    });
    const preguntas = Array.isArray(e.preguntas) ? e.preguntas : [];
    if (preguntas.length < 3 || preguntas.length > 6) errores.push(`${n}: lleva de 3 a 6 preguntas`);
    const dadas = (partes[i] ?? '').split(' / ');
    if (!tieneTodo(respuestas) && dadas.length !== preguntas.length) errores.push(`${n}: la respuesta tiene ${dadas.length} respuestas unidas por " / " y hay ${preguntas.length} preguntas`);
    preguntas.forEach((p, k) => {
      const m = `${n}, pregunta ${k + 1}`;
      const ops = Array.isArray(p.opciones) ? (p.opciones as unknown[]) : [];
      if (typeof p.texto !== 'string' || !p.texto) errores.push(`${m}: falta "texto"`);
      if (ops.length < 2 || ops.length > 5 || !ops.every((o) => typeof o === 'string' && o)) errores.push(`${m}: "opciones" lleva de 2 a 5 textos`);
      if (new Set(ops.map((o) => comparable(String(o)))).size !== ops.length) errores.push(`${m}: hay opciones que el servidor vería iguales`);
      if (ops.some((o) => String(o).includes('/') || String(o).includes('|'))) errores.push(`${m}: las opciones no pueden llevar / ni |`);
      if (p.colores !== undefined && (!Array.isArray(p.colores) || p.colores.length !== ops.length)) errores.push(`${m}: "colores" lleva una letra por opción`);
      if (!tieneTodo(respuestas) && dadas[k] !== undefined && !ops.some((o) => comparable(String(o)) === comparable(dadas[k])))
        errores.push(`${m}: la respuesta "${dadas[k]}" no es una de sus opciones`);
    });
  });
  return errores;
}

/** Errores (impiden generar) y avisos (TODO pendientes, archivos que faltan). */
/** Como compara el servidor: sin tildes, mayúsculas ni espacios de más. */
const comparable = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

export function revisar(dias: DiaContenido[], raiz?: string): { errores: string[]; avisos: string[] } {
  const errores: string[] = [];
  const avisos: string[] = [];
  const vistos = new Set<number>();

  for (const d of dias) {
    const e = (m: string) => errores.push(`Día ${d.dia}: ${m}`);
    const revisarOpciones = (opciones: unknown, respuestas: string[], donde: string) => {
      if (!Array.isArray(opciones) || !opciones.length) return;
      const ops = (opciones as string[]).map(comparable);
      if (new Set(ops).size !== ops.length) {
        if (tieneTodo(opciones)) avisos.push(`Día ${d.dia} (${donde}): opciones repetidas (TODO)`);
        else e(`${donde}: hay opciones repetidas`);
      }
      if (respuestas.some((r) => ops.includes(comparable(r)))) return;
      if (tieneTodo([opciones, respuestas])) avisos.push(`Día ${d.dia} (${donde}): ninguna respuesta coincide aún con una opción (TODO)`);
      else e(`${donde}: ninguna respuesta coincide con una opción, así que no se puede ganar`);
    };
    if (!Number.isInteger(d.dia) || d.dia < 1 || d.dia > 25) e('el número de día debe ir de 1 a 25');
    if (vistos.has(d.dia)) e('está repetido');
    vistos.add(d.dia);
    for (const k of ['titulo', 'tipo', 'premio', 'premio_sprite'] as const) if (!d[k]) e(`falta "${k}"`);

    const campos = CAMPOS[d.tipo];
    if (!campos) {
      e(`el tipo "${d.tipo}" no existe (usa uno de: ${Object.keys(CAMPOS).join(', ')})`);
      continue;
    }
    const config = d.config ?? {};
    for (const k of campos.obligatorios) if (!(k in config)) e(`a la config le falta "${k}"`);
    const permitidos = new Set([...campos.obligatorios, ...campos.opcionales, ...COMUNES]);
    for (const k of Object.keys(config)) if (!permitidos.has(k)) e(`la config tiene "${k}", que el juego ${d.tipo} no usa`);
    if (config.dificultad !== undefined && !DIFICULTADES.includes(config.dificultad as string)) {
      e(`"dificultad" debe ser ${DIFICULTADES.join(', ')}`);
    }

    if (campos.habilidad) {
      if (d.respuestas !== null) e(`${d.tipo} es de habilidad: "respuestas" debe ser null`);
      if (typeof d.puntaje_min !== 'number') e(`${d.tipo} es de habilidad: necesita "puntaje_min"`);
    } else {
      if (!Array.isArray(d.respuestas) || !d.respuestas.length) e(`${d.tipo} necesita al menos una respuesta`);
      if (d.puntaje_min !== null) e(`${d.tipo} se valida con respuestas: "puntaje_min" debe ser null`);
    }

    // Reglas por tipo
    if (d.tipo === 'pregunta') {
      const ps = config.preguntas as { [k: string]: unknown }[];
      if (!Array.isArray(ps) || !ps.length) e('"preguntas" debe tener al menos una pregunta');
      else {
        ps.forEach((p, i) => {
          if (!p.enunciado) e(`la pregunta ${i + 1} no tiene enunciado`);
          for (const k of Object.keys(p)) if (!CAMPOS_PREGUNTA.includes(k)) e(`la pregunta ${i + 1} tiene "${k}", que no se usa`);
        });
        for (const r of d.respuestas ?? []) {
          if (!tieneTodo(r) && r.split('|').length !== ps.length) e(`la respuesta "${r}" debe tener ${ps.length} partes unidas por |`);
        }
        // Con opciones, la respuesta de cada parte tiene que ser una de ellas (si no, no se puede ganar).
        ps.forEach((p, i) => revisarOpciones(p.opciones, (d.respuestas ?? []).map((r) => r.split('|')[i] ?? ''), `pregunta ${i + 1}`));
      }
    }
    if (d.tipo === 'cancion') revisarOpciones(config.opciones, d.respuestas ?? [], 'canción');
    if (d.tipo === 'ordenar') {
      const items = config.items as string[];
      if (new Set(items).size !== items.length) e('hay ítems repetidos');
      for (const r of d.respuestas ?? []) {
        const partes = r.split('|');
        if (partes.length !== items.length || !partes.every((p) => items.includes(p))) e(`la respuesta "${r}" debe usar los ${items.length} ítems`);
      }
    }
    if (d.tipo === 'cronologia') {
      const ids = (config.fotos as { id: string; src: string }[]).map((f) => f.id);
      if (new Set(ids).size !== ids.length) e('hay ids de fotos repetidos');
      for (const r of d.respuestas ?? []) {
        if (tieneTodo(r)) continue;
        const partes = r.split('|');
        if (partes.length !== ids.length || !partes.every((p) => ids.includes(p))) e(`la respuesta "${r}" debe ordenar los ids ${ids.join(', ')}`);
      }
    }
    if (d.tipo === 'cesar' && !tieneTodo(d.respuestas)) {
      const paso = (config.desplazamiento as number) ?? 1;
      const esperado = cesar(d.respuestas![0], paso);
      if (esperado !== config.cifrado) e(`"cifrado" no coincide con la respuesta: debería ser "${esperado}"`);
    }
    if (d.tipo === 'ruleta' && ((config.segmentos as string[])?.length ?? 0) < 2) e('la ruleta necesita al menos 2 segmentos');
    if (d.tipo === 'diferencias') {
      // Dos formas: fotos propias con zonas, o un sprite con cambios de píxeles.
      const conFotos = 'imagen_a' in config || 'imagen_b' in config;
      const lista = (conFotos ? config.zonas : config.cambios) as unknown[] | undefined;
      if (conFotos && !('zonas' in config && 'imagen_a' in config && 'imagen_b' in config)) e('con fotos hacen falta "imagen_a", "imagen_b" y "zonas"');
      if (!conFotos && !('sprite' in config && 'cambios' in config)) e('sin fotos hacen falta "sprite" y "cambios"');
      if ((lista?.length ?? 0) !== d.puntaje_min) e(`"puntaje_min" debe ser igual al número de ${conFotos ? 'zonas' : 'cambios'}`);
      if (!conFotos) {
        const cambios = (config.cambios as { x: number; y: number; w?: number; h?: number }[]) ?? [];
        cambios.forEach((a, i) =>
          cambios.slice(i + 1).forEach((b, k) => {
            const ca = [a.x + (a.w ?? 1) / 2, a.y + (a.h ?? 1) / 2];
            const cb = [b.x + (b.w ?? 1) / 2, b.y + (b.h ?? 1) / 2];
            if (Math.hypot(ca[0] - cb[0], ca[1] - cb[1]) < 4) e(`los cambios ${i + 1} y ${i + k + 2} están demasiado juntos`);
          }),
        );
      }
    }
    if (d.tipo === 'diferencias' && 'imagen_a' in config && !tieneTodo([config.imagen_a, config.imagen_b])) {
      // Con las fotos ya puestas, las zonas tienen que marcar cambios distintos dentro de la foto.
      const zonas = (config.zonas as { x: number; y: number; r?: number }[]) ?? [];
      if (zonas.some((z) => z.x < 0 || z.x > 100 || z.y < 0 || z.y > 100)) e('cada zona va en % de la foto (0 a 100)');
      zonas.forEach((a, i) =>
        zonas.slice(i + 1).forEach((b, k) => {
          if (Math.hypot(a.x - b.x, a.y - b.y) < ((a.r ?? 8) + (b.r ?? 8)) * 0.8) e(`las zonas ${i + 1} y ${i + k + 2} están encimadas`);
        }),
      );
    }
    if (d.tipo === 'memoria' && (config.cartas as unknown[]).length !== d.puntaje_min) e('"puntaje_min" debe ser igual al número de cartas');
    if (d.tipo === 'sopaletras' && (config.palabras as unknown[]).length !== d.puntaje_min) e('"puntaje_min" debe ser igual al número de palabras');
    if (d.tipo === 'ahorcado' && !tieneTodo(d.respuestas)) {
      const palabras = (d.respuestas?.[0] ?? '').split('|');
      const pistas = config.pistas_palabras as unknown[] | undefined;
      if (palabras.some((p) => !/[a-z]/i.test(p))) e('cada palabra del ahorcado necesita letras');
      if ((d.respuestas?.length ?? 0) > 1) e('el ahorcado usa una sola respuesta: las palabras van unidas por | en ella');
      if (pistas && pistas.length !== palabras.length) e(`"pistas_palabras" debe tener ${palabras.length} textos, uno por palabra`);
    }
    if (d.tipo === 'emojis') {
      const pelis = config.peliculas as { emojis?: string }[] | undefined;
      if (!pelis && !('emojis' in config)) e('hace falta "emojis" (una película) o "peliculas" (varias)');
      if (pelis) {
        if (pelis.length < 2) e('"peliculas" necesita al menos 2; para una sola usa "emojis"');
        pelis.forEach((p, i) => {
          if (!p.emojis) e(`la película ${i + 1} no tiene emojis`);
        });
        for (const r of d.respuestas ?? []) {
          if (!tieneTodo(r) && r.split('|').length !== pelis.length) e(`la respuesta "${r}" debe tener ${pelis.length} partes unidas por |`);
        }
      }
    }
    if (d.tipo === 'combo' && config.pedidos) {
      const piezas = ['palomitas', 'refresco', 'boleto', 'gomitas', 'chocolate', 'claqueta'];
      const pedidos = config.pedidos as Record<string, unknown>;
      for (const [k, n] of Object.entries(pedidos)) {
        if (!piezas.includes(k)) e(`el pedido pide "${k}", que no es una pieza (usa: ${piezas.join(', ')})`);
        if (typeof n !== 'number' || n < 1) e(`el pedido de "${k}" debe ser un número mayor que 0`);
      }
      if (!Object.keys(pedidos).length) e('"pedidos" no puede estar vacío');
    }
    if (d.tipo === 'colorear' && typeof config.dibujo !== 'string') e('"dibujo" es el nombre de un sprite');
    if (d.tipo === 'crucigrama') for (const m of revisarCrucigrama(config.palabras, d.respuestas ?? [])) e(m);
    if (d.tipo === 'nonograma') for (const m of revisarNonograma(config, d.respuestas ?? [])) e(m);
    if (d.tipo === 'tuberias') for (const m of revisarTuberias(config, d.respuestas ?? [])) e(m);
    if (d.tipo === 'foto') for (const m of revisarFoto(config, d.respuestas ?? [])) e(m);
    if (d.tipo === 'cajafuerte') {
      const simbolos = (config.simbolos as unknown[] | undefined) ?? SIMBOLOS_CAJA;
      const largo = (config.largo as number | undefined) ?? 4;
      if (!Number.isInteger(largo) || largo < 3 || largo > 5) e('"largo" va de 3 a 5');
      if (simbolos.length < 4 || simbolos.length > 8) e('"simbolos" necesita de 4 a 8 sprites');
      if (new Set(simbolos).size !== simbolos.length) e('hay símbolos repetidos');
      if (!config.repetidos && simbolos.length < largo) e('sin "repetidos" hacen falta al menos tantos símbolos como "largo"');
      if (config.intentos !== undefined && (!Number.isInteger(config.intentos) || (config.intentos as number) < 5)) e('"intentos" debe ser 5 o más');
      if (d.puntaje_min !== 1) e('"puntaje_min" debe ser 1 (se envía al abrir la caja)');
    }
    if (d.tipo === 'escapada') {
      const antojos = (config.antojos as unknown[] | undefined) ?? ANTOJOS_ESCAPADA;
      if (antojos.length < 1 || antojos.length > 5) e('"antojos" lleva de 1 a 5 sprites');
      if (d.puntaje_min !== antojos.length) e(`"puntaje_min" debe ser ${antojos.length}, uno por antojo`);
      if (config.largo !== undefined && (typeof config.largo !== 'number' || config.largo < 300 || config.largo > 1200)) e('"largo" va de 300 a 1200');
    }
    if (d.tipo === 'laberinto') {
      const lado = Math.max(Number(config.tamano ?? 0), Number(config.ancho ?? 0), Number(config.alto ?? 0));
      if (lado > 30) e('el laberinto llega hasta 30 celdas por lado');
      if (config.llaves !== undefined && (!Number.isInteger(config.llaves) || (config.llaves as number) < 0 || (config.llaves as number) > 5)) e('"llaves" va de 0 a 5');
      if (config.ramas !== undefined && (typeof config.ramas !== 'number' || config.ramas < 0 || config.ramas > 1)) e('"ramas" va de 0 a 1');
    }
    if (d.tipo === 'sopaletras') {
      const limpias = (config.palabras as string[]).map((p) => comparable(p).replace(/[^a-z]/g, ''));
      if (new Set(limpias).size !== limpias.length) e('hay palabras repetidas');
      if (limpias.some((p) => p.length < 2)) e('cada palabra necesita al menos 2 letras');
      if (limpias.some((p) => p.length > 14)) e('ninguna palabra puede pasar de 14 letras');
    }

    // Pendientes
    const pendientes = (['config', 'respuestas', 'pistas', 'mensaje', 'media_premio'] as const).filter((k) => tieneTodo(d[k]));
    if (pendientes.length) avisos.push(`Día ${d.dia} (${d.tipo}): TODO en ${pendientes.join(', ')}`);

    // Archivos
    if (raiz) {
      const rutas = JSON.stringify([d.config, d.media_premio]).match(/media\/[^"]+/g) ?? [];
      for (const r of new Set(rutas)) {
        if (!r.includes('TODO') && !existsSync(join(raiz, 'public', r))) avisos.push(`Día ${d.dia}: falta el archivo public/${r}`);
      }
    }
  }
  for (let n = 1; n <= 25; n++) if (!vistos.has(n)) errores.push(`Falta el día ${n}`);
  return { errores, avisos };
}

function sql(valor: unknown): string {
  if (valor === null || valor === undefined) return 'NULL';
  if (typeof valor === 'number') return String(valor);
  const texto = typeof valor === 'string' ? valor : JSON.stringify(valor);
  return `'${texto.replace(/'/g, "''")}'`;
}

export function aSql(dias: DiaContenido[]): string {
  const filas = dias.map(
    (d) =>
      `(${[
        d.dia,
        sql(d.titulo),
        sql(d.tipo),
        sql(d.config),
        sql(d.respuestas),
        sql(d.puntaje_min),
        sql(d.pistas?.length ? d.pistas : null),
        sql(d.premio),
        sql(d.premio_sprite),
        sql(d.media_premio),
        sql(d.mensaje),
      ].join(',\n ')})`,
  );
  return `-- Generado por scripts/contenido.ts desde docs/CONTENIDO.md. No lo edites a mano:
-- cambia CONTENIDO.md y corre \`npm run contenido\`.
-- Contiene RESPUESTAS: el repositorio debe ser privado.

INSERT INTO dias (dia, titulo, tipo, config, respuestas, puntaje_min, pistas, premio, premio_sprite, media_premio, mensaje) VALUES
${filas.join(',\n\n')}
ON CONFLICT(dia) DO UPDATE SET
  titulo = excluded.titulo,
  tipo = excluded.tipo,
  config = excluded.config,
  respuestas = excluded.respuestas,
  puntaje_min = excluded.puntaje_min,
  pistas = excluded.pistas,
  premio = excluded.premio,
  premio_sprite = excluded.premio_sprite,
  media_premio = excluded.media_premio,
  mensaje = excluded.mensaje;
`;
}

// --- Línea de comandos ---
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
  const salida = resolve(raiz, process.argv[2] ?? 'migrations/0004_dias_reales.sql');
  const dias = leerContenido(readFileSync(join(raiz, 'docs/CONTENIDO.md'), 'utf8'));
  const { errores, avisos } = revisar(dias, raiz);
  if (errores.length) {
    console.error('No se generó la migración. Corrige esto en docs/CONTENIDO.md:\n' + errores.map((e) => `  - ${e}`).join('\n'));
    process.exit(1);
  }
  writeFileSync(salida, aSql(dias));
  console.log(`Listo: ${dias.length} días en ${salida}`);
  if (avisos.length) console.log(`\nPendientes (${avisos.length}):\n` + avisos.map((a) => `  - ${a}`).join('\n'));
}
