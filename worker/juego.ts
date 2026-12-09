import { ahoraSql } from './fecha';
import { mascara, normalizar } from './respuestas';
import { TOTAL_DIAS, type Env, type FilaDia } from './entorno';

export const MAX_INTENTOS_POR_MINUTO = 20;
const FALLOS_PARA_AYUDA = 6;

export type Vale = {
  dia: number;
  titulo: string;
  premio: string;
  premio_sprite: string;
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

/** Config que sí puede ver el navegador. Nunca incluye respuestas. */
export function configPublica(fila: FilaDia): Record<string, unknown> {
  const config = leerJson<Record<string, unknown>>(fila.config, {});
  if (fila.tipo === 'ahorcado') {
    const palabra = leerJson<string[]>(fila.respuestas, [])[0] ?? '';
    config.mascara = mascara(palabra);
  }
  return config;
}

/** Pista 1 tras 2 fallos, la siguiente cada 2 fallos más. */
export function pistasVisibles(fila: FilaDia, fallos: number): string[] {
  const pistas = leerJson<string[]>(fila.pistas, []);
  if (fallos < 2 || pistas.length === 0) return [];
  return pistas.slice(0, Math.min(pistas.length, 1 + Math.floor((fallos - 2) / 2)));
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

export async function cargarVale(db: D1Database, n: number): Promise<Vale | null> {
  return db
    .prepare(
      `SELECT v.dia, d.titulo, d.premio, d.premio_sprite, d.mensaje, v.estado, v.ganado_en, v.pedido_en, v.canjeado_en
       FROM vales v JOIN dias d ON d.dia = v.dia WHERE v.dia = ?`,
    )
    .bind(n)
    .first<Vale>();
}

/** Vale de muestra para la previsualización del admin (no toca la base). */
export function valeDePrueba(fila: FilaDia): Vale {
  return {
    dia: fila.dia,
    titulo: fila.titulo,
    premio: fila.premio,
    premio_sprite: fila.premio_sprite,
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
      db.prepare('INSERT OR IGNORE INTO vales (dia, ganado_en) VALUES (?, ?)').bind(n, t),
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
