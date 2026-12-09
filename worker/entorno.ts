export type Env = {
  DB: D1Database;
  FRASE_ENTRADA: string;
  CLAVE_ADMIN: string;
  FIRMA_COOKIE: string;
  FECHA_INICIO: string;
  WHATSAPP: string;
  /** Solo en .dev.vars: reemplaza "hoy" para probar. */
  FECHA_SIMULADA?: string;
};

export type Ctx = { Bindings: Env };

/** Fila de la tabla dias tal como sale de D1. */
export type FilaDia = {
  dia: number;
  titulo: string;
  tipo: string;
  config: string;
  respuestas: string | null;
  puntaje_min: number | null;
  pistas: string | null;
  premio: string;
  premio_sprite: string;
  /** Video, audio o foto que se muestra solo al ganar. */
  media_premio: string | null;
  mensaje: string | null;
};

export const TOTAL_DIAS = 25;
