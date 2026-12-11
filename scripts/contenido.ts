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
  hamburguesa: { obligatorios: ['enunciado'], opcionales: ['pisos'], habilidad: true },
  polluelo: { obligatorios: ['enunciado'], opcionales: [], habilidad: true },
  ramo: { obligatorios: ['enunciado'], opcionales: ['ramos'], habilidad: true },
  peluchera: { obligatorios: ['enunciado'], opcionales: ['pedido', 'intentos'], habilidad: true },
  cielo: { obligatorios: ['enunciado'], opcionales: [], habilidad: true },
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
  laberinto: { obligatorios: ['enunciado'], opcionales: ['tamano', 'ancho', 'alto', 'semilla', 'niebla', 'meta'], habilidad: true },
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
