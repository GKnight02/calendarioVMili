import type { DiaDetalle, Estado, Resultado, Vale } from '../tipos';

export class ErrorApi extends Error {
  constructor(
    readonly estado: number,
    readonly codigo: string,
  ) {
    super(codigo);
  }
}

async function pedir<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${ruta}`, {
      method: cuerpo === undefined ? 'GET' : 'POST',
      credentials: 'include',
      headers: cuerpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi(0, 'sin_conexion');
  }
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) throw new ErrorApi(res.status, (datos as { error?: string }).error ?? 'error');
  return datos as T;
}

/**
 * 'ella' juega de verdad; 'prueba' es la previsualización del admin (no guarda nada);
 * 'demo' es la sala de juegos (/sala): todo se resuelve en el navegador con contenido inventado.
 */
export type Modo = 'ella' | 'prueba' | 'demo';
const demo = () => import('../juegos/demo');
const base = (modo: Modo, n: number) => (modo === 'prueba' ? `/admin/dias/${n}` : `/dias/${n}`);

export const api = {
  entrar: (frase: string) => pedir<{ ok: true }>('/entrar', { frase }),
  estado: () => pedir<Estado>('/estado'),
  dia: async (n: number, modo: Modo) =>
    modo === 'demo' ? (await demo()).diaDemo(n) : pedir<DiaDetalle>(base(modo, n)),
  responder: async (n: number, respuesta: string, modo: Modo, fallos: number) =>
    modo === 'demo'
      ? (await demo()).responderDemo(n, respuesta)
      : pedir<Resultado>(`${base(modo, n)}/responder`, { respuesta, fallos }),
  puntaje: async (n: number, puntaje: number, modo: Modo, fallos: number) =>
    modo === 'demo'
      ? (await demo()).puntajeDemo(n, puntaje)
      : pedir<Resultado>(`${base(modo, n)}/puntaje`, { puntaje, fallos }),
  letra: async (n: number, letra: string, modo: Modo, palabra = 0) =>
    modo === 'demo'
      ? (await demo()).letraDemo(n, letra, palabra)
      : pedir<{ letra: string; posiciones: number[] }>(`${base(modo, n)}/letra`, { letra, palabra }),
  vales: () => pedir<{ vales: Vale[] }>('/vales'),
  pedirVale: (n: number) => pedir<{ vale: Vale; enlace: string }>(`/vales/${n}/pedir`, {}),
  adminEntrar: (frase: string, clave: string) => pedir<{ ok: true }>('/admin/entrar', { frase, clave }),
  adminResumen: () => pedir<ResumenAdmin>('/admin/resumen'),
  entregar: (n: number) => pedir<{ ok: true }>(`/admin/vales/${n}/entregar`, {}),
  guardarMensaje: (n: number, mensaje: string) =>
    pedir<{ ok: true; mensaje: string | null }>(`/admin/dias/${n}/mensaje`, { mensaje }),
};

export type FilaAdmin = {
  dia: number;
  titulo: string;
  tipo: string;
  premio: string;
  premio_sprite: string;
  mensaje: string | null;
  abre: string;
  intentos: number | null;
  abierto_en: string | null;
  completado_en: string | null;
  vale_estado: 'disponible' | 'pedido' | 'canjeado' | null;
  pedido_en: string | null;
  canjeado_en: string | null;
};

export type ResumenAdmin = {
  hoy: string;
  inicio: string;
  simulada: boolean;
  dias: FilaAdmin[];
  eventos: { id: number; tipo: string; dia: number | null; detalle: string | null; creado_en: string }[];
};

/** Texto amable para cada error de la API. */
export function mensajeDeError(e: unknown): string {
  if (!(e instanceof ErrorApi)) return 'Algo se enredó. Prueba otra vez.';
  switch (e.codigo) {
    case 'sin_conexion':
      return 'Parece que no hay internet. Revisa tu conexión.';
    case 'muy_rapido':
      return 'Más despacito: espera un minuto y vuelve a probar.';
    case 'aun_no':
      return 'Este día todavía no abre.';
    case 'frase_incorrecta':
      return 'Mmm, ese no es su nombre. Prueba otra vez.';
    case 'credenciales':
      return 'Frase o clave incorrecta.';
    case 'mensaje_largo':
      return 'El mensaje es muy largo (máximo 600 letras).';
    case 'sin_sesion':
      return 'Tu sesión terminó. Vuelve a entrar.';
    default:
      return 'Algo se enredó. Prueba otra vez.';
  }
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];

/** '2026-12-12' → '12 dic' */
export function fechaCorta(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MESES[m - 1]}`;
}

/** '2026-12-12' → '12 de diciembre' */
export function fechaLarga(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} de ${MESES_LARGOS[m - 1]}`;
}

/** Marca SQLite UTC → fecha y hora en Lima. */
export function fechaHora(sql: string | null): string {
  if (!sql) return '—';
  const f = new Date(sql.replace(' ', 'T') + 'Z');
  return f.toLocaleString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
