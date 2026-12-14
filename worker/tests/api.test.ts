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
    expect(dia1).not.toMatch(/rara/i);
    // el crucigrama manda dónde va cada palabra y su pista, nunca las letras
    const crucigrama = await (await pedir('/api/dias/15', cookie)).json<any>();
    expect(crucigrama.tipo).toBe('crucigrama');
    expect(crucigrama.config.palabras).toHaveLength(10);
    expect(JSON.stringify(crucigrama)).not.toMatch(/rivera|bonobon|brasa|polluelo|girasol|pizza|gomitas|princesa|peluche|helado/i);
    const ruleta = await (await pedir('/api/dias/21', cookie)).json<any>();
    expect(ruleta.config.segmentos).toHaveLength(6);
    expect(ruleta.config).not.toHaveProperty('gana');
    // el video del día 22 no viaja antes de ganar
    expect(await (await pedir('/api/dias/22', cookie)).text()).not.toMatch(/mp4|media_premio/);
  });

  it('cada día dice su dificultad: 1–10 fácil, 11–20 media, 21–25 difícil', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-25' });
    const cookie = await entrar();
    const nivel = async (n: number) => (await (await pedir(`/api/dias/${n}`, cookie)).json<any>()).config.dificultad;
    expect(await nivel(1)).toBe('facil');
    expect(await nivel(10)).toBe('facil');
    expect(await nivel(11)).toBe('medio');
    expect(await nivel(20)).toBe('medio');
    expect(await nivel(21)).toBe('dificil');
    expect(await nivel(25)).toBe('dificil');
  });

  it('acepta mayúsculas y sin tildes; en un día fácil la pista sale tras 1 fallo', async () => {
    const cookie = await entrar();
    const r1 = await (await pedir('/api/dias/1/responder', cookie, { respuesta: '5 de mayo' })).json<any>();
    expect(r1.correcto).toBe(false);
    expect(r1.pistas).toEqual(['Es una sola palabra']);
    const r2 = await (await pedir('/api/dias/1/responder', cookie, { respuesta: '6 de mayo' })).json<any>();
    expect(r2.pistas).toEqual(['Es una sola palabra']);
    const r3 = await (await pedir('/api/dias/1/responder', cookie, { respuesta: '7 de mayo' })).json<any>();
    expect(r3.pistas).toEqual(['Es una sola palabra', 'Empieza con R']);
    const r4 = await (await pedir('/api/dias/1/responder', cookie, { respuesta: '¡RÁRA!' })).json<any>();
    expect(r4.correcto).toBe(true);
    expect(r4.vale.premio).toBe('Vale por un Bon o Bon');
    expect(r4.intentos).toBe(4);
  });

  it('en un día difícil la primera pista espera 3 fallos', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-25' });
    const cookie = await entrar();
    // Un día difícil con respuestas escritas: se fuerza en la base (los del contenido son de habilidad).
    await env.DB.prepare(`UPDATE dias SET tipo = 'acertijo', respuestas = '["girasol"]', puntaje_min = NULL, pistas = '["Mira al costado del estante"]' WHERE dia = 24`).run();
    const fallar = async () => (await (await pedir('/api/dias/24/responder', cookie, { respuesta: 'luna' })).json<any>()).pistas;
    expect(await fallar()).toEqual([]);
    expect(await fallar()).toEqual([]);
    expect(await fallar()).toEqual(['Mira al costado del estante']);
  });

  it('las preguntas de varias partes se responden unidas por |', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-05' });
    const cookie = await entrar();
    const dia = await (await pedir('/api/dias/5', cookie)).json<any>();
    expect(dia.config.preguntas).toHaveLength(3);
    const mal = await (await pedir('/api/dias/5/responder', cookie, { respuesta: 'Te Esperaba|Cielo Rojo|Me Muero' })).json<any>();
    expect(mal.correcto).toBe(false);
    const bien = await (await pedir('/api/dias/5/responder', cookie, { respuesta: 'Que Lo Nuestro Se Quede Nuestro|Cielo Rojo|Me Muero' })).json<any>();
    expect(bien.correcto).toBe(true);
  });

  it('la peluchera pide los ocho peluches del pedido', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-14' });
    const cookie = await entrar();
    const dia = await (await pedir('/api/dias/14', cookie)).json<any>();
    expect(dia.tipo).toBe('peluchera');
    const pocos = await (await pedir('/api/dias/14/puntaje', cookie, { puntaje: 7 })).json<any>();
    expect(pocos.correcto).toBe(false);
    const bien = await (await pedir('/api/dias/14/puntaje', cookie, { puntaje: 8 })).json<any>();
    expect(bien.correcto).toBe(true);
    expect(bien.vale.premio).toBe('Vale por un peluche');
  });

  it('completar dos veces no duplica el vale', async () => {
    const cookie = await entrar();
    await pedir('/api/dias/1/responder', cookie, { respuesta: 'rara' });
    const otra = await (await pedir('/api/dias/1/responder', cookie, { respuesta: 'muy rara' })).json<any>();
    expect(otra.yaCompletado).toBe(true);
    const { vales } = await (await pedir('/api/vales', cookie)).json<any>();
    expect(vales).toHaveLength(1);
    const estado = await (await pedir('/api/estado', cookie)).json<any>();
    expect(estado.completados).toBe(1);
    expect(estado.dias[0].estado).toBe('completado');
  });

  it('juegos de habilidad exigen el puntaje mínimo', async () => {
    const cookie = await entrar();
    const bajo = await (await pedir('/api/dias/4/puntaje', cookie, { puntaje: 15 })).json<any>();
    expect(bajo.correcto).toBe(false);
    const alto = await (await pedir('/api/dias/4/puntaje', cookie, { puntaje: 16 })).json<any>();
    expect(alto.correcto).toBe(true);
    expect(alto.vale.dia).toBe(4);
    expect(alto.vale.premio).toBe('Vale por un abrazo de 1 minuto');
  });

  it('limita a 20 intentos por minuto por día', async () => {
    const cookie = await entrar();
    for (let i = 0; i < 20; i++) await pedir('/api/dias/1/responder', cookie, { respuesta: `no ${i}` });
    expect((await pedir('/api/dias/1/responder', cookie, { respuesta: 'rara' })).status).toBe(429);
  });

  it('el crucigrama dice qué palabras están bien, sin decir cuáles son', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-15' });
    const cookie = await entrar();
    const buenas = 'RIVERA|BONOBON|BRASA|POLLUELO|GIRASOL|PIZZA|GOMITAS|PRINCESA|PELUCHE|HELADO'.split('|');
    const casi = [...buenas];
    casi[1] = 'BONOBIN';
    casi[7] = 'PRINCIPE';
    const r = await (await pedir('/api/dias/15/responder', cookie, { respuesta: casi.join('|') })).json<any>();
    expect(r.correcto).toBe(false);
    expect(r.partes).toEqual(buenas.map((_, i) => i !== 1 && i !== 7));
    expect(JSON.stringify(r)).not.toMatch(/bonobon|princesa/i);
    // con menos palabras no hay ninguna buena (no se puede ir probando de a una)
    const corta = await (await pedir('/api/dias/15/responder', cookie, { respuesta: buenas.slice(0, 3).join('|') })).json<any>();
    expect(corta.partes.every((p: boolean) => !p)).toBe(true);
    const fin = await (await pedir('/api/dias/15/responder', cookie, { respuesta: buenas.join('|').toLowerCase() })).json<any>();
    expect(fin.correcto).toBe(true);
    expect(fin.partes).toBeUndefined();
  });

  it('la caja fuerte y la escapada son de habilidad', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-18' });
    const cookie = await entrar();
    expect((await (await pedir('/api/dias/17', cookie)).json<any>()).tipo).toBe('cajafuerte');
    expect((await (await pedir('/api/dias/17/puntaje', cookie, { puntaje: 1 })).json<any>()).correcto).toBe(true);
    expect((await (await pedir('/api/dias/18', cookie)).json<any>()).tipo).toBe('escapada');
    expect((await (await pedir('/api/dias/18/puntaje', cookie, { puntaje: 2 })).json<any>()).correcto).toBe(false);
    expect((await (await pedir('/api/dias/18/puntaje', cookie, { puntaje: 3 })).json<any>()).correcto).toBe(true);
  });

  it('el combo de cine es de habilidad: pide el puntaje mínimo y no manda el tablero', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-16' });
    const cookie = await entrar();
    const dia = await (await pedir('/api/dias/16', cookie)).json<any>();
    expect(dia.tipo).toBe('combo');
    expect(dia.config.pedidos).toBeUndefined();
    const bajo = await (await pedir('/api/dias/16/puntaje', cookie, { puntaje: 0 })).json<any>();
    expect(bajo.correcto).toBe(false);
    const bien = await (await pedir('/api/dias/16/puntaje', cookie, { puntaje: 1 })).json<any>();
    expect(bien.correcto).toBe(true);
    expect(bien.vale.premio).toBe('Vale por una salida al cine');
  });

  it('la cena de cinco tiempos pide los cinco tiempos', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-24' });
    const cookie = await entrar();
    const dia = await (await pedir('/api/dias/24', cookie)).json<any>();
    expect(dia.tipo).toBe('cena');
    const pocas = await (await pedir('/api/dias/24/puntaje', cookie, { puntaje: 4 })).json<any>();
    expect(pocas.correcto).toBe(false);
    const bien = await (await pedir('/api/dias/24/puntaje', cookie, { puntaje: 5 })).json<any>();
    expect(bien.correcto).toBe(true);
    expect(bien.vale.premio).toBe('Vale por una cena especial');
  });

  it('la ruleta sortea en el servidor, guarda el premio y no vuelve a sortear', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-21' });
    const cookie = await entrar();
    const dia = await (await pedir('/api/dias/21', cookie)).json<any>();
    const r = await (await pedir('/api/dias/21/puntaje', cookie, { puntaje: 1 })).json<any>();
    expect(r.correcto).toBe(true);
    expect(r.indice).toBeGreaterThanOrEqual(0);
    expect(r.vale.premio).toBe(dia.config.segmentos[r.indice]);
    const otra = await (await pedir('/api/dias/21/puntaje', cookie, { puntaje: 1 })).json<any>();
    expect(otra.yaCompletado).toBe(true);
    expect(otra.indice).toBe(r.indice);
    const { vales } = await (await pedir('/api/vales', cookie)).json<any>();
    expect(vales.find((v: any) => v.dia === 21).premio).toBe(r.vale.premio);
    const recarga = await (await pedir('/api/dias/21', cookie)).json<any>();
    expect(recarga.vale.premio).toBe(r.vale.premio);
  });

  it('el premio con video llega solo al ganar', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-22' });
    const cookie = await entrar();
    // El contenido ya no trae video: se pone uno de prueba en la base.
    await env.DB.prepare(`UPDATE dias SET media_premio = 'media/prueba.mp4' WHERE dia = 22`).run();
    expect(await (await pedir('/api/dias/22', cookie)).text()).not.toMatch(/mp4|media_premio/);
    const r = await (await pedir('/api/dias/22/puntaje', cookie, { puntaje: 1 })).json<any>();
    expect(r.vale.media_premio).toMatch(/\.mp4$/);
    expect((await (await pedir('/api/dias/22', cookie)).json<any>()).vale.media_premio).toBe(r.vale.media_premio);
  });

  it('las tuberías mandan solo el tablero revuelto y revisan cada horno por separado', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-19' });
    const cookie = await entrar();
    const dia = await (await pedir('/api/dias/19', cookie)).json<any>();
    expect(dia.tipo).toBe('tuberias');
    expect(dia.config.dificultad).toBe('dificil');
    expect(dia.config.partes).toHaveLength(2);
    expect(dia.config.partes[1].giros).toBe(32);

    const fila = (await env.DB.prepare('SELECT respuestas FROM dias WHERE dia = 19').first<{ respuestas: string }>())!;
    const [uno, dos] = JSON.parse(fila.respuestas)[0].split('|') as string[];
    // los tableros resueltos nunca llegan al navegador
    expect(JSON.stringify(dia)).not.toContain(uno);
    expect(JSON.stringify(dia)).not.toContain(dos);
    // primero solo el horno 1: está bien, pero todavía no gana
    const parte = await (await pedir('/api/dias/19/responder', cookie, { respuesta: `${uno}|${dia.config.partes[1].tablero}` })).json<any>();
    expect(parte).toMatchObject({ correcto: false, partes: [true, false], vale: null });
    // una pieza cambiada por otra (no girada) no vale aunque el resto esté bien
    const trampa = dos.replace(/^./, (c) => (c === 'f' ? 'e' : 'f'));
    const mal = await (await pedir('/api/dias/19/responder', cookie, { respuesta: `${uno}|${trampa}` })).json<any>();
    expect(mal.partes).toEqual([true, false]);
    expect(JSON.stringify(mal)).not.toContain(dos);
    const fin = await (await pedir('/api/dias/19/responder', cookie, { respuesta: `${uno}|${dos}` })).json<any>();
    expect(fin.correcto).toBe(true);
    expect(fin.vale.premio).toBe('Vale por ir a comer pollo a la brasa');
  });

  it('la foto manda la escena y las preguntas, nunca las respuestas, y revisa cada escena entera', async () => {
    env = nuevoEnv({ FECHA_SIMULADA: '2026-12-23' });
    const cookie = await entrar();
    const dia = await (await pedir('/api/dias/23', cookie)).json<any>();
    expect(dia.tipo).toBe('foto');
    expect(dia.config.dificultad).toBe('dificil');
    expect(dia.config.escenas).toHaveLength(2);
    expect(dia.config.escenas[0].preguntas[0].opciones.length).toBeGreaterThan(1);

    const fila = (await env.DB.prepare('SELECT respuestas FROM dias WHERE dia = 23').first<{ respuestas: string }>())!;
    const [uno, dos] = JSON.parse(fila.respuestas)[0].split('|') as string[];
    expect(JSON.stringify(dia)).not.toContain(uno);
    expect(JSON.stringify(dia)).not.toContain(dos);
    // solo la primera escena: está bien, pero todavía no gana
    const parte = await (await pedir('/api/dias/23/responder', cookie, { respuesta: `${uno}|` })).json<any>();
    expect(parte).toMatchObject({ correcto: false, partes: [true, false], vale: null });
    // una sola respuesta cambiada tumba la escena entera, sin decir cuál
    const otra = dos.split(' / ');
    otra[1] = otra[1] === '1' ? '3' : '1';
    const mal = await (await pedir('/api/dias/23/responder', cookie, { respuesta: `${uno}|${otra.join(' / ')}` })).json<any>();
    expect(mal.partes).toEqual([true, false]);
    expect(JSON.stringify(mal)).not.toContain(dos);
    const fin = await (await pedir('/api/dias/23/responder', cookie, { respuesta: `${uno}|${dos}` })).json<any>();
    expect(fin.correcto).toBe(true);
    expect(fin.vale.premio).toBe('Vale por un día de consentirte');
  });
});

describe('vales', () => {
  it('pedir pasa a pedido y devuelve el enlace de WhatsApp', async () => {
    const cookie = await entrar();
    await pedir('/api/dias/1/responder', cookie, { respuesta: 'rara' });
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
    const dia = await (await pedir('/api/admin/dias/14', cookie)).json<any>();
    expect(dia.tipo).toBe('peluchera');
    const r = await (await pedir('/api/admin/dias/14/puntaje', cookie, { puntaje: 8 })).json<any>();
    expect(r.correcto).toBe(true);
    const ruleta = await (await pedir('/api/admin/dias/21/puntaje', cookie, { puntaje: 1 })).json<any>();
    expect(typeof ruleta.indice).toBe('number');
    const resumen = await (await pedir('/api/admin/resumen', cookie)).json<any>();
    expect(resumen.dias[13].completado_en).toBeNull();
    expect(resumen.dias[20].completado_en).toBeNull();

    await pedir('/api/dias/1/responder', cookie, { respuesta: 'rara' });
    expect((await pedir('/api/admin/vales/1/entregar', cookie, {})).status).toBe(200);
    const { vales } = await (await pedir('/api/vales', cookie)).json<any>();
    expect(vales[0].estado).toBe('canjeado');
  });

  it('cambia el mensaje de un vale y ella lo ve en su vale', async () => {
    const ella = await entrar();
    expect((await pedir('/api/admin/dias/1/mensaje', ella, { mensaje: 'hola' })).status).toBe(403);

    const cookie = await entrarAdmin();
    const r = await pedir('/api/admin/dias/1/mensaje', cookie, { mensaje: '  Mensaje nuevo  ' });
    expect(r.status).toBe(200);
    const resumen = await (await pedir('/api/admin/resumen', cookie)).json<any>();
    expect(resumen.dias[0].mensaje).toBe('Mensaje nuevo');

    const res = await (await pedir('/api/dias/1/responder', cookie, { respuesta: 'rara' })).json<any>();
    expect(res.vale.mensaje).toBe('Mensaje nuevo');

    expect((await pedir('/api/admin/dias/1/mensaje', cookie, { mensaje: '   ' })).status).toBe(200);
    const { vales } = await (await pedir('/api/vales', cookie)).json<any>();
    expect(vales[0].mensaje).toBeNull();

    expect((await pedir('/api/admin/dias/1/mensaje', cookie, { mensaje: 'x'.repeat(601) })).status).toBe(400);
    expect((await pedir('/api/admin/dias/1/mensaje', cookie, { mensaje: 5 })).status).toBe(400);
    expect((await pedir('/api/admin/dias/26/mensaje', cookie, { mensaje: 'hola' })).status).toBe(404);
  });
});
