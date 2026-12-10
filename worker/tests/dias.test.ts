import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import app from '../index';
import type { Env } from '../entorno';
import { leerContenido } from '../../scripts/contenido';
import { crearD1 } from './d1falsa';

const dias = leerContenido(readFileSync(join(import.meta.dirname, '..', '..', 'docs/CONTENIDO.md'), 'utf8'));

/** Juega los 25 días desde la vista previa del admin, como haría él antes de mandárselo. */
describe('los 25 días se pueden ganar desde /api/admin/dias/:n', async () => {
  const env: Env = {
    DB: crearD1(),
    FRASE_ENTRADA: 'frase',
    CLAVE_ADMIN: 'clave',
    FIRMA_COOKIE: 'firma-de-prueba-con-mas-de-32-caracteres',
    FECHA_INICIO: '2026-12-01',
    WHATSAPP: '51999999999',
    FECHA_SIMULADA: '2026-11-01',
  };
  const login = await app.request('/api/admin/entrar', { method: 'POST', body: JSON.stringify({ frase: 'frase', clave: 'clave' }) }, env);
  const cookie = login.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const post = async (ruta: string, cuerpo: unknown) =>
    (await app.request(ruta, { method: 'POST', body: JSON.stringify(cuerpo), headers: { Cookie: cookie, 'Content-Type': 'application/json' } }, env)).json<any>();

  for (const d of dias) {
    it(`día ${d.dia} · ${d.tipo}`, async () => {
      const res = await app.request(`/api/admin/dias/${d.dia}`, { headers: { Cookie: cookie } }, env);
      expect(res.status).toBe(200);
      const publico = await res.json<any>();
      expect(publico.tipo).toBe(d.tipo);

      if (d.respuestas) {
        if (d.tipo === 'ahorcado') {
          // pide cada letra de cada palabra y las arma con las posiciones, como el teclado del juego
          const palabras = d.respuestas[0].split('|');
          const mascaras: string[] = publico.config.mascaras ?? [publico.config.mascara];
          expect(mascaras).toHaveLength(palabras.length);
          expect(JSON.stringify(publico.config)).not.toMatch(new RegExp(palabras[0], 'i'));
          const armadas: string[] = [];
          for (const [i, palabra] of palabras.entries()) {
            const letras = [...mascaras[i]];
            for (const l of new Set(palabra.toLowerCase().replace(/\s/g, ''))) {
              const { posiciones } = await post(`/api/admin/dias/${d.dia}/letra`, { letra: l, palabra: i });
              for (const p of posiciones) letras[p] = l;
            }
            expect(letras.join('')).not.toMatch(/_/);
            armadas.push(letras.join(''));
          }
          expect((await post(`/api/admin/dias/${d.dia}/responder`, { respuesta: armadas.slice(0, -1).join('|') })).correcto).toBe(false);
          expect((await post(`/api/admin/dias/${d.dia}/responder`, { respuesta: armadas.join('|') })).correcto).toBe(true);
        } else {
          expect((await post(`/api/admin/dias/${d.dia}/responder`, { respuesta: 'respuesta equivocada' })).correcto).toBe(false);
          expect((await post(`/api/admin/dias/${d.dia}/responder`, { respuesta: d.respuestas[0] })).correcto).toBe(true);
        }
      } else {
        const min = d.puntaje_min ?? 1;
        if (min > 1) expect((await post(`/api/admin/dias/${d.dia}/puntaje`, { puntaje: min - 1 })).correcto).toBe(false);
        const r = await post(`/api/admin/dias/${d.dia}/puntaje`, { puntaje: min });
        expect(r.correcto).toBe(true);
        expect(r.vale.premio).toBeTruthy();
        if (d.tipo === 'ruleta') expect(publico.config.segmentos[r.indice]).toBe(r.vale.premio);
      }
    });
  }
});
