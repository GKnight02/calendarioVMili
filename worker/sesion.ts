import type { Context, MiddlewareHandler } from 'hono';
import { getSignedCookie, setSignedCookie } from 'hono/cookie';
import type { Ctx } from './entorno';

const COOKIE_SESION = 'sesion';
const COOKIE_ADMIN = 'admin';
const SESENTA_DIAS = 60 * 24 * 60 * 60;

function opciones(c: Context<Ctx>) {
  return {
    path: '/',
    httpOnly: true,
    // En localhost por http el navegador igual acepta Secure; en una IP de red local no.
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax' as const,
    maxAge: SESENTA_DIAS,
  };
}

export async function crearSesion(c: Context<Ctx>) {
  await setSignedCookie(c, COOKIE_SESION, `ella.${Date.now()}`, c.env.FIRMA_COOKIE, opciones(c));
}

export async function crearSesionAdmin(c: Context<Ctx>) {
  await setSignedCookie(c, COOKIE_ADMIN, `admin.${Date.now()}`, c.env.FIRMA_COOKIE, opciones(c));
}

export async function tieneSesion(c: Context<Ctx>): Promise<boolean> {
  const v = await getSignedCookie(c, c.env.FIRMA_COOKIE, COOKIE_SESION);
  return typeof v === 'string' && v.startsWith('ella.');
}

export async function esAdmin(c: Context<Ctx>): Promise<boolean> {
  const v = await getSignedCookie(c, c.env.FIRMA_COOKIE, COOKIE_ADMIN);
  return typeof v === 'string' && v.startsWith('admin.');
}

/** Exige la cookie de sesión de ella. */
export const requiereSesion: MiddlewareHandler<Ctx> = async (c, next) => {
  if (!(await tieneSesion(c))) return c.json({ error: 'sin_sesion' }, 401);
  await next();
};

/** Exige la cookie de sesión y además la de admin. */
export const requiereAdmin: MiddlewareHandler<Ctx> = async (c, next) => {
  if (!(await tieneSesion(c))) return c.json({ error: 'sin_sesion' }, 401);
  if (!(await esAdmin(c))) return c.json({ error: 'no_admin' }, 403);
  await next();
};
