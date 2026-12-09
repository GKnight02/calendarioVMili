export type EstadoDia = 'bloqueado' | 'disponible' | 'completado';

export type DiaResumen = {
  dia: number;
  abre: string;
  estado: EstadoDia;
  titulo: string | null;
  tipo: string | null;
  premio_sprite: string | null;
};

export type Estado = {
  hoy: string;
  inicio: string;
  dias: DiaResumen[];
  completados: number;
  etapaGirasol: number;
  valesSinPedir: number;
};

export type EstadoVale = 'disponible' | 'pedido' | 'canjeado';

export type Vale = {
  dia: number;
  titulo: string;
  premio: string;
  premio_sprite: string;
  mensaje: string | null;
  estado: EstadoVale;
  ganado_en: string;
  pedido_en: string | null;
  canjeado_en: string | null;
};

export type DiaDetalle = {
  dia: number;
  titulo: string;
  tipo: string;
  config: Record<string, unknown>;
  completado: boolean;
  intentos: number;
  pistas: string[];
  ayuda?: string;
  vale: Vale | null;
  prueba?: boolean;
};

export type Resultado = {
  correcto: boolean;
  intentos: number;
  pistas: string[];
  ayuda?: string;
  vale: Vale | null;
  yaCompletado?: boolean;
  prueba?: boolean;
  /** Mensaje amable si algo falló (red, demasiados intentos). */
  error?: string;
};

/** Contrato de cada minijuego: Dia.tsx no necesita saber qué juego muestra. */
export type PropsJuego<C> = {
  config: C;
  /** Preguntas y acertijos. */
  enviarRespuesta: (r: string) => Promise<Resultado>;
  /** Juegos de habilidad. */
  enviarPuntaje: (p: number) => Promise<Resultado>;
  /** Solo el ahorcado: posiciones de una letra. */
  probarLetra: (letra: string) => Promise<number[]>;
  /** Llega tras 2 fallos. */
  pista?: string;
  dia: number;
};

export type Vista =
  | { v: 'cargando' }
  | { v: 'entrada' }
  | { v: 'calendario' }
  | { v: 'dia'; n: number; prueba?: boolean }
  | { v: 'vales' }
  | { v: 'admin' }
  | { v: 'muestrario' }
  | { v: 'sala'; n?: number };
