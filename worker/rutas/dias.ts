import { Hono, type Context } from 'hono';
import type { Ctx, FilaDia } from '../entorno';
import { estaDesbloqueado, hoy } from '../fecha';
import {
  ayuda,
  cargarDia,
  cargarVale,
  configPublica,
  demasiadosIntentos,
  esDeHabilidad,
  indiceDeSegmento,
  leerJson,
  marcarAbierto,
  parseDia,
  pistasVisibles,
  puntajeDeEntrada,
  registrarIntento,
  sortearSegmento,
  textoDeEntrada,
} from '../juego';
import { esCorrecta, letraNormalizada, posicionesDeLetra } from '../respuestas';

export const dias = new Hono<Ctx>();

type Progreso = { intentos: number; completado_en: string | null };

/** Carga el día solo si existe y ya está desbloqueado según la fecha de Lima. */
async function diaAbierto(c: Context<Ctx>): Promise<FilaDia | Response> {
  const n = parseDia(c.req.param('n'));
  if (n === null) return c.json({ error: 'dia_invalido' }, 404);
  if (!estaDesbloqueado(n, hoy(c.env), c.env.FECHA_INICIO)) return c.json({ error: 'aun_no' }, 403);
  const fila = await cargarDia(c.env.DB, n);
  if (!fila) return c.json({ error: 'dia_invalido' }, 404);
  return fila;
}

async function progresoDe(db: D1Database, n: number): Promise<Progreso> {
  return (
    (await db.prepare('SELECT intentos, completado_en FROM progreso WHERE dia = ?').bind(n).first<Progreso>()) ?? {
      intentos: 0,
      completado_en: null,
    }
  );
}

dias.get('/dias/:n', async (c) => {
  const fila = await diaAbierto(c);
  if (fila instanceof Response) return fila;
  await marcarAbierto(c.env.DB, fila.dia);
  const p = await progresoDe(c.env.DB, fila.dia);
  const completado = Boolean(p.completado_en);
  return c.json({
    dia: fila.dia,
    titulo: fila.titulo,
    tipo: fila.tipo,
    config: configPublica(fila),
    completado,
    intentos: p.intentos,
    pistas: completado ? [] : pistasVisibles(fila, p.intentos),
    ayuda: completado ? undefined : ayuda(c.env, fila, p.intentos),
    vale: completado ? await cargarVale(c.env.DB, fila.dia) : null,
  });
});

/** Respuesta común para responder y puntaje. */
async function evaluar(c: Context<Ctx>, fila: FilaDia, correcto: boolean, detalle: string) {
  const db = c.env.DB;
  const ruleta = fila.tipo === 'ruleta';
  const previo = await progresoDe(db, fila.dia);
  if (previo.completado_en) {
    // Idempotente: no se crea un segundo vale y la ruleta repite lo que ya salió.
    const vale = correcto ? await cargarVale(db, fila.dia) : null;
    return c.json({
      correcto,
      yaCompletado: true,
      intentos: previo.intentos,
      pistas: [],
      vale,
      indice: ruleta ? indiceDeSegmento(fila, vale?.premio) : undefined,
    });
  }
  if (await demasiadosIntentos(db, fila.dia)) return c.json({ error: 'muy_rapido' }, 429);

  const sorteo = ruleta && correcto ? sortearSegmento(fila) : null;
  const intentos = await registrarIntento(db, fila.dia, correcto, sorteo ? `ruleta: ${sorteo.premio}` : detalle, sorteo?.premio);
  if (correcto) {
    const vale = await cargarVale(db, fila.dia);
    return c.json({
      correcto: true,
      intentos,
      pistas: [],
      vale,
      // Si dos pedidos se cruzan, manda lo que quedó guardado, no lo sorteado.
      indice: ruleta ? indiceDeSegmento(fila, vale?.premio) : undefined,
    });
  }
  return c.json({
    correcto: false,
    intentos,
    pistas: pistasVisibles(fila, intentos),
    ayuda: ayuda(c.env, fila, intentos),
    vale: null,
  });
}

dias.post('/dias/:n/responder', async (c) => {
  const fila = await diaAbierto(c);
  if (fila instanceof Response) return fila;
  if (esDeHabilidad(fila)) return c.json({ error: 'usa_puntaje' }, 400);
  const cuerpo = await c.req.json<{ respuesta?: unknown }>().catch(() => ({}) as { respuesta?: unknown });
  const respuesta = textoDeEntrada(cuerpo.respuesta);
  if (respuesta === null) return c.json({ error: 'respuesta_vacia' }, 400);
  const correcto = esCorrecta(respuesta, leerJson<string[]>(fila.respuestas, []));
  return evaluar(c, fila, correcto, respuesta);
});

dias.post('/dias/:n/puntaje', async (c) => {
  const fila = await diaAbierto(c);
  if (fila instanceof Response) return fila;
  if (!esDeHabilidad(fila)) return c.json({ error: 'usa_responder' }, 400);
  const cuerpo = await c.req.json<{ puntaje?: unknown }>().catch(() => ({}) as { puntaje?: unknown });
  const puntaje = puntajeDeEntrada(cuerpo.puntaje);
  if (puntaje === null) return c.json({ error: 'puntaje_invalido' }, 400);
  const correcto = puntaje >= (fila.puntaje_min ?? 1);
  return evaluar(c, fila, correcto, `puntaje ${puntaje}`);
});

/** Ahorcado: revela solo dónde está la letra pedida. No cuenta como intento. */
dias.post('/dias/:n/letra', async (c) => {
  const fila = await diaAbierto(c);
  if (fila instanceof Response) return fila;
  if (fila.tipo !== 'ahorcado') return c.json({ error: 'no_aplica' }, 400);
  const cuerpo = await c.req.json<{ letra?: unknown }>().catch(() => ({}) as { letra?: unknown });
  const letra = typeof cuerpo.letra === 'string' ? letraNormalizada(cuerpo.letra) : null;
  if (!letra) return c.json({ error: 'letra_invalida' }, 400);
  const palabra = leerJson<string[]>(fila.respuestas, [])[0] ?? '';
  return c.json({ letra, posiciones: posicionesDeLetra(palabra, letra) });
});
