import { ahoraSql } from './fecha';
import { esCorrecta, mascara, normalizar } from './respuestas';
import { TOTAL_DIAS, type Env, type FilaDia } from './entorno';
import { dibujos, pistasDe, revisarNonograma } from './nonograma';
import { revisarTuberias, type ParteTuberias } from './tuberias';

export const MAX_INTENTOS_POR_MINUTO = 20;
const FALLOS_PARA_AYUDA = 6;

export type Vale = {
  dia: number;
  titulo: string;
  premio: string;
  premio_sprite: string;
  /** Solo existe en vales ya ganados: el archivo de premio no se ve antes. */
  media_premio: string | null;
  mensaje: string | null;
  estado: 'disponible' | 'pedido' | 'canjeado';
  ganado_en: string;
  pedido_en: string | null;
  canjeado_en: string | null;
};

export function parseDia(valor: string | undefined): number | null {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1 && n <= TOTAL_DIAS ? n : null;
}

export function leerJson<T>(texto: string | null, porDefecto: T): T {
  if (!texto) return porDefecto;
  try {
    return JSON.parse(texto) as T;
  } catch {
    return porDefecto;
  }
}

export async function cargarDia(db: D1Database, n: number): Promise<FilaDia | null> {
  return db.prepare('SELECT * FROM dias WHERE dia = ?').bind(n).first<FilaDia>();
}

export type Dificultad = 'facil' | 'medio' | 'dificil';

/**
 * 1–10 fácil, 11–20 media, 21–25 difícil. Sale del número de día para que, si un juego
 * cambia de día, su dificultad lo siga; "dificultad" en la config la fuerza.
 */
export function dificultadDe(fila: Pick<FilaDia, 'dia' | 'config'>): Dificultad {
  const elegida = leerJson<Record<string, unknown>>(fila.config, {}).dificultad;
  if (elegida === 'facil' || elegida === 'medio' || elegida === 'dificil') return elegida;
  return fila.dia <= 10 ? 'facil' : fila.dia <= 20 ? 'medio' : 'dificil';
}

/** Config que sí puede ver el navegador. Nunca incluye respuestas ni media_premio. */
export function configPublica(fila: FilaDia): Record<string, unknown> {
  const config = leerJson<Record<string, unknown>>(fila.config, {});
  config.dificultad = dificultadDe(fila);
  switch (fila.tipo) {
    case 'ahorcado': {
      // Solo las máscaras ("___ ___"), una por palabra: las palabras nunca salen del servidor.
      const mascaras = palabrasAhorcado(fila).map(mascara);
      config.mascara = mascaras[0] ?? '';
      if (mascaras.length > 1) config.mascaras = mascaras;
      break;
    }
    case 'atrapadulces':
      // La meta se muestra en pantalla: es la misma que exige el servidor.
      config.meta = fila.puntaje_min ?? 1;
      break;
    case 'rascagana':
      // Lo que se raspa es el premio mismo.
      config.texto ??= fila.premio;
      config.sprite ??= fila.premio_sprite;
      break;
    case 'carta':
      config.regalo ??= fila.premio;
      break;
    case 'nonograma': {
      // Solo los números de cada parte: el dibujo nunca sale del servidor.
      const respuesta = leerJson<string[]>(fila.respuestas, [])[0] ?? '';
      config.partes = dibujos(respuesta).map(pistasDe);
      break;
    }
  }
  return config;
}

/**
 * Ahorcado: la respuesta es una o varias palabras unidas por "|" (se juegan en orden).
 * Al ganar, el navegador manda todas unidas por "|", igual que las preguntas de varias partes.
 */
export function palabrasAhorcado(fila: Pick<FilaDia, 'respuestas'>): string[] {
  const respuesta = leerJson<string[]>(fila.respuestas, [])[0] ?? '';
  return respuesta.split('|').map((p) => p.trim()).filter(Boolean);
}

/** Índice de palabra que pide el navegador (0 si no manda uno válido). */
export function indicePalabra(valor: unknown, total: number): number | null {
  if (valor === undefined || valor === null) return 0;
  const n = Number(valor);
  return Number.isInteger(n) && n >= 0 && n < total ? n : null;
}

/**
 * Revisa una respuesta escrita. En "emojis" con varias películas cada parte se revisa sola:
 * vale cualquiera de las formas listadas para esa película (de cualquier fila de respuestas),
 * y si falla se dice qué partes están bien (nunca cuáles son las respuestas).
 */
export function revisarRespuesta(fila: FilaDia, respuesta: string): { correcto: boolean; partes?: boolean[] } {
  const validas = leerJson<string[]>(fila.respuestas, []);
  if (fila.tipo === 'nonograma') {
    // Cada parte se revisa contra sus números; la respuesta junta las grillas con "|".
    const partes = revisarNonograma(validas[0] ?? '', respuesta);
    return { correcto: partes.length > 0 && partes.every(Boolean), partes };
  }
  if (fila.tipo === 'tuberias') {
    // El tablero revuelto es público; cada parte vale si son sus piezas, giradas, y el gas llega al horno.
    const partes = revisarTuberias(leerJson<{ partes?: ParteTuberias[] }>(fila.config, {}).partes ?? [], respuesta);
    return { correcto: partes.length > 0 && partes.every(Boolean), partes };
  }
  const total = partesRevisables(fila);
  if (!total) return { correcto: esCorrecta(respuesta, validas) };
  const dadas = respuesta.split('|');
  const partes = Array.from({ length: total }, (_, i) =>
    dadas.length === total && esCorrecta(dadas[i], validas.map((v) => v.split('|')[i] ?? '')),
  );
  return { correcto: partes.every(Boolean), partes };
}

/**
 * Cuántas partes se revisan por separado (0 si la respuesta va entera):
 * las películas de "emojis", las palabras del crucigrama y las escenas de "foto"
 * (en "foto" cada parte son todas las respuestas de esa escena: no se dice cuál falló).
 */
function partesRevisables(fila: FilaDia): number {
  const config = leerJson<{ peliculas?: unknown[]; palabras?: unknown[]; escenas?: unknown[] }>(fila.config, {});
  if (fila.tipo === 'foto' && Array.isArray(config.escenas)) return config.escenas.length;
  if (fila.tipo === 'emojis' && Array.isArray(config.peliculas) && config.peliculas.length >= 2) return config.peliculas.length;
  if (fila.tipo === 'crucigrama' && Array.isArray(config.palabras)) return config.palabras.length;
  return 0;
}

/** Fallos para ver la primera pista: antes en los días fáciles, después en los difíciles. */
const PRIMERA_PISTA: Record<Dificultad, number> = { facil: 1, medio: 2, dificil: 3 };

/** La primera pista según la dificultad; la siguiente, cada 2 fallos más. */
export function pistasVisibles(fila: FilaDia, fallos: number): string[] {
  const pistas = leerJson<string[]>(fila.pistas, []);
  const umbral = PRIMERA_PISTA[dificultadDe(fila)];
  if (fallos < umbral || pistas.length === 0) return [];
  return pistas.slice(0, Math.min(pistas.length, 1 + Math.floor((fallos - umbral) / 2)));
}

/** Ruleta: el servidor elige el segmento con azar criptográfico. */
export function sortearSegmento(fila: FilaDia): { indice: number; premio: string } | null {
  const segmentos = leerJson<{ segmentos?: unknown }>(fila.config, {}).segmentos;
  if (!Array.isArray(segmentos) || segmentos.length === 0) return null;
  const n = segmentos.length;
  // Rechazo para que todos los segmentos tengan la misma probabilidad.
  const limite = Math.floor(0x100000000 / n) * n;
  const caja = new Uint32Array(1);
  do crypto.getRandomValues(caja);
  while (caja[0] >= limite);
  const indice = caja[0] % n;
  return { indice, premio: String(segmentos[indice]) };
}

/** Índice del segmento que corresponde a un premio ya guardado (para que la ruleta pare ahí). */
export function indiceDeSegmento(fila: FilaDia, premio: string | undefined): number | undefined {
  const segmentos = leerJson<{ segmentos?: unknown[] }>(fila.config, {}).segmentos ?? [];
  const i = segmentos.indexOf(premio);
  return i >= 0 ? i : undefined;
}

export function enlaceWhatsapp(env: Pick<Env, 'WHATSAPP'>, texto: string): string {
  return `https://wa.me/${env.WHATSAPP}?text=${encodeURIComponent(texto)}`;
}

/** Tras varios fallos ofrece escribirte: nunca se queda bloqueada para siempre. */
export function ayuda(env: Pick<Env, 'WHATSAPP'>, fila: FilaDia, fallos: number): string | undefined {
  if (fallos < FALLOS_PARA_AYUDA) return undefined;
  return enlaceWhatsapp(env, `Necesito una ayudita con el día ${fila.dia}: "${fila.titulo}"`);
}

export function esDeHabilidad(fila: FilaDia): boolean {
  return fila.respuestas === null;
}

/** El premio del vale es el guardado al ganar (la ruleta lo decide); si no hay, el del día. */
export const COLUMNAS_VALE = `v.dia, d.titulo, COALESCE(v.premio, d.premio) AS premio, d.premio_sprite, d.media_premio,
  d.mensaje, v.estado, v.ganado_en, v.pedido_en, v.canjeado_en`;

export async function cargarVale(db: D1Database, n: number): Promise<Vale | null> {
  return db
    .prepare(
      `SELECT ${COLUMNAS_VALE} FROM vales v JOIN dias d ON d.dia = v.dia WHERE v.dia = ?`,
    )
    .bind(n)
    .first<Vale>();
}

/** Vale de muestra para la previsualización del admin (no toca la base). */
export function valeDePrueba(fila: FilaDia, premio = fila.premio): Vale {
  return {
    dia: fila.dia,
    titulo: fila.titulo,
    premio,
    premio_sprite: fila.premio_sprite,
    media_premio: fila.media_premio,
    mensaje: fila.mensaje,
    estado: 'disponible',
    ganado_en: ahoraSql(),
    pedido_en: null,
    canjeado_en: null,
  };
}

export async function demasiadosIntentos(db: D1Database, n: number): Promise<boolean> {
  const r = await db
    .prepare(
      `SELECT COUNT(*) AS total FROM eventos
       WHERE tipo = 'intento' AND dia = ? AND creado_en >= datetime('now', '-60 seconds')`,
    )
    .bind(n)
    .first<{ total: number }>();
  return (r?.total ?? 0) >= MAX_INTENTOS_POR_MINUTO;
}

/**
 * Registra un intento. Si es correcto, en el mismo batch marca el día,
 * crea el vale (una sola vez) y deja el evento: nunca queda un día sin su vale.
 * Devuelve el total de intentos del día.
 */
export async function registrarIntento(
  db: D1Database,
  n: number,
  correcto: boolean,
  detalle: string,
  /** Premio que queda en el vale (la ruleta manda el suyo). */
  premio?: string,
): Promise<number> {
  const t = ahoraSql();
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO progreso (dia, intentos, abierto_en) VALUES (?, 1, ?)
         ON CONFLICT(dia) DO UPDATE SET intentos = progreso.intentos + 1,
           abierto_en = COALESCE(progreso.abierto_en, excluded.abierto_en)`,
      )
      .bind(n, t),
    db.prepare(`INSERT INTO eventos (tipo, dia, detalle) VALUES ('intento', ?, ?)`).bind(n, detalle.slice(0, 120)),
  ];
  if (correcto) {
    stmts.push(
      db.prepare('UPDATE progreso SET completado_en = ? WHERE dia = ? AND completado_en IS NULL').bind(t, n),
      db
        .prepare('INSERT OR IGNORE INTO vales (dia, ganado_en, premio) VALUES (?, ?, COALESCE(?, (SELECT premio FROM dias WHERE dia = ?)))')
        .bind(n, t, premio ?? null, n),
      db.prepare(`INSERT INTO eventos (tipo, dia) VALUES ('completado', ?)`).bind(n),
    );
  }
  stmts.push(db.prepare('SELECT intentos FROM progreso WHERE dia = ?').bind(n));
  const resultados = await db.batch<{ intentos: number }>(stmts);
  return resultados[resultados.length - 1].results[0]?.intentos ?? 1;
}

export async function marcarAbierto(db: D1Database, n: number) {
  await db
    .prepare(
      `INSERT INTO progreso (dia, abierto_en) VALUES (?, ?)
       ON CONFLICT(dia) DO UPDATE SET abierto_en = COALESCE(progreso.abierto_en, excluded.abierto_en)`,
    )
    .bind(n, ahoraSql())
    .run();
}

export function textoDeEntrada(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const t = valor.slice(0, 300);
  return normalizar(t) ? t : null;
}

export function puntajeDeEntrada(valor: unknown): number | null {
  const n = typeof valor === 'number' ? valor : Number(valor);
  return Number.isFinite(n) && n >= 0 && n <= 100000 ? Math.floor(n) : null;
}
