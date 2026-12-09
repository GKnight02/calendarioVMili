import { Hono } from 'hono';
import { TOTAL_DIAS, type Ctx } from '../entorno';
import { estaDesbloqueado, etapaGirasol, fechaApertura, hoy } from '../fecha';

export const estado = new Hono<Ctx>();

type Fila = {
  dia: number;
  titulo: string;
  tipo: string;
  premio_sprite: string;
  completado_en: string | null;
  vale_estado: string | null;
};

estado.get('/estado', async (c) => {
  const fechaHoy = hoy(c.env);
  const inicio = c.env.FECHA_INICIO;
  const { results } = await c.env.DB.prepare(
    `SELECT d.dia, d.titulo, d.tipo, d.premio_sprite, p.completado_en, v.estado AS vale_estado
     FROM dias d
     LEFT JOIN progreso p ON p.dia = d.dia
     LEFT JOIN vales v ON v.dia = d.dia
     ORDER BY d.dia`,
  ).all<Fila>();

  const porDia = new Map(results.map((f) => [f.dia, f]));
  const dias = [];
  let completados = 0;
  for (let n = 1; n <= TOTAL_DIAS; n++) {
    const f = porDia.get(n);
    const abre = fechaApertura(inicio, n);
    const abierto = estaDesbloqueado(n, fechaHoy, inicio);
    const completado = Boolean(f?.completado_en);
    if (completado) completados++;
    dias.push({
      dia: n,
      abre,
      estado: completado ? 'completado' : abierto ? 'disponible' : 'bloqueado',
      // De los días cerrados no se revela nada más que la fecha.
      titulo: abierto && f ? f.titulo : null,
      tipo: abierto && f ? f.tipo : null,
      premio_sprite: completado && f ? f.premio_sprite : null,
    });
  }

  const valesSinPedir = results.filter((f) => f.vale_estado === 'disponible').length;

  return c.json({
    hoy: fechaHoy,
    inicio,
    dias,
    completados,
    etapaGirasol: etapaGirasol(completados),
    valesSinPedir,
  });
});
