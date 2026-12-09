import { Hono } from 'hono';
import type { Ctx } from './entorno';
import { requiereSesion } from './sesion';
import { entrar } from './rutas/entrar';
import { estado } from './rutas/estado';
import { dias } from './rutas/dias';
import { vales } from './rutas/vales';
import { admin } from './rutas/admin';

const app = new Hono<Ctx>().basePath('/api');

app.get('/salud', (c) => c.json({ ok: true }));

// Sin sesión: entrar (ella) y admin/entrar (él, con frase + clave).
app.route('/', entrar);

// Todo lo demás exige la cookie de sesión.
app.use('/estado', requiereSesion);
app.use('/dias/*', requiereSesion);
app.use('/vales', requiereSesion);
app.use('/vales/*', requiereSesion);

app.route('/', estado);
app.route('/', dias);
app.route('/', vales);
app.route('/', admin);

app.notFound((c) => c.json({ error: 'no_existe' }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: 'error_servidor' }, 500);
});

export default app;
