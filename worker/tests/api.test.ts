import { beforeEach, describe, expect, it } from 'vitest';
import app from '../index';
import type { Env } from '../entorno';
import { crearD1 } from './d1falsa';

let env: Env;

function nuevoEnv(extra: Partial<Env> = {}): Env {
  return {
    DB: crearD1(),
    FRASE_ENTRADA: '2 de agosto',
    CLAVE_ADMIN: 'clave-secreta',
    FIRMA_COOKIE: 'firma-de-prueba-con-mas-de-32-caracteres',
    FECHA_INICIO: '2026-12-01',
    WHATSAPP: '51999999999',
    FECHA_SIMULADA: '2026-12-08',
    ...extra,
  };
}

function cookiesDe(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
}

async function entrar(): Promise<string> {
  const res = await app.request('/api/entrar', { method: 'POST', body: JSON.stringify({ frase: '  2 De Agosto! ' }), headers: { 'Content-Type': 'application/json' } }, env);
  expect(res.status).toBe(200);
  return cookiesDe(res);
}

function pedir(ruta: string, cookie: string, cuerpo?: unknown) {
  return app.request(
    ruta,
    cuerpo === undefined
      ? { headers: { Cookie: cookie } }
      : { method: 'POST', body: JSON.stringify(cuerpo), headers: { Cookie: cookie, 'Content-Type': 'application/json' } },
    env,
  );
}

beforeEach(() => {
  env = nuevoEnv();
});

describe('sesión', () => {
  it('rechaza una frase incorrecta y no crea cookie', async () => {
    const res = await app.request('/api/entrar', { method: 'POST', body: JSON.stringify({ frase: 'otra' }) }, env);
    expect(res.status).toBe(401);
    expect(res.headers.getSetCookie()).toHaveLength(0);
  });

  it('sin cookie no hay estado', async () => {
    expect((await app.request('/api/estado', {}, env)).status).toBe(401);
  });

  it('una cookie alterada no sirve', async () => {
    const cookie = await entrar();
    const alterada = cookie.replace(/ella\.\d+/, 'ella.1');
    expect((await pedir('/api/estado', alterada)).status).toBe(401);
  });

  it('la cookie es HttpOnly, SameSite=Lax y dura 60 días', async () => {
    const res = await app.request('/api/entrar', { method: 'POST', body: JSON.stringify({ frase: '2 de agosto' }) }, env);
    const c = res.headers.getSetCookie()[0];
    expect(c).toMatch(/HttpOnly/);
    expect(c).toMatch(/SameSite=Lax/);
    expect(c).toMatch(/Max-Age=5184000/);
  });
});

describe('estado y desbloqueo', () => {
  it('marca 8 días disponibles el 8 de diciembre y oculta los cerrados', async () => {
    const cookie = await entrar();
    const datos = await (await pedir('/api/estado', cookie)).json<any>();
    expect(datos.hoy).toBe('2026-12-08');
    expect(datos.dias.filter((d: any) => d.estado === 'disponible')).toHaveLength(8);
    const cerrado = datos.dias[9];
    expect(cerrado.estado).toBe('bloqueado');
    expect(cerrado.titulo).toBeNull();
    expect(cerrado.abre).toBe('2026-12-10');
  });

  it('un día futuro devuelve 403', async () => {
    const cookie = await entrar();
    expect((await pedir('/api/dias/20', cookie)).status).toBe(403);
    expect((await pedir('/api/dias/20/responder', cookie, { respuesta: 'x' })).status).toBe(403);
  });
});

describe('respuestas', () => {
  it('GET /api/dias/:n nunca incluye respuestas', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-25' });
    const cookie = await entrar();
    for (let n = 1; n <= 25; n++) {
      const res = await pedir(`/api/dias/${n}`, cookie);
      expect(res.status).toBe(200);
      const texto = await res.text();
      expect(texto).not.toMatch(/"respuestas"/);
      expect(texto).not.toMatch(/puntaje_min/);
    }
    const dia1 = await (await pedir('/api/dias/1', cookie)).text();
    expect(dia1).not.toMatch(/agosto/i);
    const ahorcado = await (await pedir('/api/dias/6', cookie)).json<any>();
    expect(ahorcado.config.mascara).toBe('___________');
    expect(JSON.stringify(ahorcado)).not.toMatch(/hamburguesa/);
  });

  it('acepta mayúsculas y sin tildes, y da pista tras 2 fallos', async () => {
    const cookie = await entrar();
    const r1 = await (await pedir('/api/dias/1/responder', cookie, { respuesta: '5 de mayo' })).json<any>();
    expect(r1.correcto).toBe(false);
    expect(r1.pistas).toEqual([]);
    const r2 = await (await pedir('/api/dias/1/responder', cookie, { respuesta: '6 de mayo' })).json<any>();
    expect(r2.pistas).toEqual(['Fue en invierno']);
    const r3 = await (await pedir('/api/dias/1/responder', cookie, { respuesta: 'DOS DE AGOSTO' })).json<any>();
    expect(r3.correcto).toBe(true);
    expect(r3.vale.premio).toBe('Vale por un bombón');
    expect(r3.intentos).toBe(3);
  });

  it('completar dos veces no duplica el vale', async () => {
    const cookie = await entrar();
    await pedir('/api/dias/1/responder', cookie, { respuesta: '2 de agosto' });
    const otra = await (await pedir('/api/dias/1/responder', cookie, { respuesta: '2/8' })).json<any>();
    expect(otra.yaCompletado).toBe(true);
    const { vales } = await (await pedir('/api/vales', cookie)).json<any>();
    expect(vales).toHaveLength(1);
    const estado = await (await pedir('/api/estado', cookie)).json<any>();
    expect(estado.completados).toBe(1);
    expect(estado.dias[0].estado).toBe('completado');
  });

  it('juegos de habilidad exigen el puntaje mínimo', async () => {
    const cookie = await entrar();
    const bajo = await (await pedir('/api/dias/7/puntaje', cookie, { puntaje: 9 })).json<any>();
    expect(bajo.correcto).toBe(false);
    const alto = await (await pedir('/api/dias/7/puntaje', cookie, { puntaje: 15 })).json<any>();
    expect(alto.correcto).toBe(true);
    expect(alto.vale.dia).toBe(7);
  });

  it('limita a 20 intentos por minuto por día', async () => {
    const cookie = await entrar();
    for (let i = 0; i < 20; i++) await pedir('/api/dias/1/responder', cookie, { respuesta: `no ${i}` });
    expect((await pedir('/api/dias/1/responder', cookie, { respuesta: '2 de agosto' })).status).toBe(429);
  });

  it('el ahorcado revela posiciones de una letra', async () => {
    const cookie = await entrar();
    const r = await (await pedir('/api/dias/6/letra', cookie, { letra: 'A' })).json<any>();
    expect(r.posiciones).toEqual([1, 10]);
  });
});

describe('vales', () => {
  it('pedir pasa a pedido y devuelve el enlace de WhatsApp', async () => {
    const cookie = await entrar();
    await pedir('/api/dias/1/responder', cookie, { respuesta: '2 de agosto' });
    const r = await (await pedir('/api/vales/1/pedir', cookie, {})).json<any>();
    expect(r.vale.estado).toBe('pedido');
    expect(r.enlace).toMatch(/^https:\/\/wa\.me\/51999999999\?text=/);
    expect(decodeURIComponent(r.enlace)).toMatch(/día 1/);
  });
});

describe('admin', () => {
  async function entrarAdmin() {
    const res = await app.request('/api/admin/entrar', { method: 'POST', body: JSON.stringify({ frase: '2 de agosto', clave: 'clave-secreta' }) }, env);
    expect(res.status).toBe(200);
    return cookiesDe(res);
  }

  it('sin clave no hay panel', async () => {
    const cookie = await entrar();
    expect((await pedir('/api/admin/resumen', cookie)).status).toBe(403);
    const mal = await app.request('/api/admin/entrar', { method: 'POST', body: JSON.stringify({ frase: '2 de agosto', clave: 'no' }) }, env);
    expect(mal.status).toBe(401);
  });

  it('previsualiza un día futuro sin tocar el progreso y marca entregado', async () => {
    const cookie = await entrarAdmin();
    const dia = await (await pedir('/api/admin/dias/20', cookie)).json<any>();
    expect(dia.tipo).toBe('ordenar');
    const r = await (await pedir('/api/admin/dias/20/responder', cookie, { respuesta: 'Comer|Dormir|Cine|Playa' })).json<any>();
    expect(r.correcto).toBe(true);
    const resumen = await (await pedir('/api/admin/resumen', cookie)).json<any>();
    expect(resumen.dias[19].completado_en).toBeNull();

    await pedir('/api/dias/1/responder', cookie, { respuesta: '2 de agosto' });
    expect((await pedir('/api/admin/vales/1/entregar', cookie, {})).status).toBe(200);
    const { vales } = await (await pedir('/api/vales', cookie)).json<any>();
    expect(vales[0].estado).toBe('canjeado');
  });
});
