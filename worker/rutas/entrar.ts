import { Hono } from 'hono';
import type { Ctx } from '../entorno';
import { igualSeguro, normalizar } from '../respuestas';
import { crearSesion } from '../sesion';

export const entrar = new Hono<Ctx>();

entrar.post('/entrar', async (c) => {
  const db = c.env.DB;
  const recientes = await db
    .prepare(
      `SELECT COUNT(*) AS total FROM eventos
       WHERE tipo = 'entrada_fallida' AND creado_en >= datetime('now', '-60 seconds')`,
    )
    .first<{ total: number }>();
  if ((recientes?.total ?? 0) >= 10) return c.json({ error: 'muy_rapido' }, 429);

  const cuerpo = await c.req.json<{ frase?: unknown }>().catch(() => ({}) as { frase?: unknown });
  const frase = typeof cuerpo.frase === 'string' ? cuerpo.frase.slice(0, 200) : '';

  if (!frase || !igualSeguro(normalizar(frase), normalizar(c.env.FRASE_ENTRADA))) {
    await db.prepare(`INSERT INTO eventos (tipo) VALUES ('entrada_fallida')`).run();
    return c.json({ error: 'frase_incorrecta' }, 401);
  }

  await crearSesion(c);
  await db.prepare(`INSERT INTO eventos (tipo) VALUES ('entrada')`).run();
  return c.json({ ok: true });
});
