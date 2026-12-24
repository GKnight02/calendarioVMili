export type FotoRecuerdo = {
  id: number;
  /** URL de la imagen (la genera Vite). null = marcador de posición. */
  src: string | null;
  texto?: string;
};

/**
 * Las fotos se leen solas de la carpeta ./imagenes/ (jpg, jpeg, png, webp), en orden alfabético
 * de nombre: 01.jpg, 02.png... Sin fotos se muestran 8 marcadores para probar la experiencia.
 */
const ARCHIVOS = import.meta.glob('./imagenes/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const REALES: FotoRecuerdo[] = Object.entries(ARCHIVOS)
  .sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }))
  .map(([, src], i) => ({ id: i + 1, src }));

export const FOTOS: FotoRecuerdo[] = REALES.length
  ? REALES
  : Array.from({ length: 8 }, (_, i) => ({ id: i + 1, src: null, texto: `TODO: foto ${i + 1}` }));

/** Archivos de la canción (public/cicada/). */
export const AUDIO = '/cicada/cicada.mp3';
export const LETRA_ORIGINAL = '/cicada/cicada.en.lrc';
export const LETRA_ESPANOL = '/cicada/cicada.es.txt';
/** Positivo si el MP3 trae silencio extra al inicio y la letra va adelantada. */
export const DESFASE_LETRA_MS = 0;

/**
 * Mensajes grandes de los primeros segundos: salen sobre el cielo solo, sin fotos,
 * y cuando se van llega la primera foto (la letra entra hacia 0:13).
 * Tiempos en ms desde el inicio de la canción. Cámbialos a tu gusto.
 */
export const MENSAJES_INTRO = [
  { desde: 4000, hasta: 8200, texto: 'Ponte cómoda, que esto es para ti.' },
  { desde: 8700, hasta: 12400, texto: 'Espero que te guste lo que viene.' },
];

/** La primera foto llega justo cuando se van los mensajes; las fotos se reparten desde aquí hasta el final. */
export const FOTOS_DESDE_MS = 12_400;

/** La tarjeta con el nombre de la canción y de quien la canta: aparece en una esquina y se esconde. */
export const TARJETA_CANCION = { desde: 600, hasta: 7000, titulo: 'Cicada', artista: 'Good Kid' };
