/**
 * Juega los 25 días en un navegador de verdad (Edge o Chrome sin ventana), en la vista previa del admin:
 * clics, teclas y arrastres reales. Por cada día: un intento malo (si el juego lo permite), el bueno,
 * la celebración con su vale y "Jugar otra vez". Falla si la página tira errores.
 *
 * Necesita `npm run dev` corriendo. Uso: npm run e2e   (E2E_URL=http://localhost:5174 si Vite usó otro puerto)
 * Capturas: carpeta temporal (o E2E_CAPTURAS). E2E_PANTALLAS=celular|compu para correr solo una.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { leerContenido, type DiaContenido } from '../scripts/contenido';
import { armarMapa, avanzar, recorrido } from '../src/juegos/Laberinto/mapa';
import { armarGrilla, type Palabra } from '../src/juegos/Crucigrama/grilla';
import { comparar, proximoIntento, reglas as reglasCaja, todas, type Pista } from '../src/juegos/CajaFuerte/clave';
import { mejorJugada } from '../src/juegos/Combo/bot';
import { esJugada, LADO, PIEZAS, type Celda } from '../src/juegos/Combo/tablero';
import { decidir } from '../src/juegos/Polluelo/bot';
import { construirNivel, parametrosDe, type Pollo } from '../src/juegos/Polluelo/nivel';
import { centroRebanada, PEDIDO_BASE } from '../src/juegos/Pizzeria/pizza';
import { PALETA } from '../src/sprites/paleta';
import { spritePorNombre } from '../src/sprites/dibujos';
import { botonCon, Navegador, type Pagina } from './navegador';

const URL = (process.env.E2E_URL ?? 'http://localhost:5173').replace(/\/$/, '');
const raiz = join(import.meta.dirname, '..');
const CAPTURAS = process.env.E2E_CAPTURAS ?? join(tmpdir(), 'calendario-e2e-capturas');
const dias = leerContenido(readFileSync(join(raiz, 'docs/CONTENIDO.md'), 'utf8'));
const SOLO = process.env.E2E_DIAS?.split(',').map(Number);

function variables(): Record<string, string> {
  const archivo = join(raiz, '.dev.vars');
  if (!existsSync(archivo)) throw new Error('Falta .dev.vars (FRASE_ENTRADA y CLAVE_ADMIN)');
  return Object.fromEntries(
    readFileSync(archivo, 'utf8')
      .split(/\r?\n/)
      .filter((l) => /^\w+\s*=/.test(l))
      .map((l) => {
        const i = l.indexOf('=');
        return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"(.*)"$/, '$1')];
      }),
  );
}

const PANTALLAS = [
  { nombre: 'celular', ancho: 390, alto: 844, movil: true },
  { nombre: 'compu', ancho: 1280, alto: 900, movil: false },
].filter((p) => !process.env.E2E_PANTALLAS || process.env.E2E_PANTALLAS.split(',').includes(p.nombre));

/** Igual que el servidor: sin tildes, mayúsculas ni signos. */
const N = (t: string) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9|\s]/g, ' ').replace(/\s+/g, ' ').trim();
const N_JS = `(t) => (t || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase().replace(/[^a-z0-9|\\s]/g, ' ').replace(/\\s+/g, ' ').trim()`;

type Config = Record<string, any>;
/** 'ganado' o el motivo por el que aún no se puede ganar (contenido TODO). */
type Resultado = 'ganado' | { pendiente: string };

const INPUT = `[...document.querySelectorAll('input')].find((i) => i.getClientRects().length && !i.readOnly)`;
const AVISO = `[...document.querySelectorAll('[role=status]')].map((e) => e.innerText.trim()).join(' | ')`;

/** Hace algo y espera a que aparezca o cambie el aviso de fallo. */
async function conFallo(p: Pagina, accion: () => Promise<void>, que: string) {
  const antes = await p.js<string>(AVISO);
  await accion();
  await p.esperar(`(${AVISO}) !== ${JSON.stringify(antes)} && (${AVISO}).length > 0`, 8000, `aviso de fallo (${que})`);
}

async function escribirYProbar(p: Pagina, texto: string, boton = 'Probar') {
  await p.esperar(`!!${INPUT}`, 8000, 'campo de texto');
  await p.clic(INPUT);
  await p.js(`(${INPUT}).select()`);
  await p.escribir(texto);
  await p.clicTexto(boton);
}

/** Botón de opción cuyo texto (sin la letra A, B...) es `texto`. */
const opcion = (texto: string) =>
  `[...document.querySelectorAll('button')].find((b) => { const t = b.querySelector('[class*="textoOpcion"]') ?? b.querySelector('span:last-child'); return t && (${N_JS})(t.innerText) === ${JSON.stringify(N(texto))} && b.getClientRects().length; })`;

const tieneTodo = (v: unknown) => JSON.stringify(v ?? '').includes('TODO');

/* ---------------- Cada tipo de juego ---------------- */

async function pregunta(p: Pagina, d: DiaContenido, config: Config): Promise<Resultado> {
  const partes: { enunciado: string; opciones?: string[] }[] = config.preguntas?.length ? config.preguntas : [config];
  const buenas = d.respuestas!.map(N);
  if (partes.length === 1) {
    const ops = partes[0].opciones;
    if (ops?.length) {
      const buena = ops.find((o) => buenas.includes(N(o)));
      const mala = ops.find((o) => !buenas.includes(N(o)));
      if (mala) {
        await conFallo(p, () => p.clic(opcion(mala)), 'opción mala');
        expect(await p.js(`${opcion(mala)}.disabled`), 'la opción mala queda descartada').toBe(true);
      }
      if (!buena) return { pendiente: 'ninguna opción coincide con la respuesta (TODO)' };
      await p.clic(opcion(buena));
      return 'ganado';
    }
    await conFallo(p, () => escribirYProbar(p, 'zzz no es'), 'texto malo');
    await escribirYProbar(p, d.respuestas![0]);
    return 'ganado';
  }

  // Varias partes: una por una, resumen, intento malo, corregir la primera y probar otra vez.
  const valores = d.respuestas![0].split('|');
  const ganable = !tieneTodo(d.respuestas) || partes.every((q) => !q.opciones?.length);
  const responderParte = async (i: number, valor: string) => {
    const q = partes[i];
    await p.esperar(`(${N_JS})(document.body.innerText).includes(${JSON.stringify(`${i + 1} de ${partes.length}`)})`, 5000, `pregunta ${i + 1}`);
    if (q.opciones?.length) {
      const boton = `[...document.querySelectorAll('button')].find((b) => [...b.querySelectorAll('span')].some((s) => (${N_JS})(s.innerText) === ${JSON.stringify(N(valor))}) && b.getClientRects().length)`;
      await p.clic(boton);
    } else {
      await p.clic(INPUT);
      await p.escribir(valor);
      await p.clicTexto('Siguiente');
    }
  };
  const mala = (i: number) => partes[i].opciones?.find((o) => N(o) !== N(valores[i])) ?? partes[i].opciones?.[0] ?? 'zzz';
  for (let i = 0; i < partes.length; i++) await responderParte(i, i === 0 ? mala(0) : ganable ? valores[i] : mala(i));
  await conFallo(p, () => p.clicTexto('Probar respuestas'), 'cuestionario malo');
  if (!ganable) return { pendiente: 'las opciones y respuestas son TODO' };
  // Toca la fila 1 del resumen, la corrige y vuelve solo al resumen.
  await p.clic(`[...document.querySelectorAll('button')].find((b) => b.innerText.trim().startsWith('1') && b.innerText.includes(${JSON.stringify(partes[0].enunciado.slice(0, 12))}))`);
  await responderParte(0, valores[0]);
  await p.clicTexto('Probar respuestas');
  return 'ganado';
}

async function acertijo(p: Pagina, d: DiaContenido, config: Config): Promise<Resultado> {
  // Tocar el diálogo lo completa de una vez.
  await p.clic(`document.querySelector('[role=group]')`);
  await p.esperar(`!document.body.innerText.includes('Toca el texto para leerlo')`, 5000, 'que termine el diálogo');
  const visibles = (config.pistas_visibles ?? []).length;
  const tapadas = () => p.js<number>(`[...document.querySelectorAll('li')].filter((l) => l.innerText.includes('???')).length`);
  const antes = visibles ? await tapadas() : 0;
  if (config.dificultad === 'dificil' && visibles > 1) expect(antes, 'en difícil empiezan tapadas').toBe(visibles - 1);
  await conFallo(p, () => escribirYProbar(p, 'zzz no es'), 'respuesta mala');
  if (config.dificultad === 'dificil' && visibles > 1) expect(await tapadas(), 'cada fallo destapa una').toBe(antes - 1);
  await escribirYProbar(p, d.respuestas![0]);
  return 'ganado';
}

async function ordenar(p: Pagina, d: DiaContenido): Promise<Resultado> {
  const orden = () => p.js<string[]>(`[...document.querySelectorAll('button[aria-label^="Subir "]')].map((b) => b.getAttribute('aria-label').slice(6))`);
  await p.esperar(`document.querySelectorAll('button[aria-label^="Subir "]').length > 1`, 5000, 'tarjetas');
  // Arrastre real: la segunda tarjeta al primer lugar (las dos a la vista).
  const inicial = await orden();
  const tarjeta = (i: number) => `document.querySelectorAll('ol > li')[${i}].querySelector('[class*="tarjeta"]')`;
  const [desde, primera] = await p.centros([tarjeta(1), tarjeta(0)], `document.querySelectorAll('ol > li')[0]`);
  const alto = await p.js<number>(`${tarjeta(0)}.getBoundingClientRect().height`);
  await p.arrastrar([desde, { x: primera.x, y: primera.y - alto * 0.6 }], 12, 16);
  await p.esperar(`[...document.querySelectorAll('button[aria-label^="Subir "]')][0]?.getAttribute('aria-label') === ${JSON.stringify(`Subir ${inicial[1]}`)}`, 3000, 'que el arrastre la suba');
  await p.pausa(350);
  // Orden malo (el actual casi nunca es el bueno): a menos que justo lo sea.
  const objetivo = d.respuestas![0].split('|');
  if ((await orden()).join('|') !== objetivo.join('|')) await conFallo(p, () => p.clicTexto('Probar este orden'), 'orden malo');
  if (tieneTodo(d.respuestas)) return { pendiente: 'el orden correcto es TODO' };
  // Con las flechas, cada una a su lugar.
  for (let i = 0; i < objetivo.length; i++) {
    let j = (await orden()).indexOf(objetivo[i]);
    while (j > i) {
      await p.clic(`document.querySelector(${JSON.stringify(`button[aria-label="Subir ${objetivo[i]}"]`)})`);
      await p.esperar(`[...document.querySelectorAll('button[aria-label^="Subir "]')].map((b) => b.getAttribute('aria-label').slice(6)).indexOf(${JSON.stringify(objetivo[i])}) === ${j - 1}`, 2000, 'subir');
      j--;
      await p.pausa(350); // la tarjeta termina de deslizarse
    }
  }
  expect(await orden()).toEqual(objetivo);
  await p.clicTexto('Probar este orden');
  return 'ganado';
}

async function memoria(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  const CARTAS = `[...document.querySelectorAll('button[class*="carta"]')]`;
  const etiquetas = () => p.js<string[]>(`${CARTAS}.map((b) => b.getAttribute('aria-label'))`);
  let sprites: string[];
  if (config.dificultad !== 'dificil') {
    // Vistazo: se ven todas un momento.
    await p.esperar(`${CARTAS}.length > 0 && ${CARTAS}.every((b) => !/boca abajo/.test(b.getAttribute('aria-label')))`, 3000, 'el vistazo');
    sprites = await etiquetas();
    await p.esperar(`${CARTAS}.every((b) => /boca abajo/.test(b.getAttribute('aria-label')))`, 5000, 'que se tapen');
  } else {
    // Sin vistazo: las voltea de a dos para conocerlas.
    sprites = [];
    const n = (await etiquetas()).length;
    for (let i = 0; i < n; i += 2) {
      await p.clic(`${CARTAS}[${i}]`);
      await p.clic(`${CARTAS}[${i + 1}]`);
      sprites.push(...(await etiquetas()).slice(i, i + 2));
      await p.pausa(1200);
    }
  }
  const carta = (i: number) => `${CARTAS}[${i}]`;
  // Un par equivocado: se vuelven a tapar.
  const otra = sprites.findIndex((s) => s !== sprites[0]);
  await p.clic(carta(0));
  await p.clic(carta(otra));
  await p.esperar(`/boca abajo/.test(${carta(0)}.getAttribute('aria-label'))`, 3000, 'que el par malo se tape');
  await p.pausa(300);
  const vistos = new Set<string>();
  for (let i = 0; i < sprites.length; i++) {
    if (vistos.has(sprites[i])) continue;
    vistos.add(sprites[i]);
    const j = sprites.indexOf(sprites[i], i + 1);
    await p.clic(carta(i));
    await p.clic(carta(j));
    await p.pausa(450);
  }
  await p.esperar(`document.body.innerText.includes(${JSON.stringify(`${vistos.size}/${vistos.size}`)})`, 5000, 'todas las parejas');
  return 'ganado';
}

async function sopaletras(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  await p.esperar(`document.querySelectorAll('[data-i]').length > 0`, 5000, 'tablero');
  const letras = await p.js<string[]>(`[...document.querySelectorAll('[data-i]')].map((c) => c.textContent)`);
  const lado = Math.round(Math.sqrt(letras.length));
  const palabras: string[] = config.palabras.map((w: string) => w.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, ''));
  const buscar = (w: string): number[] => {
    for (let i = 0; i < letras.length; i++)
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]]) {
        const celdas = [...w].map((_, k) => [i % lado + dx * k, Math.floor(i / lado) + dy * k]);
        if (celdas.every(([x, y], k) => x >= 0 && y >= 0 && x < lado && y < lado && letras[y * lado + x] === w[k])) return celdas.map(([x, y]) => y * lado + x);
      }
    throw new Error(`No encontré ${w} en el tablero`);
  };
  const celda = (i: number) => `document.querySelector('[data-i="${i}"]')`;
  const contador = (k: number) => `document.body.innerText.includes(${JSON.stringify(`${k}/${palabras.length}`)})`;
  // Un trazo que no es palabra: no cuenta.
  const tablero = `document.querySelector('[role=grid]')`;
  await p.arrastrar(await p.centros([celda(0), celda(1)], tablero));
  await p.pausa(200);
  expect(await p.js(contador(0)), 'un trazo malo no suma').toBe(true);
  for (const [k, w] of palabras.entries()) {
    const celdas = buscar(w);
    if (k === 0) {
      // Modo toque-toque: primera y última letra.
      await p.clic(celda(celdas[0]));
      await p.clic(celda(celdas[celdas.length - 1]));
    } else {
      // Centros según la grilla del tablero (una letra que salta tiene su rectángulo corrido).
      const [esquina] = await p.centros([tablero]);
      const lado_px = await p.js<number>(`${tablero}.getBoundingClientRect().width`);
      const paso = lado_px / lado;
      const puntos = celdas.map((c) => ({ x: esquina.x - lado_px / 2 + ((c % lado) + 0.5) * paso, y: esquina.y - lado_px / 2 + (Math.floor(c / lado) + 0.5) * paso }));
      await p.arrastrar(k % 2 ? puntos : [...puntos].reverse(), 2, 8);
    }
    const ok = await p.esperar(contador(k + 1), 3000, `encontrar ${w}`).catch(() => false);
    if (!ok) throw new Error(`no encontró ${w}`);
  }
  return 'ganado';
}

async function rompecabezas(p: Pagina): Promise<Resultado> {
  const estado = () =>
    p.js<number[]>(`(() => { const r = []; document.querySelectorAll('button[aria-label^="Pieza "]').forEach((b) => { const [, id, pos] = b.getAttribute('aria-label').match(/Pieza (\\d+), en el lugar (\\d+)/); r[pos - 1] = id - 1; }); return r; })()`);
  await p.esperar(`document.querySelectorAll('button[aria-label^="Pieza "]').length > 0`, 5000, 'piezas');
  const pieza = (pos: number) => `document.querySelector('[data-pos="${pos}"]')`;
  // Un arrastre real: la pieza 0 sobre la 1.
  const antes = await estado();
  await p.arrastrar(await p.centros([pieza(0), pieza(1)]), 8, 12);
  await p.pausa(450);
  const despues = await estado();
  expect([despues[0], despues[1]], 'el arrastre cambia dos piezas').toEqual([antes[1], antes[0]]);
  // Toque-toque hasta armarlo.
  for (let pos = 0; pos < despues.length; pos++) {
    const e = await estado();
    if (e[pos] === pos) continue;
    const q = e.indexOf(pos);
    await p.clic(pieza(q));
    await p.pausa(60);
    await p.clic(pieza(pos));
    await p.pausa(450);
  }
  expect((await estado()).every((v, i) => v === i)).toBe(true);
  return 'ganado';
}

/** Bot de la lluvia de dulces: mira el lienzo y pone la canasta bajo el dulce más bajo. */
const BOT_DULCES = (dulces: number[][], gotas: number[][]) => `(() => {
  const c = document.querySelector('canvas[aria-label^="Juego"]');
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const bandas = [[0, [13, 11, 26]], [60, [25, 23, 58]], [120, [31, 42, 77]], [165, [46, 37, 88]]];
  const fondo = (y) => bandas.filter(([b]) => y >= b).pop()[1];
  const igual = (d, i, col) => Math.abs(d[i] - col[0]) < 3 && Math.abs(d[i + 1] - col[1]) < 3 && Math.abs(d[i + 2] - col[2]) < 3;
  const DULCES = ${JSON.stringify(dulces)};
  const GOTAS = ${JSON.stringify(gotas)};
  const Y0 = 20, Y1 = 186;
  const id = setInterval(() => {
    if (!document.body.contains(c)) return clearInterval(id);
    const d = ctx.getImageData(0, Y0, 160, Y1 - Y0).data;
    const cosas = [];
    for (let x = 0; x < 160; x += 2) {
      for (let y = Y1 - Y0 - 2; y > 0; y--) {
        const i = (y * 160 + x) * 4;
        const j = ((y - 1) * 160 + x) * 4;
        if (igual(d, i, fondo(y + Y0)) || igual(d, j, fondo(y - 1 + Y0))) continue;
        const dulce = DULCES.some((col) => igual(d, i, col)) || DULCES.some((col) => igual(d, j, col));
        const gota = GOTAS.some((col) => igual(d, i, col));
        if (dulce || gota) { cosas.push({ x, y: y + Y0, dulce }); break; }
      }
    }
    const meta = cosas.filter((o) => o.dulce && o.y < 200).sort((a, b) => b.y - a.y)[0];
    if (!meta) return;
    const r = c.getBoundingClientRect();
    const px = Math.max(12, Math.min(148, meta.x + 2));
    c.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: r.left + (px / 160) * r.width, clientY: r.top + r.height * 0.9, pointerType: 'mouse' }));
  }, 30);
  window.__botDulces = id;
})()`;

async function atrapadulces(p: Pagina, d: DiaContenido, config: Config): Promise<Resultado> {
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const dulces = ['R', 'M', 'K', 'Y', 'O', 'E', 'H'].map((k) => hex(PALETA[k]));
  const gotas = ['C', 'B'].map((k) => hex(PALETA[k]));
  for (let intento = 1; intento <= 4; intento++) {
    await p.esperar(`!!document.querySelector('canvas[aria-label^="Juego"]')`, 5000, 'el lienzo');
    await p.js(BOT_DULCES(dulces, gotas));
    await p.esperar(`/Canasta llena|Se acabó el tiempo/.test(document.body.innerText)`, ((config.duracion_seg ?? 30) + 8) * 1000, 'el final de la partida');
    await p.js(`clearInterval(window.__botDulces)`);
    if (await p.js(`document.body.innerText.includes('Canasta llena')`)) return 'ganado';
    const puntos = await p.js(`document.body.innerText.match(/(\\d+)\\s*de\\s*${d.puntaje_min}/)?.[1]`);
    console.log(`  lluvia de dulces: el bot hizo ${puntos}/${d.puntaje_min}, otra vez`);
    await p.clicTexto('Otra vez');
  }
  throw new Error('El bot no llegó a la meta en 4 partidas');
}

async function ahorcado(p: Pagina, d: DiaContenido, config: Config): Promise<Resultado> {
  const palabras = d.respuestas![0].split('|').map((w) => N(w).toUpperCase());
  const max = config.max_errores ?? 6;
  const mala = [...'ZXQWJKVY'].find((l) => !palabras[0].includes(l))!;
  await p.clicTexto(mala);
  await p.esperar(`document.body.innerText.includes(${JSON.stringify(`${max - 1}/${max}`)})`, 3000, 'perder un pétalo');
  expect(await p.js(`${botonCon('button', `/^${mala}$/`)}.disabled`)).toBe(true);
  for (const [i, palabra] of palabras.entries()) {
    if (palabras.length > 1) {
      await p.esperar(`document.body.innerText.includes(${JSON.stringify(`${i + 1}/${palabras.length}`)})`, 4000, `la palabra ${i + 1}`);
      // los pétalos perdidos no vuelven al cambiar de palabra
      expect(await p.js(`document.body.innerText.includes(${JSON.stringify(`${max - 1}/${max}`)})`), 'pétalos compartidos').toBe(true);
      if (config.pistas_palabras) expect(await p.texto()).toContain(config.pistas_palabras[i]);
    }
    const letras = [...new Set(palabra.replace(/[^A-Z]/g, ''))];
    for (const [k, l] of letras.entries()) {
      // el teclado se limpia con cada palabra
      await p.esperar(`!${botonCon('button', `/^${l}$/`)}?.disabled`, 4000, `la tecla ${l} libre`);
      if (k % 2) await p.tecla(l.toLowerCase());
      else await p.clicTexto(l);
      await p.esperar(`${botonCon('button', `/^${l}$/`)}?.disabled || ${k === letras.length - 1}`, 3000, `la letra ${l}`);
    }
  }
  return 'ganado';
}

async function emojis(p: Pagina, d: DiaContenido, config: Config): Promise<Resultado> {
  const pelis: unknown[] | undefined = config.peliculas;
  if (!pelis || pelis.length < 2) return textoLibre(p, d);
  const buenas = d.respuestas![0].split('|');
  // Primera vuelta con la segunda mal: el servidor dice cuáles están bien.
  for (let i = 0; i < pelis.length; i++) await escribirYProbar(p, i === 1 ? 'zzz no es' : buenas[i], i === pelis.length - 1 ? 'Probar' : 'Siguiente');
  await p.esperar(`document.body.innerText.includes(${JSON.stringify(`Acertaste ${pelis.length - 1} de ${pelis.length}`)})`, 8000, 'qué funciones están bien');
  await escribirYProbar(p, buenas[1], 'Probar');
  return 'ganado';
}

async function colorear(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  const filas = spritePorNombre(config.dibujo);
  const lienzo = `document.querySelector('[role=img][aria-label^="Dibujo para pintar"]')`;
  await p.esperar(`!!${lienzo}`, 5000, 'el lienzo');
  const nombres: Record<string, string> = config.nombres ?? {};
  const punto = (x: number, y: number) => p.puntoEn(lienzo, (x + 0.5) / filas[0].length, (y + 0.5) / filas.length);
  const elegir = (c: string) =>
    p.clic(`[...document.querySelectorAll('[role=radio]')].find((b) => b.querySelector('[class*="nombreColor"]')?.innerText.trim() === ${JSON.stringify(nombres[c])})`);
  const celdas = filas.flatMap((f, y) => [...f].map((c, x) => ({ x, y, c }))).filter((k) => k.c !== '.');
  const colores = Object.keys(nombres);
  // Un cuadrito con el color equivocado: en media se pinta y no cuenta.
  const primera = celdas[0];
  const otro = colores.find((c) => c !== primera.c)!;
  await elegir(otro);
  await p.clicEn(await punto(primera.x, primera.y));
  if (config.dificultad !== 'facil') expect(await p.js(`document.body.innerText.includes('0/${celdas.length}')`), 'mal pintado no cuenta').toBe(true);
  for (const c of colores) {
    await elegir(c);
    for (const k of celdas.filter((k) => k.c === c)) await p.clicEn(await punto(k.x, k.y));
  }
  await p.esperar(`document.body.innerText.includes('${celdas.length}/${celdas.length}')`, 5000, 'todo pintado');
  return 'ganado';
}

async function pizzeria(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  const TABLA = `document.querySelector('[data-pizza]')`;
  const fase = (f: string) => p.esperar(`${TABLA}.dataset.pizza === '${f}'`, 8000, `la fase ${f}`);
  // 1) Amasar
  const golpes = { facil: 10, medio: 12, dificil: 14 }[config.dificultad as string] ?? 12;
  for (let i = 0; i < golpes; i++) await p.clic(`document.querySelector('[data-amasar]')`);
  await fase('salsa');
  // 2) Salsa: se pinta arrastrando en filas, de lado a lado
  const filas = [];
  for (let k = 0, y = 0.12; y <= 0.9; y += 0.07, k++) {
    const xs = [0.1, 0.9];
    filas.push(await p.puntoEn(TABLA, k % 2 ? xs[1] : xs[0], y), await p.puntoEn(TABLA, k % 2 ? xs[0] : xs[1], y));
  }
  await p.arrastrar(filas, 8, 0);
  await fase('ingredientes');
  // 3) Ingredientes: primero uno equivocado (cuesta una vida), luego el pedido completo
  const pedido: string[] = config.pedido ?? PEDIDO_BASE;
  const rebanada = async (i: number) => {
    const c = centroRebanada(i);
    return p.puntoEn(TABLA, (c.x + 0.5) / 32, (c.y + 0.5) / 32);
  };
  const equivocado = ['pepperoni', 'hongo', 'albahaca'].find((x) => x !== pedido[0])!;
  await p.clic(`document.querySelector('[data-ing=${equivocado}]')`);
  await conFallo(p, async () => p.clicEn(await rebanada(0)), 'ingrediente mal puesto');
  for (let i = 0; i < pedido.length; i++) {
    await p.clic(`document.querySelector('[data-ing=${pedido[i]}]')`);
    await p.clicEn(await rebanada(i));
  }
  await fase('horno');
  // 4) Horno: sacarla muy pronto la deja cruda; la segunda vez, en la franja dorada
  await p.clic(`document.querySelector('[data-encender]')`);
  await p.pausa(400);
  await conFallo(p, () => p.clic(`document.querySelector('[data-sacar]')`), 'pizza cruda');
  await p.clic(`document.querySelector('[data-encender]')`);
  await p.js(`new Promise((ok) => {
    const reloj = document.querySelector('[data-pos]');
    const medio = (Number(reloj.dataset.ini) + Number(reloj.dataset.fin)) / 2;
    const t = setInterval(() => {
      if (Number(reloj.dataset.pos) >= medio) { clearInterval(t); document.querySelector('[data-sacar]').click(); ok(true); }
    }, 8);
  })`);
  return 'ganado';
}

async function heladero(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  const MOSTRADOR = `document.querySelector('[data-fase]')`;
  const fase = () => p.js<string>(`${MOSTRADOR}.dataset.fase`);
  const turno = (que: string) => p.esperar(`${MOSTRADOR}.dataset.fase === 'turno'`, 15000, que);
  const sabor = (i: number) => p.clic(`document.querySelectorAll('[role=group] button')[${i}]`);
  const secuencia = () => p.js<number[]>(`${MOSTRADOR}.dataset.secuencia.split(',').map(Number)`);
  const rondas = config.rondas ?? 8;
  // Primero un error a propósito: pierde una vida y el pedido se repite igual.
  await turno('el primer turno');
  const primera = await secuencia();
  await sabor((primera[0] + 1) % 4);
  await p.esperar(`document.body.innerText.includes('Ese no era')`, 3000, 'el aviso del error');
  await turno('que se repita el pedido');
  expect(await secuencia(), 'el pedido se repite igual').toEqual(primera);
  for (let ronda = 1; ronda <= rondas; ronda++) {
    await turno(`el turno de la ronda ${ronda}`);
    const seq = await secuencia();
    expect(seq).toHaveLength(ronda + 1);
    for (const s of seq) await sabor(s);
    if (ronda < rondas) await p.esperar(`${MOSTRADOR}.dataset.fase === 'mostrando'`, 5000, 'el siguiente pedido');
  }
  await p.esperar(`${MOSTRADOR}.dataset.fase === 'fin'`, 3000, 'el final');
  expect(await fase()).toBe('fin');
  return 'ganado';
}

async function panqueques(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  const meta = config.meta ?? 8;
  const COCINA = `document.querySelector('[data-partida]')`;
  // Primero un error a propósito: tocar un panqueque crudo cuesta una vida.
  await p.esperar(`document.querySelector('[data-pan][data-fase=lado1][data-lista=no]')`, 8000, 'un panqueque cocinándose');
  await p.clic(`document.querySelector('[data-pan][data-fase=lado1][data-lista=no]')`);
  await p.esperar(`document.body.innerText.includes('Aún está cruda')`, 3000, 'el aviso de panqueque crudo');
  // Luego sirve todos en su punto: voltea cuando está listo y sirve cuando la otra cara también lo está.
  const limite = Date.now() + 120000;
  while (Date.now() < limite) {
    if ((await p.js<string>(`${COCINA}.dataset.partida`)) === 'fin') break;
    const lista = await p.js<number>(`(() => { const e = document.querySelector('[data-pan][data-lista=si]'); return e ? Number(e.dataset.pan) : -1; })()`);
    if (lista >= 0) await p.clic(`document.querySelector('[data-pan="${lista}"]')`);
    await p.pausa(80);
  }
  await p.esperar(`${COCINA}.dataset.partida === 'fin'`, 3000, `servir los ${meta} panqueques`);
  return 'ganado';
}

async function hamburguesa(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  const pisos = config.pisos ?? 8;
  const ESCENA = `document.querySelector('[data-partida]')`;
  const limite = Date.now() + 150000;
  while (Date.now() < limite) {
    const estado = await p.js<{ partida: string; fase: string; dx: number }>(
      `({ partida: ${ESCENA}.dataset.partida, fase: ${ESCENA}.dataset.fase, dx: Number(${ESCENA}.dataset.dx) })`,
    );
    if (estado.partida === 'fin') break;
    if (estado.partida === 'perdido') await p.clic(`[...document.querySelectorAll('button')].find((b) => b.textContent === 'Otra vez')`);
    else if (estado.fase === 'mueve' && Math.abs(estado.dx) < 12) await p.clic(`[...document.querySelectorAll('button')].find((b) => b.textContent === 'Soltar')`);
    await p.pausa(8);
  }
  await p.esperar(`${ESCENA}.dataset.partida === 'fin'`, 3000, `apilar las ${pisos} capas`);
  return 'ganado';
}

async function ramo(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  const ESCENA = `document.querySelector('[data-partida]')`;
  const UTIL = `document.querySelector('[data-maceta][data-util=si]')`;
  // Primero un error a propósito: una flor que no es del pedido cuesta una vida.
  await p.esperar(`document.querySelector('[data-maceta][data-util=no]')`, 12000, 'una flor que no es del pedido');
  await p.clic(`document.querySelector('[data-maceta][data-util=no]')`);
  await p.esperar(`/no lleva|abeja/.test(document.body.innerText)`, 3000, 'el aviso de flor equivocada');
  const limite = Date.now() + 150000;
  while (Date.now() < limite) {
    if ((await p.js<string>(`${ESCENA}.dataset.partida`)) === 'fin') break;
    if (await p.js(`!!${UTIL}`)) await p.clic(UTIL);
    await p.pausa(60);
  }
  await p.esperar(`${ESCENA}.dataset.partida === 'fin'`, 3000, `entregar los ${config.ramos ?? 4} ramos`);
  return 'ganado';
}

async function polluelo(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  const ESCENA = `document.querySelector('[data-partida]')`;
  const par = parametrosDe(config.dificultad);
  const nivel = construirNivel(par.ritmo);
  const tecla = (tipo: 'keydown' | 'keyup', code: string) => `window.dispatchEvent(new KeyboardEvent('${tipo}', { code: '${code}' }));`;
  const estado = () => p.js<(Pollo & { t: number }) | null>(`(() => { const e = ${ESCENA}.dataset.estado; return e ? JSON.parse(e) : null; })()`);
  await p.esperar(`!!${ESCENA}.dataset.estado`, 5000, 'que arranque el juego');
  // Primero se tira a la primera zanja a propósito: pierde una vida y vuelve a la salida.
  await p.js(tecla('keydown', 'ArrowRight'));
  await p.esperar(`document.body.innerText.includes('la zanja')`, 20000, 'caer en la primera zanja');
  await p.js(tecla('keyup', 'ArrowRight'));
  await p.pausa(300);
  const salida = await estado();
  expect(salida!.x, 'vuelve a la salida').toBeLessThan(60);
  // Ahora lo juega el bot: mira el estado del juego, decide con la misma física y aprieta teclas de verdad.
  const memoria = { saltando: false };
  let der = false;
  let salto = false;
  const limite = Date.now() + 150000;
  while (Date.now() < limite) {
    const fase = await p.js<string>(`${ESCENA}.dataset.partida`);
    if (fase === 'fin') break;
    if (fase === 'perdido') await p.clic(`[...document.querySelectorAll('button')].find((b) => b.textContent === 'Otra vez')`);
    const s = await estado();
    if (!s) continue;
    const e = decidir(s, nivel, s.t, par, memoria);
    let js = '';
    if (e.der !== der) js += tecla(e.der ? 'keydown' : 'keyup', 'ArrowRight');
    if (e.salto !== salto) js += tecla(e.salto ? 'keydown' : 'keyup', 'Space');
    if (js) await p.js(js);
    der = e.der;
    salto = e.salto;
    await p.pausa(8);
  }
  await p.js(tecla('keyup', 'ArrowRight') + tecla('keyup', 'Space'));
  await p.esperar(`${ESCENA}.dataset.partida === 'fin'`, 3000, 'llegar con mamá');
  return 'ganado';
}

async function combo(p: Pagina, _d: DiaContenido, _config: Config): Promise<Resultado> {
  const TABLERO = `document.querySelector('[data-tablero]')`;
  const estado = () =>
    p.js<{ partida: string; celdas: Celda[]; faltan: number[]; movs: number }>(
      `(() => { const t = ${TABLERO}; return { partida: t.dataset.partida, faltan: t.dataset.faltan.split(',').map(Number), movs: Number(t.dataset.movs), celdas: t.dataset.tablero.split(',').map(Number).map((v, i) => ({ id: i, t: v % 10, s: v >= 10, caida: 0 })) }; })()`,
    );
  const pieza = (i: number) => `document.querySelector('[data-i="${i}"]')`;
  const quieto = (que: string) => p.esperar(`['jugando', 'fin', 'perdido'].includes(${TABLERO}.dataset.partida)`, 20000, que);
  await quieto('que aparezca el tablero');
  // Primero un cambio que no arma nada: las piezas vuelven y no cuesta movimiento.
  const inicio = await estado();
  let mala = -1;
  for (let i = 0; i < LADO * LADO - 1 && mala < 0; i++) if (i % LADO < LADO - 1 && !esJugada(inicio.celdas, i, i + 1)) mala = i;
  expect(mala, 'hay un cambio que no sirve').toBeGreaterThanOrEqual(0);
  await p.clic(pieza(mala));
  await p.clic(pieza(mala + 1));
  await p.esperar(`document.body.innerText.includes('no arma nada')`, 3000, 'el aviso de cambio inútil');
  await quieto('que vuelvan las piezas');
  expect((await estado()).movs, 'un cambio inútil no cuesta movimiento').toBe(inicio.movs);
  // Ahora juega la jugadora automática: la primera con un deslizamiento del dedo, las demás tocando.
  const limite = Date.now() + 150000;
  let jugada = 0;
  while (Date.now() < limite) {
    await quieto('el siguiente turno');
    const e = await estado();
    if (e.partida === 'fin') break;
    if (e.partida === 'perdido') {
      await p.clic(`[...document.querySelectorAll('button')].find((b) => b.textContent === 'Otra vez')`);
      continue;
    }
    const j = mejorJugada(e.celdas, e.faltan, PIEZAS.length);
    expect(j, 'siempre queda una jugada').not.toBeNull();
    const [a, b] = j!;
    if (jugada++ === 0) {
      const desde = await p.centro(pieza(a));
      const hasta = await p.centro(pieza(b));
      await p.arrastrar([desde, { x: (desde.x + hasta.x) / 2, y: (desde.y + hasta.y) / 2 }, hasta], 4, 10);
    } else {
      await p.clic(pieza(a));
      await p.clic(pieza(b));
    }
    await p.esperar(`${TABLERO}.dataset.partida !== 'jugando'`, 3000, 'que arranque la jugada');
  }
  await p.esperar(`${TABLERO}.dataset.partida === 'fin'`, 3000, 'cumplir el pedido');
  return 'ganado';
}

async function peluchera(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  const E = `document.querySelector('[data-peluchera]')`;
  const pedido = config.pedido ?? 8;
  /** Todo el tramo de un intento corre dentro de la página, cuadro a cuadro: apunta, baja y espera a que termine. */
  const intento = (compensar: number, apretar: boolean) =>
    p.js<string>(`new Promise((ok, no) => {
      const E = ${E};
      const fin = performance.now() + 45000;
      const leer = () => E.dataset.peluches.split(';').map((t) => { const [i, tipo, x] = t.split(':'); return { i: Number(i), tipo, x: parseFloat(x) }; }).filter((o) => !Number.isNaN(o.x));
      const pulsar = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
      const apuntar = (u) => { const r = E.getBoundingClientRect(); E.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + (u / 100) * r.width, clientY: r.top + 40 })); };
      let id = -1, previo = null, v = 0, bajado = false, apretado = false, tipo = '';
      const f = (ahora) => {
        if (performance.now() > fin) return no(new Error('intento: se quedó sin terminar (' + E.dataset.fase + ')'));
        if (E.dataset.partida !== 'jugando') return ok('fin');
        const fase = E.dataset.fase;
        if (!bajado) {
          if (fase !== 'mueve') return requestAnimationFrame(f);
          const faltan = E.dataset.faltan.split(',').filter(Boolean);
          const hay = leer().filter((o) => faltan.includes(o.tipo) && o.x > 34 && o.x < 86);
          if (id < 0 || !hay.some((o) => o.i === id)) { id = hay.length ? hay[0].i : -1; previo = null; }
          if (id < 0) return requestAnimationFrame(f);
          const o = leer().find((q) => q.i === id);
          tipo = o.tipo;
          if (previo && ahora > previo.t) v = (o.x - previo.x) / ((ahora - previo.t) / 1000);
          previo = { x: o.x, t: ahora };
          const signo = v >= 0 ? 1 : -1;
          const meta = o.x + v * 0.26 + signo * ${compensar};
          apuntar(meta);
          if (Math.abs(Number(E.dataset.garra) - meta) < 0.6) { pulsar(); bajado = true; }
        } else {
          if (E.dataset.resbala === 'si' && ${apretar} && !apretado) { apretado = true; [...document.querySelectorAll('button')].find((b) => b.textContent === 'Apretar').click(); }
          if (fase === 'mueve') return ok(tipo);
        }
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    })`);
  await p.esperar(`${E}.dataset.fase === 'mueve'`, 8000, 'la garra lista');
  // 1 · un peluche apenas rozado se resbala y se salva apretando a tiempo.
  await intento(4.5, true);
  // 2 · otro apenas rozado que se deja caer: vuelve a la cinta y la garra queda libre.
  await intento(4.5, false);
  // 3 · el resto, bien centrado, hasta completar el pedido.
  const limite = Date.now() + 330000;
  while (Date.now() < limite) {
    const partida = await p.js<string>(`${E}.dataset.partida`);
    if (partida === 'fin') break;
    if (partida === 'perdido') {
      await p.clic(`[...document.querySelectorAll('button')].find((b) => b.textContent === 'Otra vez')`);
      await p.esperar(`${E}.dataset.partida === 'jugando'`, 3000, 'otra partida');
      continue;
    }
    await intento(0, false);
  }
  await p.esperar(`${E}.dataset.partida === 'fin'`, 3000, `sacar los ${pedido} peluches del pedido`);
  return 'ganado';
}

async function cielo(p: Pagina, _d: DiaContenido, _config: Config): Promise<Resultado> {
  const SALA = `document.querySelector('[data-parte]')`;
  const parte = (n: number, que: string) => p.esperar(`${SALA}.dataset.parte === '${n}'`, 15000, que);
  /** Espera (dentro de la página) a que se cumpla una condición, cuadro a cuadro. */
  const cuando = (cond: string, ms: number) =>
    p.js<boolean>(`new Promise((ok, no) => { const fin = performance.now() + ${ms}; const f = () => { if (${cond}) ok(true); else if (performance.now() > fin) no(new Error('cuando: ${cond.replace(/'/g, '')}')); else requestAnimationFrame(f); }; f(); })`);

  // 1 · luces: una equivocación a propósito repite la secuencia, y luego se repite bien.
  await parte(0, 'la primera parte');
  const LUCES = `document.querySelector('[data-secuencia]')`;
  await p.esperar(`${LUCES}.dataset.fase === 'turno'`, 15000, 'el turno de las luces');
  const sec = await p.js<number[]>(`${LUCES}.dataset.secuencia.split(',').map(Number)`);
  await p.js(`document.querySelector('[data-pad="${(sec[0] + 1) % 4}"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`);
  await p.esperar(`${LUCES}.dataset.fase === 'mostrando'`, 4000, 'que repita la secuencia tras el error');
  await p.esperar(`${LUCES}.dataset.fase === 'turno'`, 15000, 'el segundo turno');
  for (const n of sec) {
    await p.clic(`document.querySelector('[data-pad="${n}"]')`);
    await p.pausa(260);
  }
  // 2 · luna: se hace clic cuando la luna está en el centro de la zona dorada.
  await parte(1, 'la luna');
  for (let k = 0; k < 3; k++) {
    await cuando(
      `(() => { const e = document.querySelector('[data-centro]'); return e && Math.abs(Number(e.dataset.pos) - Number(e.dataset.centro)) < Number(e.dataset.ancho) * 0.2; })()`,
      8000,
    );
    await p.js(`document.querySelector('[data-detener]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`);
    await p.esperar(`document.querySelector('[data-centro]')?.dataset.aciertos === '${k + 1}' || document.querySelector('[data-parte]').dataset.parte !== '1'`, 3000, `acierto ${k + 1} de la luna`);
  }
  // 3 · puntos: un número fuera de orden cuesta tiempo; luego se tocan en orden.
  await parte(2, 'los puntos');
  await p.esperar(`document.querySelectorAll('[data-orden]').length > 3`, 5000, 'las estrellas numeradas');
  const cuantos = await p.js<number>(`document.querySelectorAll('[data-orden]').length`);
  await p.clic(`document.querySelector('[data-orden="${cuantos - 1}"]')`);
  await p.esperar(`document.body.innerText.includes('Primero el 1')`, 3000, 'el aviso de orden');
  for (let i = 0; i < cuantos; i++) await p.clic(`document.querySelector('[data-orden="${i}"]')`);
  // 4 · linterna: la luz se mueve a cada estrella (primer toque) y se agarra (segundo toque).
  await parte(3, 'la linterna');
  await p.esperar(`!!document.querySelector('[data-estrellas]')`, 5000, 'el cielo oscuro');
  const total = await p.js<number>(`document.querySelectorAll('[data-escondida]').length`);
  for (let k = 0; k < total; k++) {
    const e = await p.centro(`document.querySelector('[data-escondida="${k}"]')`);
    await p.clicEn(e);
    await p.pausa(60);
    await p.clicEn(e);
    await p.pausa(60);
  }
  // 5 · brindis: se hace clic cuando el aro toca el corazón.
  await parte(4, 'el brindis');
  let ultimo = -1;
  for (let k = 0; k < 5; k++) {
    await cuando(
      `(() => { const e = document.querySelector('[data-latido]'); return e && Number(e.dataset.error) < 25 && Number(e.dataset.latido) >= 2 && Number(e.dataset.latido) !== ${ultimo}; })()`,
      8000,
    );
    ultimo = await p.js<number>(`Number(document.querySelector('[data-latido]').dataset.latido)`);
    await p.js(`document.querySelector('[data-latir]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`);
  }
  await p.esperar(`${SALA}.dataset.fin === 'si'`, 8000, 'el corazón del cielo');
  return 'ganado';
}

async function textoLibre(p: Pagina, d: DiaContenido): Promise<Resultado> {
  await conFallo(p, () => escribirYProbar(p, 'zzz no es'), 'respuesta mala');
  await escribirYProbar(p, d.respuestas![0]);
  return 'ganado';
}

async function cancion(p: Pagina, d: DiaContenido, config: Config): Promise<Resultado> {
  if (!config.opciones?.length) return textoLibre(p, d);
  return pregunta(p, d, { preguntas: [{ enunciado: config.enunciado, opciones: config.opciones }] });
}

async function cesar(p: Pagina, d: DiaContenido, config: Config): Promise<Resultado> {
  const giro = () => p.js<number>(`Number(document.querySelector('[role=slider]').getAttribute('aria-valuenow'))`);
  if (config.dificultad === 'dificil') return textoLibre(p, d);
  await conFallo(p, () => p.clicTexto('Probar mensaje'), 'mensaje sin descifrar');
  // Gira el disco arrastrando por el borde unos 15 grados.
  const disco = `document.querySelector('[role=slider]')`;
  const c = await p.centro(disco);
  const radio = await p.js<number>(`${disco}.getBoundingClientRect().width * 0.4`);
  const puntos = [0, 4, 8, 12, 16].map((g) => ({ x: c.x + radio * Math.sin((g * Math.PI) / 180), y: c.y - radio * Math.cos((g * Math.PI) / 180) }));
  await p.arrastrar(puntos, 3, 10);
  expect(await giro(), 'arrastrar 16° gira una letra').toBe(1);
  const meta = (config.desplazamiento ?? 1) % 26;
  while ((await giro()) !== meta) await p.clic(`document.querySelector('button[aria-label="Girar a la ${(await giro()) < meta ? 'derecha' : 'izquierda'}"]')`);
  const mensaje = await p.js<string>(`document.querySelector('[aria-label^="Mensaje: "]').getAttribute('aria-label').slice(9)`);
  expect(N(mensaje)).toBe(N(d.respuestas![0]));
  await p.clicTexto('Probar mensaje');
  return 'ganado';
}

async function rascagana(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  const capa = `document.querySelector('canvas[aria-label="Capa para raspar"]')`;
  expect(await p.texto()).toContain(config.texto);
  for (let fy = 0.06; fy < 1 && !(await p.js(`document.body.innerText.includes('100%')`)); fy += 0.1) {
    const a = await p.puntoEn(capa, 0.03, fy);
    const b = await p.puntoEn(capa, 0.97, fy);
    await p.arrastrar([a, b], 14, 6);
  }
  return 'ganado';
}

async function ruleta(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  // La rueda tiene que estar pintada antes del primer giro.
  const pintados = await p.js<number>(`(() => { const c = document.querySelector('canvas[class*="lienzo"]'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; })()`);
  expect(pintados, 'píxeles pintados de la rueda').toBeGreaterThan(2000);
  await p.clicTexto('Girar');
  const premio = await p.esperar(`document.body.innerText.match(/Te tocó\\s+(.+)/)?.[1]`, 10000, 'que pare la rueda');
  expect(config.segmentos).toContain(premio.trim());
  (p as any).premioRuleta = premio.trim();
  return 'ganado';
}

async function laberinto(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  const lado = config.tamano ?? { facil: 7, medio: 9, dificil: 11 }[config.dificultad as string];
  const mapa = armarMapa(lado, lado, config.semilla ?? 7, { llaves: config.llaves, ramas: config.ramas });
  // Recorrido completo (salida → gotas → meta) y, sobre él, qué dirección tomar en cada cruce.
  const ruta = recorrido(mapa);
  const NOMBRES: Record<string, [string, string]> = { '1,0': ['ArrowRight', 'Derecha'], '-1,0': ['ArrowLeft', 'Izquierda'], '0,1': ['ArrowDown', 'Abajo'], '0,-1': ['ArrowUp', 'Arriba'] };
  const lienzo = `document.querySelector('canvas[aria-label^="Laberinto"]')`;
  await p.esperar(`!!${lienzo}`, 5000, 'el laberinto');
  // Contra la pared: no se mueve.
  await p.tecla('ArrowLeft');
  expect(await p.js(`document.body.innerText.match(/Movidas\\s*(\\d+)/i)?.[1]`)).toBe('0');
  let movida = 0;
  let i = 0;
  while (i < ruta.length - 1) {
    const pos = ruta[i];
    const sig = ruta[i + 1];
    const dx = sig.x - pos.x;
    const dy = sig.y - pos.y;
    const [tecla, boton] = NOMBRES[`${dx},${dy}`];
    if (movida === 0) await p.clic(`document.querySelector('button[aria-label="${boton}"]')`); // la cruceta
    else if (movida === 1) {
      // un deslizamiento con el dedo sobre el jardín
      const c = await p.centro(lienzo);
      await p.arrastrar([c, { x: c.x + dx * 40, y: c.y + dy * 40 }], 4, 10);
    } else await p.tecla(tecla);
    const tramo = avanzar(mapa.muros, pos, dx, dy, mapa.meta);
    i += tramo.length;
    movida++;
    await p.esperar(`document.body.innerText.match(/Movidas\\s*(\\d+)/i)?.[1] === '${movida}'`, 2000, `la movida ${movida}`);
    if (mapa.llaves.length && movida === 40) await p.captura(join(CAPTURAS, 'laberinto', `${String(_d.dia).padStart(2, '0')}-camara.png`));
  }
  if (mapa.llaves.length) expect(await p.texto()).toMatch(new RegExp(`Gotas\\s*${mapa.llaves.length}/${mapa.llaves.length}`, "i"));
  await p.esperar(`/llegaste/i.test(document.body.innerText)`, 3000, 'llegar');
  return 'ganado';
}

async function crucigrama(p: Pagina, d: DiaContenido, config: Config): Promise<Resultado> {
  const palabras = config.palabras as Palabra[];
  const grilla = armarGrilla(palabras);
  const buenas = d.respuestas![0].split('|').map((w) => N(w).replace(/[^a-z]/g, '').toUpperCase());
  const casilla = (x: number, y: number) => `document.querySelector('button[aria-label^="Fila ${y + 1}, columna ${x + 1}:"]')`;
  const fija = (x: number, y: number) => p.js<boolean>(`${casilla(x, y)}.className.includes('fija')`);
  /** Toca la casilla y escribe la letra (si no quedó fija). */
  const poner = async (x: number, y: number, letra: string) => {
    if (await fija(x, y)) return;
    await p.clic(casilla(x, y));
    await p.tecla(letra.toLowerCase());
    await p.esperar(`${casilla(x, y)}.getAttribute('aria-label').endsWith(': ${letra}')`, 2000, `la letra ${letra}`);
  };
  // Revisar está apagado hasta llenar la grilla.
  expect(await p.js(`[...document.querySelectorAll('button')].some((b) => /^Faltan \\d+ letras$/.test(b.innerText.trim()) && b.disabled)`)).toBe(true);
  // Una palabra con una letra mal, en una casilla que no se cruza con otra.
  const mala = grilla.celdas.findIndex((cs) => cs.some((c) => grilla.casillas.get(`${c.x},${c.y}`)!.palabras.length === 1));
  const k = grilla.celdas[mala].findIndex((c) => grilla.casillas.get(`${c.x},${c.y}`)!.palabras.length === 1);
  for (const [i, cs] of grilla.celdas.entries())
    for (const [j, c] of cs.entries()) await poner(c.x, c.y, i === mala && j === k ? (buenas[i][j] === 'Z' ? 'Y' : 'Z') : buenas[i][j]);
  await conFallo(p, () => p.clicTexto('Revisar'), 'una palabra mal');
  expect(await p.js<string>(AVISO)).toMatch(new RegExp(`${palabras.length - 1} de ${palabras.length}`));
  const malas = await p.js<number>(`document.querySelectorAll('button[aria-label^="Fila"]:not([class*="fija"])').length`);
  expect(malas, 'solo la palabra mal queda sin fijar').toBe(grilla.celdas[mala].filter((c) => grilla.casillas.get(`${c.x},${c.y}`)!.palabras.length === 1).length);
  const c = grilla.celdas[mala][k];
  await poner(c.x, c.y, buenas[mala][k]);
  await p.clicTexto('Revisar');
  return 'ganado';
}

async function cajafuerte(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  const { largo, simbolos, repetidos } = reglasCaja(config.dificultad, config);
  const universo = todas(simbolos.length, largo, repetidos);
  let historial: { intento: number[]; pista: Pista }[] = [];
  expect(await p.js(`[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Girar la manija').disabled`)).toBe(true);
  for (let vuelta = 0; vuelta < 30; vuelta++) {
    const intento = proximoIntento(universo, historial);
    for (const s of intento) await p.clic(`document.querySelector('button[data-simbolo="${s}"]')`);
    const n = historial.length + 1;
    await p.clicTexto('Girar la manija');
    const etiqueta = await p.esperar(
      `[...document.querySelectorAll('li[aria-label^="Intento ${n}:"]')].map((l) => l.getAttribute('aria-label'))[0]`,
      3000,
      `la pista del intento ${n}`,
    );
    const [, exactos, cerca] = etiqueta.match(/(\d+) en su lugar, (\d+) en otro/)!.map(Number);
    if (exactos === largo) {
      await p.esperar(`document.body.innerText.includes('Abierta')`, 3000, 'que se abra la caja');
      return 'ganado';
    }
    expect(exactos + cerca).toBeLessThanOrEqual(largo);
    historial.push({ intento, pista: { exactos, cerca } });
    expect(universo.some((c) => historial.every((h) => { const q = comparar(c, h.intento); return q.exactos === h.pista.exactos && q.cerca === h.pista.cerca; })), 'las pistas son coherentes').toBe(true);
    if (await p.js(`[...document.querySelectorAll('button')].some((b) => b.innerText.trim() === 'Otra vez')`)) {
      await p.clicTexto('Otra vez');
      historial = [];
    }
  }
  throw new Error('no se abrió la caja');
}

async function escapada(p: Pagina, _d: DiaContenido, _config: Config): Promise<Resultado> {
  const escena = `document.querySelector('[data-perro]')`;
  const boton = `document.querySelector('button[aria-label="Mantén para avanzar"]')`;
  await p.esperar(`!!${escena}`, 5000, 'el pasillo');
  const centro = await p.centro(boton);
  let apretado = false;
  const apretar = async (si: boolean) => {
    if (si === apretado) return;
    apretado = si;
    await p.raton(si ? 'mousePressed' : 'mouseReleased', centro);
  };
  // Primero se deja descubrir una vez (sigue caminando con el perrito despierto).
  let descubierta = false;
  const inicio = Date.now();
  while (Date.now() - inicio < 220000) {
    const { perro, estado } = await p.js<{ perro: string; estado: string }>(`({ perro: ${escena}.dataset.perro, estado: ${escena}.dataset.estado })`);
    if (estado === 'llego') {
      await apretar(false);
      expect(await p.texto()).toMatch(/Antojos\s*3\/3/i);
      return 'ganado';
    }
    if (estado === 'susto') {
      await apretar(false);
      if (!descubierta) {
        descubierta = true;
        await p.captura(join(CAPTURAS, 'escapada', 'guau.png'));
        expect(await p.texto()).toMatch(/Sustos\s*1/i);
      }
    } else await apretar(descubierta ? perro === 'dormido' : true);
    await p.pausa(25);
  }
  throw new Error('no llegó a la refri');
}

async function diferencias(p: Pagina, d: DiaContenido, config: Config): Promise<Resultado> {
  const foto = `document.querySelector('[role=img][aria-label="Foto con diferencias"]')`;
  let zonas: { x: number; y: number }[];
  if (!config.imagen_a && config.cambios) {
    // Dibujo con cambios en bloques: el centro de cada bloque.
    const base = spritePorNombre(config.sprite);
    zonas = config.cambios.map((c: { x: number; y: number; w?: number; h?: number }) => ({
      x: (c.x + (c.w ?? 1) / 2) / base[0].length,
      y: (c.y + (c.h ?? 1) / 2) / base.length,
    }));
  } else if (tieneTodo([config.imagen_a, config.imagen_b])) {
    // Dibujo de prueba: los mismos cambios que Diferencias/index.tsx (RESPALDO).
    const base = spritePorNombre(config.sprite ?? 'girasol');
    const RESPALDO = [[7, 2], [3, 12], [11, 9], [8, 14], [12, 4], [4, 6], [13, 13], [2, 2]].slice(0, config.zonas?.length || 5);
    zonas = RESPALDO.map(([x, y]) => ({ x: (x + 0.5) / base[0].length, y: (y + 0.5) / base.length }));
  } else zonas = config.zonas.map((z: { x: number; y: number }) => ({ x: z.x / 100, y: z.y / 100 }));
  // Un toque en falso: en difícil congela la mesa.
  // dentro de la foto (está girada) y lejos de las zonas
  const lejos = zonas.some((z) => Math.hypot(z.x - 0.08, z.y - 0.4) < 0.15) ? { x: 0.5, y: 0.92 } : { x: 0.08, y: 0.4 };
  expect(zonas.every((z) => Math.hypot(z.x - lejos.x, z.y - lejos.y) > 0.15), 'el toque en falso cae lejos').toBe(true);
  await p.clicEn(await p.puntoEn(foto, lejos.x, lejos.y));
  if (config.dificultad === 'dificil') {
    await p.esperar(`document.body.innerText.includes('espera un ratito')`, 2000, 'que se congele');
    await p.clicEn(await p.puntoEn(foto, zonas[0].x, zonas[0].y));
    expect(await p.js(`document.body.innerText.includes('0/${zonas.length}')`), 'congelada no cuenta').toBe(true);
    await p.esperar(`!document.body.innerText.includes('espera un ratito')`, 3000, 'que se descongele');
  }
  for (const [k, z] of zonas.entries()) {
    // la mitad en la foto A
    const donde = k % 2 ? `document.querySelector('[role=img][aria-label="Foto original"]')` : foto;
    await p.clicEn(await p.puntoEn(donde, z.x, z.y));
    await p.esperar(`document.body.innerText.includes('${k + 1}/${zonas.length}')`, 2000, `la diferencia ${k + 1}`);
  }
  expect(zonas.length).toBe(d.puntaje_min);
  return 'ganado';
}

async function carta(p: Pagina, _d: DiaContenido, config: Config): Promise<Resultado> {
  await p.clic(`document.querySelector('button[aria-label="Abrir la carta"]')`);
  const BOTON = (t: string) => `[...document.querySelectorAll('button')].find((b) => b.textContent === '${t}')`;
  for (let i = 0; i < config.lineas.length; i++) {
    await p.esperar(`!!document.querySelector('[role=group]')`, 6000, `página ${i + 1}`);
    expect(N(await p.texto())).toContain(N(`Pagina ${i + 1} de ${config.lineas.length}`));
    await p.clic(`document.querySelector('[role=group]')`);
    const ultima = i === config.lineas.length - 1;
    const siguiente = ultima ? '¿Quién es G?' : 'Seguir';
    await p.esperar(`${BOTON(siguiente)} && !${BOTON(siguiente)}.disabled`, 4000, 'terminar de escribir la página');
    // En la segunda página se prueba "Atrás": vuelve a la primera ya escrita, sin volver a teclearla.
    if (i === 1) {
      await p.clicTexto('Atrás');
      await p.esperar(`document.body.innerText.includes('Querida Milagros') && !document.querySelector('[role=group]')`, 3000, 'volver a la primera página');
      await p.clicTexto('Seguir');
      await p.esperar(`document.body.innerText.includes('Cuando nos conocimos') || document.body.innerText.includes('Para ser honesto')`, 3000, 'volver a la segunda página');
    }
    if (i === 2) await p.captura(join(CAPTURAS, 'carta', '25-pagina-3.png'));
    if (ultima) await p.captura(join(CAPTURAS, 'carta', '25-pagina-8-firma.png'));
    await p.clicTexto(siguiente);
  }
  // La revelación: telón, tambores, humo y el nombre sobre la placa.
  for (const fase of ['abre', 'tambor', 'puf', 'nombre']) {
    await p.esperar(`document.querySelector('[data-revelacion]')?.dataset.revelacion === '${fase}'`, 30000, `la fase ${fase}`);
    await p.pausa(fase === 'puf' ? 250 : 500);
    await p.captura(join(CAPTURAS, 'carta', `25-revela-${fase}.png`));
  }
  await p.esperar(`document.querySelector('[data-revelacion]')?.dataset.revelacion === 'listo'`, 40000, 'la revelación del caballero G');
  const nombre = config.revelacion?.nombre ?? 'Gerardo A. V.';
  expect(await p.js(`document.querySelector('[aria-label="${nombre}"]') !== null`), 'la placa con el nombre').toBe(true);
  await p.clicTexto('Abrir mi regalo');
  await p.clicTexto('Recibir');
  return 'ganado';
}

const JUGAR: Record<string, (p: Pagina, d: DiaContenido, c: Config) => Promise<Resultado>> = {
  pregunta,
  acertijo,
  ordenar,
  cronologia: ordenar,
  memoria,
  sopaletras,
  rompecabezas,
  atrapadulces,
  ahorcado,
  emojis,
  colorear,
  pizzeria,
  heladero,
  panqueques,
  hamburguesa,
  ramo,
  polluelo,
  combo,
  cielo,
  peluchera,
  cancion,
  cesar,
  rascagana,
  ruleta,
  laberinto,
  crucigrama,
  cajafuerte,
  escapada,
  diferencias,
  carta,
};

/* ---------------- Los 25 días ---------------- */

const pendientes: string[] = [];
let nav: Navegador;

beforeAll(async () => {
  const r = await fetch(`${URL}/api/admin/resumen`).catch(() => null);
  if (!r) throw new Error(`No hay servidor en ${URL}. Corre "npm run dev" (y pon E2E_URL si usa otro puerto).`);
  nav = await Navegador.abrir();
}, 30000);

afterAll(async () => {
  await nav?.cerrar();
  const resumen = pendientes.length
    ? `Sin ganar por contenido TODO:\n${[...new Set(pendientes)].map((p) => `  - ${p}`).join('\n')}\n`
    : 'Todos los días se pudieron ganar.\n';
  mkdirSync(CAPTURAS, { recursive: true });
  writeFileSync(join(CAPTURAS, 'resumen.txt'), resumen);
  console.log(`\n${resumen}Capturas y resumen en ${CAPTURAS}`);
});

for (const pantalla of PANTALLAS) {
  describe(`${pantalla.nombre} (${pantalla.ancho}x${pantalla.alto})`, () => {
    let p: Pagina;

    beforeAll(async () => {
      p = await nav.pestana(pantalla.ancho, pantalla.alto, pantalla.movil);
      // Una página del mismo sitio que no carga la app (así no quedan 401 de antes de entrar).
      await p.ir(`${URL}/favicon.svg`);
      const v = variables();
      const estado = await p.js(
        `fetch('/api/admin/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(${JSON.stringify({ frase: v.FRASE_ENTRADA, clave: v.CLAVE_ADMIN })}) }).then((r) => r.status)`,
      );
      expect(estado, 'entrar al admin').toBe(200);
    }, 30000);

    for (const d of dias.filter((x) => !SOLO || SOLO.includes(x.dia))) {
      it(`día ${d.dia} · ${d.tipo}`, async () => {
        const nombre = `${String(d.dia).padStart(2, '0')}-${d.tipo}`;
        const carpeta = join(CAPTURAS, pantalla.nombre);
        p.errores = [];
        await p.ir(`${URL}/admin/dia/${d.dia}`);
        const config = await p.js<Config>(`fetch('/api/admin/dias/${d.dia}').then((r) => r.json()).then((j) => j.config)`);
        // Pantalla de título con su dificultad.
        if (d.tipo !== 'carta') {
          await p.esperar(botonCon('button', '/^Jugar$/'), 10000, 'la pantalla de título');
          const nivel = { facil: 'Fácil', medio: 'Media', dificil: 'Difícil' }[config.dificultad as string];
          expect(N(await p.texto())).toContain(N(`Día ${d.dia} · ${nivel}`));
          await p.captura(join(carpeta, `${nombre}-0-titulo.png`));
          await p.clicTexto('Jugar');
        } else {
          try {
            await p.esperar(`!!document.querySelector('button[aria-label="Abrir la carta"]')`, 10000, 'el sobre');
          } catch (e) {
            await p.captura(join(carpeta, `${nombre}-x-error.png`));
            throw new Error(`${(e as Error).message}. Errores de la página: ${JSON.stringify(p.errores)}`);
          }
        }
        await p.pausa(400);
        await p.captura(join(carpeta, `${nombre}-1-juego.png`));

        let r: Resultado;
        try {
          r = await JUGAR[d.tipo](p, d, config);
        } catch (e) {
          await p.captura(join(carpeta, `${nombre}-x-error.png`));
          throw e;
        }
        await p.captura(join(carpeta, `${nombre}-2-jugado.png`));
        if (r !== 'ganado') {
          pendientes.push(`día ${d.dia} (${d.tipo}): ${r.pendiente}`);
          expect(p.errores, 'errores en la página').toEqual([]);
          return;
        }

        // Celebración y vale.
        const premio = d.tipo === 'ruleta' ? (p as any).premioRuleta : d.premio;
        if (d.tipo === 'carta') {
          await p.esperar(`[...document.querySelectorAll('h3')].some((h) => h.innerText.trim() === ${JSON.stringify(premio)})`, 10000, 'el vale');
        } else {
          await p.esperar(botonCon('button', '/^Jugar otra vez$/'), d.tipo === 'ruleta' ? 16000 : 12000, 'el vale');
          expect(await p.js(`[...document.querySelectorAll('h3')].map((h) => h.innerText.trim())`)).toContain(premio);
        }
        if (d.media_premio) expect(await p.texto()).toMatch(d.media_premio.includes('TODO') ? /TODO: agrega el archivo del premio/ : /Un video para ti|Escúchalo|Para ti/);
        // E2E_PAUSA_VALE=4500 espera a que el caballero termine de escribir el mensaje antes de la captura.
        await p.pausa(Number(process.env.E2E_PAUSA_VALE ?? 300));
        await p.captura(join(carpeta, `${nombre}-3-premio.png`));

        if (d.tipo !== 'carta') {
          await p.clicTexto('Jugar otra vez');
          await p.esperar(botonCon('button', '/^Jugar$/'), 5000, 'volver a la pantalla de título');
        }
        expect(p.errores, 'errores en la página').toEqual([]);
      }, d.tipo === 'peluchera' ? 360000 : d.tipo === 'escapada' ? 260000 : 120000);
    }
  });
}

