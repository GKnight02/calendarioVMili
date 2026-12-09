import { TOTAL_DIAS, type Env } from './entorno';

const formatoLima = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Fecha de hoy en Lima como 'YYYY-MM-DD'. Nunca usa la hora del navegador. */
export function hoyEnLima(ahora: Date = new Date()): string {
  return formatoLima.format(ahora);
}

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

/** "Hoy" para el Worker: FECHA_SIMULADA en local, Lima en producción. */
export function hoy(env: Pick<Env, 'FECHA_SIMULADA'>, ahora: Date = new Date()): string {
  const simulada = env.FECHA_SIMULADA?.trim();
  if (simulada && FECHA_ISO.test(simulada)) return simulada;
  return hoyEnLima(ahora);
}

export function sumarDias(fecha: string, n: number): string {
  const [a, m, d] = fecha.split('-').map(Number);
  const t = new Date(Date.UTC(a, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** Fecha en que abre el día n (n = 1 abre en FECHA_INICIO). */
export function fechaApertura(inicio: string, n: number): string {
  return sumarDias(inicio, n - 1);
}

/** El día n se abre cuando hoy >= FECHA_INICIO + (n − 1) días. Los días saltados siguen abiertos. */
export function estaDesbloqueado(n: number, fechaHoy: string, inicio: string): boolean {
  if (!Number.isInteger(n) || n < 1 || n > TOTAL_DIAS) return false;
  return fechaHoy >= fechaApertura(inicio, n);
}

export function diasDesbloqueados(fechaHoy: string, inicio: string): number {
  let n = 0;
  for (let i = 1; i <= TOTAL_DIAS; i++) if (estaDesbloqueado(i, fechaHoy, inicio)) n = i;
  return n;
}

/** Etapa del girasol (0 a 5): florece completo solo con los 25 días. */
export function etapaGirasol(completados: number): number {
  if (completados >= TOTAL_DIAS) return 5;
  return Math.min(4, Math.floor(completados / 6));
}

/** Marca de tiempo UTC con formato de SQLite. */
export function ahoraSql(ahora: Date = new Date()): string {
  return ahora.toISOString().replace('T', ' ').slice(0, 19);
}
