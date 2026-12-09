import { Hono } from 'hono';
import type { Ctx } from '../entorno';
import { ahoraSql } from '../fecha';
import { cargarVale, enlaceWhatsapp, parseDia, type Vale } from '../juego';

export const vales = new Hono<Ctx>();

vales.get('/vales', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT v.dia, d.titulo, d.premio, d.premio_sprite, d.mensaje, v.estado, v.ganado_en, v.pedido_en, v.canjeado_en
     FROM vales v JOIN dias d ON d.dia = v.dia ORDER BY v.dia`,
  ).all<Vale>();
  return c.json({ vales: results });
});

vales.post('/vales/:n/pedir', async (c) => {
  const n = parseDia(c.req.param('n'));
  if (n === null) return c.json({ error: 'dia_invalido' }, 404);
  const db = c.env.DB;
  const vale = await cargarVale(db, n);
  if (!vale) return c.json({ error: 'sin_vale' }, 404);
  if (vale.estado === 'canjeado') return c.json({ error: 'ya_canjeado' }, 409);

  if (vale.estado === 'disponible') {
    await db.batch([
      db.prepare(`UPDATE vales SET estado = 'pedido', pedido_en = ? WHERE dia = ? AND estado = 'disponible'`).bind(ahoraSql(), n),
      db.prepare(`INSERT INTO eventos (tipo, dia) VALUES ('pedido', ?)`).bind(n),
    ]);
  }
  const enlace = enlaceWhatsapp(c.env, `Quiero canjear mi vale del día ${n}: ${vale.premio}`);
  return c.json({ vale: await cargarVale(db, n), enlace });
});
