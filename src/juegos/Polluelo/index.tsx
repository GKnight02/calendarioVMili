import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as EventoPuntero } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { PALETA } from '../../sprites/paleta';
import { spritePorNombre } from '../../sprites/dibujos';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { Aviso, useEnvio, useJuego } from '../comun';
import {
  PASO_SIM,
  SUELO_Y,
  T,
  VISTA_H,
  VISTA_W,
  construirNivel,
  crearPollo,
  llegoAMama,
  paso,
  parametrosDe,
  posMovil,
  puestoActual,
  type Entrada,
  type Pollo,
} from './nivel';
import estilos from './Polluelo.module.css';

type Config = { enunciado: string };
type Partida = 'espera' | 'jugando' | 'perdido' | 'fin';
type Particula = { x: number; y: number; vx: number; vy: number; vida: number; max: number; color: string; tam: number; g: number };

// Colores del paisaje (la paleta de sprites más tonos de ambiente)
const CIELO = ['#7fa3d9', '#93b2de', '#a8c3e4', '#bdd2ea', '#d3e0ef', '#e6ecf1'];
const LOMA_LEJOS = '#5f8d86';
const LOMA_CERCA = '#3f6e45';
const PASTO_CLARO = '#6f9a52';
const TIERRA_CLARA = '#bc8445';

const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Dibuja un sprite una sola vez en un canvas aparte para pegarlo rápido en cada cuadro. */
const cache = new Map<string, HTMLCanvasElement>();
function lienzoDe(nombre: string): HTMLCanvasElement {
  let c = cache.get(nombre);
  if (c) return c;
  const d = spritePorNombre(nombre);
  c = document.createElement('canvas');
  c.width = d[0].length;
  c.height = d.length;
  const ctx = c.getContext('2d')!;
  d.forEach((fila, y) =>
    [...fila].forEach((l, x) => {
      const col = PALETA[l];
      if (!col) return;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }),
  );
  cache.set(nombre, c);
  return c;
}

/**
 * Un polluelo quiere llegar con su mamá gallina. Hay zanjas, cajas, tablones y carretas que van y vienen.
 * Mueve al polluelo (◀ ▶ o flechas) y salta (botón o espacio): mantener apretado salta más alto.
 * Si cae a una zanja pierde una vida y vuelve al último puesto.
 */
export default function Polluelo({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const par = useMemo(() => parametrosDe(dificultad), [dificultad]);
  const nivel = useMemo(() => construirNivel(par.ritmo), [par.ritmo]);
  const reducido = useRef(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches).current;

  const raiz = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const ent = useRef({ izq: false, der: false, salto: false, nuevo: false });
  const temporizadores = useRef<number[]>([]);
  const mensajeId = useRef<number | undefined>(undefined);

  const [partida, setPartida] = useState<Partida>('espera');
  const [vidas, setVidas] = useState(par.vidas);
  const [semillas, setSemillas] = useState(0);
  const [avance, setAvance] = useState(0);
  const [mensaje, setMensaje] = useState({ texto: '', n: 0 });
  const [sacudir, setSacudir] = useState(0);
  const [escala, setEscala] = useState(2);
  const { aviso: avisoRed, enviar, reintentar } = useEnvio();

  const luego = useCallback((ms: number, f: () => void) => {
    temporizadores.current.push(window.setTimeout(f, ms));
  }, []);
  useEffect(() => {
    const t = temporizadores.current;
    return () => {
      t.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(mensajeId.current);
    };
  }, []);

  const decir = useCallback((texto: string) => {
    setMensaje((a) => ({ texto, n: a.n + 1 }));
    window.clearTimeout(mensajeId.current);
    mensajeId.current = window.setTimeout(() => setMensaje((a) => ({ ...a, texto: '' })), 1700);
  }, []);

  function empezar() {
    ent.current = { izq: false, der: false, salto: false, nuevo: false };
    setVidas(par.vidas);
    setSemillas(0);
    setAvance(0);
    setMensaje({ texto: '', n: 0 });
    setPartida('jugando');
    decir('¡Llega con mamá! Cuidado con las zanjas');
  }

  // Tamaño: siempre un entero de veces la pantalla de 152x88.
  useEffect(() => {
    const el = raiz.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // Lo más grande que quepa: de ancho (menos el marco) y sin pasarse de alto de pantalla.
    // Va de cuarto en cuarto para aprovechar el espacio sin dejar la pantalla diminuta.
    const medir = () => {
      const ancho = (el.clientWidth - 24) / VISTA_W;
      const alto = (window.innerHeight - 300) / VISTA_H;
      const k = Math.min(ancho, Math.max(alto, 1.5), 6);
      setEscala(Math.max(1, Math.floor(k * 4) / 4));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    window.addEventListener('resize', medir);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', medir);
    };
  }, [partida === 'espera']);

  const activo = partida === 'jugando' || partida === 'fin';

  // El bucle del juego: física con paso fijo, cámara que sigue y dibujo.
  useEffect(() => {
    if (!activo) return;
    const cv = lienzo.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    ctx.imageSmoothingEnabled = false;

    const m = {
      p: crearPollo(nivel.puestos[0]) as Pollo,
      t: 0,
      acc: 0,
      cam: 0,
      ultimo: 0,
      tomadas: nivel.semillas.map(() => false),
      cuenta: 0,
      vidas: par.vidas,
      llegada: false,
      sacudida: 0,
      reaparece: 0,
      avance: 0,
      particulas: [] as Particula[],
      puestosVistos: new Set<number>([0]),
    };
    m.cam = Math.max(0, m.p.x - VISTA_W * 0.35);

    const chispas = (x: number, y: number, n: number, colores: string[], fuerza = 40, g = 160, vida = 0.5) => {
      if (reducido) return;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = fuerza * (0.4 + Math.random() * 0.6);
        m.particulas.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - fuerza * 0.4, vida, max: vida * (0.7 + Math.random() * 0.5),
          color: colores[i % colores.length], tam: Math.random() < 0.4 ? 2 : 1, g,
        });
      }
    };

    const exponer = () => {
      const p = m.p;
      const r = raiz.current;
      if (!r) return;
      r.dataset.estado = JSON.stringify({
        x: +p.x.toFixed(2), y: +p.y.toFixed(2), vx: +p.vx.toFixed(2), vy: +p.vy.toFixed(2),
        suelo: p.suelo, sobre: p.sobre, coyote: +p.coyote.toFixed(3), buffer: +p.buffer.toFixed(3), dir: p.dir, t: +m.t.toFixed(3),
      });
    };

    // ---------- Un paso de física ----------
    const unPaso = () => {
      const p = m.p;
      let e: Entrada = { izq: ent.current.izq, der: ent.current.der, salto: ent.current.salto, saltoNuevo: ent.current.nuevo };
      ent.current.nuevo = false;
      if (m.llegada) e = { izq: false, der: p.x < nivel.gallina - 14, salto: false, saltoNuevo: false };
      const eventos = paso(p, e, nivel, m.t, PASO_SIM, par);
      m.t += PASO_SIM;
      if (m.reaparece > 0) m.reaparece -= PASO_SIM;

      for (const ev of eventos) {
        if (ev === 'salto') {
          tocar('salto');
          chispas(p.x, p.y, 4, [PALETA.E, PALETA.W], 26, 120, 0.35);
        } else if (ev === 'aterriza') {
          chispas(p.x, p.y, 5, [PALETA.E, PALETA.K], 30, 140, 0.3);
        } else if (ev === 'cae' && !m.llegada) {
          caer();
          return;
        }
      }

      // Semillas
      nivel.semillas.forEach((s, i) => {
        if (m.tomadas[i]) return;
        if (Math.abs(s.x - p.x) < 8 && Math.abs(s.y - (p.y - 6)) < 9) {
          m.tomadas[i] = true;
          m.cuenta += 1;
          setSemillas(m.cuenta);
          tocar('moneda');
          chispas(s.x, s.y, 6, [PALETA.Y, PALETA.W, PALETA.O], 34, 90, 0.4);
        }
      });

      // Puestos
      const u = puestoActual(nivel, p.x, m.ultimo);
      if (u !== m.ultimo) {
        m.ultimo = u;
        if (!m.puestosVistos.has(u)) {
          m.puestosVistos.add(u);
          tocar('nivel');
          decir('¡Puesto guardado!');
          chispas(nivel.puestos[u], SUELO_Y - 12, 10, [PALETA.Y, PALETA.W, PALETA.R], 44, 110, 0.6);
        }
      }

      // Avance (para la barra)
      const a = Math.max(0, Math.min(100, Math.round((p.x / nivel.gallina) * 100)));
      if (a !== m.avance) {
        m.avance = a;
        setAvance(a);
      }

      // ¡Con mamá!
      if (!m.llegada && llegoAMama(p, nivel)) {
        m.llegada = true;
        setPartida('fin');
        tocar('premio');
        decir('¡Mamá!');
        luego(2200, () => void enviar(() => enviarPuntaje(1)));
      }
    };

    const caer = () => {
      const p = m.p;
      m.vidas -= 1;
      setVidas(m.vidas);
      setSacudir((n) => n + 1);
      tocar('error');
      m.sacudida = 0.35;
      chispas(p.x, VISTA_H - 3, 10, [PALETA.C, PALETA.W, PALETA.B], 50, 200, 0.6);
      if (m.vidas <= 0) {
        setPartida('perdido');
        return;
      }
      m.p = crearPollo(nivel.puestos[m.ultimo]);
      m.reaparece = 0.9;
      ent.current.salto = false;
      decir(m.ultimo === 0 ? '¡Cuidado con la zanja! Otra vez' : '¡Ay, la zanja! Vuelves al último puesto');
    };

    // ---------- Dibujo ----------
    const rect = (x: number, y: number, w: number, h: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };
    const pegar = (nombre: string, x: number, y: number, volteado = false, tam = 0) => {
      const im = lienzoDe(nombre);
      const w = tam || im.width;
      const h = tam ? (im.height * tam) / im.width : im.height;
      if (volteado) {
        ctx.save();
        ctx.translate(Math.round(x) + w, Math.round(y));
        ctx.scale(-1, 1);
        ctx.drawImage(im, 0, 0, w, h);
        ctx.restore();
      } else ctx.drawImage(im, Math.round(x), Math.round(y), w, h);
    };

    const fondo = (cam: number, t: number) => {
      // Cielo en bandas con cortes duros
      const banda = SUELO_Y / CIELO.length;
      CIELO.forEach((c, i) => rect(0, Math.floor(i * banda), VISTA_W, Math.ceil(banda) + 1, c));
      rect(0, SUELO_Y, VISTA_W, VISTA_H - SUELO_Y, CIELO[CIELO.length - 1]);
      const par1 = reducido ? 0 : 1;
      // Sol
      const sx = 112 - cam * 0.04 * par1;
      rect(sx - 8, 8, 16, 16, PALETA.O);
      rect(sx - 6, 6, 12, 20, PALETA.O);
      rect(sx - 10, 10, 20, 12, PALETA.O);
      rect(sx - 7, 9, 14, 14, PALETA.Y);
      rect(sx - 5, 7, 10, 18, PALETA.Y);
      rect(sx - 9, 11, 18, 10, PALETA.Y);
      // Nubes
      for (let i = 0; i < 6; i++) {
        const base = i * 70 + hash(i) * 30;
        const x = ((base - cam * 0.18 * par1 - (reducido ? 0 : t * (2 + (i % 3)))) % 420 + 420) % 420 - 60;
        const y = 8 + hash(i + 9) * 22;
        const w = 22 + hash(i + 3) * 16;
        rect(x, y + 4, w, 6, PALETA.W);
        rect(x + 4, y, w - 12, 6, PALETA.W);
        rect(x + 8, y - 3, 10, 5, PALETA.W);
        rect(x, y + 8, w, 2, PALETA.E);
      }
      // Lomas lejanas y cercanas, en escalones de 1 píxel
      for (let sx2 = 0; sx2 < VISTA_W; sx2++) {
        const wx = sx2 + cam * 0.3 * par1;
        const h1 = 12 + Math.sin(wx / 23) * 5 + Math.sin(wx / 9) * 2;
        rect(sx2, SUELO_Y - Math.round(h1), 1, Math.round(h1), LOMA_LEJOS);
        const wx2 = sx2 + cam * 0.55 * par1;
        const h2 = 6 + Math.sin(wx2 / 15 + 2) * 4 + Math.sin(wx2 / 6) * 1.2;
        rect(sx2, SUELO_Y - Math.round(h2), 1, Math.round(h2), LOMA_CERCA);
      }
      // Graneros lejanos
      for (let k = 0; k < 8; k++) {
        const gx = Math.round(70 + k * 230 - cam * 0.45 * par1);
        if (gx < -30 || gx > VISTA_W + 10) continue;
        rect(gx, SUELO_Y - 20, 26, 20, PALETA.R);
        rect(gx + 2, SUELO_Y - 24, 22, 4, PALETA.R);
        rect(gx + 6, SUELO_Y - 27, 14, 3, PALETA.R);
        rect(gx + 9, SUELO_Y - 12, 8, 12, PALETA.W);
        rect(gx + 12, SUELO_Y - 12, 2, 12, PALETA.E);
        rect(gx + 9, SUELO_Y - 12, 8, 1, PALETA.N);
        rect(gx + 11, SUELO_Y - 20, 4, 3, PALETA.W);
        rect(gx + 2, SUELO_Y - 24, 22, 1, PALETA.N);
        rect(gx + 6, SUELO_Y - 27, 14, 1, PALETA.N);
      }
    };

    const zanjas = (cam: number) => {
      // El fondo oscuro de las zanjas (el césped se pinta encima)
      rect(0, SUELO_Y, VISTA_W, VISTA_H - SUELO_Y, PALETA.A);
      rect(0, SUELO_Y + 14, VISTA_W, VISTA_H - SUELO_Y - 14, PALETA.N);
      for (let i = 0; i < 40; i++) {
        const x = ((hash(i) * 4000 - cam) % 4000 + 4000) % 4000;
        if (x < VISTA_W) rect(x, SUELO_Y + 3 + hash(i + 40) * 18, 2, 1, PALETA.B);
      }
    };

    const terreno = (cam: number) => {
      for (const r of nivel.suelo) {
        const x0 = Math.round(r.x - cam);
        if (x0 > VISTA_W || x0 + r.w < 0) continue;
        const ancho = r.w;
        rect(x0, SUELO_Y, ancho, VISTA_H - SUELO_Y, PALETA.K);
        // textura de tierra
        for (let i = 0; i < ancho; i += 2) {
          const hx = hash(r.x + i);
          rect(x0 + i, SUELO_Y + 6 + Math.floor(hx * 16), 2, 1, PALETA.M);
          if (hx > 0.8) rect(x0 + i, SUELO_Y + 4 + Math.floor(hash(r.x + i + 7) * 18), 1, 1, TIERRA_CLARA);
        }
        rect(x0, SUELO_Y + 20, ancho, VISTA_H, PALETA.M);
        rect(x0, SUELO_Y + 20, ancho, 1, TIERRA_CLARA);
        // bordes laterales de la zanja
        rect(x0, SUELO_Y, 1, VISTA_H - SUELO_Y, PALETA.M);
        rect(x0 + ancho - 1, SUELO_Y, 1, VISTA_H - SUELO_Y, PALETA.M);
        // césped
        rect(x0, SUELO_Y, ancho, 3, PALETA.H);
        rect(x0, SUELO_Y, ancho, 1, PASTO_CLARO);
        for (let i = 0; i < ancho; i += 3) {
          const hx = hash(r.x * 1.3 + i);
          const largo = 1 + Math.floor(hx * 3);
          rect(x0 + i, SUELO_Y + 3, 1, largo, PALETA.H);
        }
        // flequillo del borde (esquinas "mordidas")
        rect(x0, SUELO_Y, 1, 1, PALETA.N);
        rect(x0 + ancho - 1, SUELO_Y, 1, 1, PALETA.N);
      }
    };

    /** Adornos del césped: mechones, flores y postes de cerca. Solo decoran. */
    const adornos = (cam: number, t: number) => {
      for (const r of nivel.suelo) {
        for (let i = 6; i < r.w - 6; i += 7) {
          const wx = r.x + i;
          const sx = Math.round(wx - cam);
          if (sx < -8 || sx > VISTA_W + 8) continue;
          const h = hash(wx);
          if (h < 0.3) {
            const bal = reducido ? 0 : Math.round(Math.sin(t * 2 + wx));
            rect(sx + bal, SUELO_Y - 3, 1, 3, PALETA.H);
            rect(sx - 1, SUELO_Y - 2, 1, 2, PALETA.H);
            rect(sx + 1 + bal, SUELO_Y - 4, 1, 4, PALETA.H);
          } else if (h < 0.42) {
            const col = [PALETA.R, PALETA.W, PALETA.Y][Math.floor(hash(wx + 3) * 3)];
            rect(sx, SUELO_Y - 4, 1, 4, PALETA.H);
            rect(sx - 1, SUELO_Y - 6, 3, 2, col);
            rect(sx, SUELO_Y - 7, 1, 1, col);
          } else if (h < 0.5 && r.w > 5 * T) {
            // poste de cerca
            rect(sx, SUELO_Y - 7, 2, 7, PALETA.M);
            rect(sx + 1, SUELO_Y - 7, 1, 7, PALETA.K);
            rect(sx - 4, SUELO_Y - 5, 10, 1, PALETA.K);
          }
        }
      }
    };

    const cajas = (cam: number) => {
      for (const r of nivel.cajas) {
        const x0 = Math.round(r.x - cam);
        if (x0 > VISTA_W || x0 + r.w < 0) continue;
        const alto = r.h / T;
        for (let cx = 0; cx < r.w / T; cx++) {
          for (let cy = 0; cy < alto; cy++) {
            const x = x0 + cx * T;
            const y = r.y + cy * T;
            if (alto === 1) {
              // fardo de heno
              rect(x, y, T, T, PALETA.Y);
              rect(x, y + 2, T, 1, PALETA.O);
              rect(x, y + 5, T, 1, PALETA.O);
              rect(x + 3, y, 2, T, PALETA.M);
              rect(x, y, T, 1, PALETA.N);
              rect(x, y + T - 1, T, 1, PALETA.N);
              rect(x, y, 1, T, PALETA.N);
              rect(x + T - 1, y, 1, T, PALETA.N);
              rect(x + 1, y + 1, 2, 1, PALETA.W);
            } else {
              // cajón de madera con cruz
              rect(x, y, T, T, PALETA.K);
              rect(x + 1, y + 1, T - 2, T - 2, PALETA.K);
              for (let d = 1; d < T - 1; d++) {
                rect(x + d, y + d, 1, 1, PALETA.M);
                rect(x + T - 1 - d, y + d, 1, 1, PALETA.M);
              }
              rect(x, y, T, 1, PALETA.N);
              rect(x, y + T - 1, T, 1, PALETA.N);
              rect(x, y, 1, T, PALETA.N);
              rect(x + T - 1, y, 1, T, PALETA.N);
              rect(x + 1, y + 1, T - 2, 1, TIERRA_CLARA);
            }
          }
        }
      }
    };

    const tablon = (x: number, y: number, w: number) => {
      rect(x, y, w, 4, PALETA.K);
      rect(x, y, w, 1, PALETA.E);
      rect(x, y + 3, w, 1, PALETA.M);
      rect(x, y + 4, w, 1, PALETA.N);
      for (let i = 4; i < w - 2; i += 6) rect(x + i, y + 1, 1, 2, PALETA.M);
      rect(x, y, 1, 4, PALETA.N);
      rect(x + w - 1, y, 1, 4, PALETA.N);
      // clavos y sombrita de abajo
      rect(x + 1, y + 1, 1, 1, PALETA.W);
      rect(x + w - 2, y + 1, 1, 1, PALETA.W);
    };

    const plataformas = (cam: number, t: number) => {
      for (const r of nivel.tablones) {
        const x0 = Math.round(r.x - cam);
        if (x0 > VISTA_W || x0 + r.w < 0) continue;
        tablon(x0, r.y, r.w);
        // cuerdas hacia arriba: se cuelga de las nubes
        rect(x0 + 1, 0, 1, r.y, PALETA.E);
        rect(x0 + r.w - 2, 0, 1, r.y, PALETA.E);
      }
      for (const mv of nivel.moviles) {
        const q = posMovil(mv, t);
        const x0 = Math.round(q.x - cam);
        if (x0 > VISTA_W || x0 + mv.w < -4) continue;
        // carreta: tabla, laterales y dos ruedas
        tablon(x0, Math.round(q.y), mv.w);
        rect(x0 + 2, Math.round(q.y) + 5, mv.w - 4, 2, PALETA.M);
        for (const wx of [x0 + 4, x0 + mv.w - 9]) {
          rect(wx, Math.round(q.y) + 5, 5, 5, PALETA.N);
          rect(wx + 1, Math.round(q.y) + 6, 3, 3, PALETA.K);
          rect(wx + 2, Math.round(q.y) + 7, 1, 1, PALETA.N);
        }
        const giro = Math.floor(((q.x / 3) % 2 + 2) % 2);
        rect(x0 + 4 + (giro ? 1 : 3), Math.round(q.y) + 7, 1, 1, PALETA.E);
        rect(x0 + mv.w - 9 + (giro ? 1 : 3), Math.round(q.y) + 7, 1, 1, PALETA.E);
      }
    };

    const semillasDibujo = (cam: number, t: number) => {
      nivel.semillas.forEach((s, i) => {
        if (m.tomadas[i]) return;
        const sx = Math.round(s.x - cam);
        if (sx < -6 || sx > VISTA_W + 6) return;
        const flota = reducido ? 0 : Math.round(Math.sin(t * 4 + i) * 1.4);
        const sy = Math.round(s.y) + flota;
        rect(sx - 2, sy - 3, 4, 6, PALETA.N);
        rect(sx - 1, sy - 2, 2, 4, PALETA.Y);
        rect(sx - 1, sy - 2, 1, 2, PALETA.W);
        rect(sx, sy + 1, 1, 1, PALETA.O);
        if (!reducido && Math.sin(t * 3 + i * 2) > 0.96) rect(sx + 2, sy - 3, 1, 1, PALETA.W);
      });
    };

    const puestos = (cam: number, t: number) => {
      nivel.puestos.forEach((px, i) => {
        const sx = Math.round(px - cam);
        if (sx < -12 || sx > VISTA_W + 12) return;
        const activo2 = i <= m.ultimo;
        // nidito de paja + poste con banderita
        rect(sx - 6, SUELO_Y - 3, 12, 3, PALETA.O);
        rect(sx - 5, SUELO_Y - 4, 10, 1, PALETA.Y);
        rect(sx - 7, SUELO_Y - 2, 14, 2, PALETA.O);
        rect(sx - 6, SUELO_Y - 3, 1, 1, PALETA.Y);
        rect(sx + 5, SUELO_Y - 3, 1, 1, PALETA.Y);
        if (i === 0) return;
        rect(sx + 5, SUELO_Y - 17, 1, 14, PALETA.M);
        const ondea = reducido ? 0 : Math.round(Math.sin(t * 5 + i));
        rect(sx + 6, SUELO_Y - 17, 6, 4, activo2 ? PALETA.Y : PALETA.R);
        rect(sx + 6, SUELO_Y - 13, 5 + ondea, 1, activo2 ? PALETA.O : PALETA.R);
        rect(sx + 6, SUELO_Y - 17, 6, 1, PALETA.N);
      });
    };

    const gallinaDibujo = (cam: number, t: number) => {
      const gx = Math.round(nivel.gallina - cam);
      if (gx < -40 || gx > VISTA_W + 40) return;
      // nido grande
      rect(gx - 10, SUELO_Y - 4, 36, 4, PALETA.O);
      rect(gx - 8, SUELO_Y - 6, 32, 2, PALETA.Y);
      rect(gx - 12, SUELO_Y - 2, 40, 2, PALETA.M);
      for (let i = 0; i < 9; i++) rect(gx - 9 + i * 4, SUELO_Y - 5 + (i % 2), 3, 1, PALETA.O);
      const salta = m.llegada ? Math.abs(Math.sin(t * 7)) * 5 : reducido ? 0 : Math.abs(Math.sin(t * 2.4)) * 1.5;
      pegar('gallina', gx - 8, SUELO_Y - 30 - Math.round(salta) + 2, false, 32);
      // globito con corazón cuando el polluelo ya está cerca
      const cerca = Math.abs(m.p.x - nivel.gallina) < 60;
      if (cerca && !reducido) {
        const hy = SUELO_Y - 40 - Math.round(Math.sin(t * 4) * 2);
        const cor = [
          '.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...',
        ];
        cor.forEach((fila, yy) => [...fila].forEach((l, xx) => { if (l === 'R') rect(gx + 4 + xx, hy + yy, 1, 1, PALETA.R); }));
      }
    };

    const pollitoDibujo = (cam: number, t: number) => {
      const p = m.p;
      if (m.reaparece > 0 && Math.floor(m.reaparece * 14) % 2 === 0) return;
      let nombre = 'polluelo';
      if (!p.suelo) nombre = 'polluelo_salto';
      else if (Math.abs(p.vx) > 6) nombre = Math.floor(p.x / 4) % 2 === 0 ? 'polluelo_paso' : 'polluelo';
      const sx = Math.round(p.x - cam) - 8;
      const sy = Math.round(p.y) - 15;
      // sombrita en el suelo (solo si está sobre algo y cerca)
      if (p.suelo || p.y < SUELO_Y + 2) {
        ctx.fillStyle = 'rgba(20,18,26,0.28)';
        ctx.fillRect(Math.round(p.x - cam) - 4, Math.round(p.y), 8, 1);
      }
      // al correr se inclina un pelín con un saltito del cuerpo
      const rebote = p.suelo && Math.abs(p.vx) > 6 && !reducido ? (Math.floor(t * 12) % 2 ? 0 : -1) : 0;
      pegar(nombre, sx, sy + rebote, p.dir < 0);
    };

    const particulas = (cam: number, dt: number) => {
      m.particulas = m.particulas.filter((q) => (q.vida -= dt) > 0);
      for (const q of m.particulas) {
        q.vy += q.g * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        // se encogen de golpe al final en vez de hacerse transparentes
        if (q.vida < q.max * 0.25 && q.tam > 1) continue;
        rect(q.x - cam, q.y, q.tam, q.tam, q.color);
      }
    };

    const dibujar = (dt: number) => {
      const p = m.p;
      // Cámara con un poco de adelanto
      const objetivo = Math.max(0, Math.min(nivel.largo - VISTA_W, p.x - VISTA_W * 0.4 + p.dir * 10));
      m.cam += (objetivo - m.cam) * Math.min(1, dt * 6);
      const cam = Math.round(m.cam);
      let sx = 0;
      let sy = 0;
      if (m.sacudida > 0) {
        m.sacudida -= dt;
        if (!reducido) {
          sx = Math.round((Math.random() - 0.5) * 3);
          sy = Math.round((Math.random() - 0.5) * 3);
        }
      }
      ctx.save();
      ctx.translate(sx, sy);
      fondo(cam, m.t);
      zanjas(cam);
      terreno(cam);
      adornos(cam, m.t);
      puestos(cam, m.t);
      cajas(cam);
      plataformas(cam, m.t);
      gallinaDibujo(cam, m.t);
      semillasDibujo(cam, m.t);
      pollitoDibujo(cam, m.t);
      particulas(cam, dt);
      ctx.restore();
      // Si se acerca a una zanja se ve un letrero de peligro: franja oscura a los lados de la pantalla
    };

    // ---------- Bucle ----------
    let marco = 0;
    let ultimoMarco = performance.now();
    let latido = 0;
    const cuadro = (ahora: number) => {
      const dt = Math.min(0.1, (ahora - ultimoMarco) / 1000);
      ultimoMarco = ahora;
      m.acc += dt;
      let pasos = 0;
      while (m.acc >= PASO_SIM && pasos < 8) {
        unPaso();
        m.acc -= PASO_SIM;
        pasos++;
      }
      if (pasos === 8) m.acc = 0;
      // Fiesta de corazones cuando llega con mamá
      if (m.llegada && !reducido) {
        latido -= dt;
        if (latido <= 0) {
          latido = 0.1;
          m.particulas.push({
            x: nivel.gallina + 4 + Math.random() * 14, y: SUELO_Y - 30, vx: (Math.random() - 0.5) * 30, vy: -40 - Math.random() * 30,
            vida: 1.2, max: 1.2, color: Math.random() < 0.5 ? PALETA.R : PALETA.Y, tam: 2, g: 10,
          });
        }
      }
      dibujar(dt);
      exponer();
      marco = requestAnimationFrame(cuadro);
    };
    marco = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(marco);
    // El bucle se arma una vez por partida; lo demás vive en refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activo, nivel]);

  // Teclado
  useEffect(() => {
    if (!activo) return;
    const mapa: Record<string, 'izq' | 'der' | 'salto'> = {
      ArrowLeft: 'izq', KeyA: 'izq', ArrowRight: 'der', KeyD: 'der', Space: 'salto', ArrowUp: 'salto', KeyW: 'salto',
    };
    const abajo = (e: KeyboardEvent) => {
      const k = mapa[e.code];
      if (!k) return;
      e.preventDefault();
      if (k === 'salto' && !ent.current.salto) ent.current.nuevo = true;
      ent.current[k] = true;
    };
    const arriba = (e: KeyboardEvent) => {
      const k = mapa[e.code];
      if (!k) return;
      ent.current[k] = false;
    };
    const perdido = () => (ent.current = { izq: false, der: false, salto: false, nuevo: false });
    window.addEventListener('keydown', abajo);
    window.addEventListener('keyup', arriba);
    window.addEventListener('blur', perdido);
    return () => {
      window.removeEventListener('keydown', abajo);
      window.removeEventListener('keyup', arriba);
      window.removeEventListener('blur', perdido);
    };
  }, [activo]);

  const apretar = (k: 'izq' | 'der' | 'salto') => (e: EventoPuntero<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    if (k === 'salto' && !ent.current.salto) ent.current.nuevo = true;
    ent.current[k] = true;
  };
  const soltar = (k: 'izq' | 'der' | 'salto') => () => {
    ent.current[k] = false;
  };
  const botones = (k: 'izq' | 'der' | 'salto') => ({
    onPointerDown: apretar(k),
    onPointerUp: soltar(k),
    onPointerCancel: soltar(k),
    onLostPointerCapture: soltar(k),
    disabled: partida !== 'jugando',
  });

  const guia =
    partida === 'fin' ? '¡Llegó con mamá!' : 'Flechas y espacio, o los botones. Mantén saltar para ir más alto';

  return (
    <Cabina
      tema="jardin"
      nombre="Mamá gallina"
      icono="polluelo"
      dia={dia}
      como="Un polluelo quiere llegar con su mamá. Muévelo con ◀ ▶ y salta con el botón (o flechas y espacio). Mantén apretado para saltar más alto. Si cae a una zanja vuelve al último puesto y pierde una vida."
      onEmpezar={empezar}
      enunciado={config.enunciado}
      sacudida={sacudir}
      hud={
        <>
          <Dato etiqueta="Semillas" valor={`${semillas}/${nivel.semillas.length}`} icono="girasol" />
          <Barra valor={avance} total={100} etiqueta="Camino hacia mamá" />
          <Dato etiqueta="Vidas" valor={vidas} icono="corazon" alerta={vidas <= 1} />
        </>
      }
    >
      <div ref={raiz} className={estilos.escena} data-partida={partida} style={{ '--k': escala } as CSSProperties}>
        <div className={estilos.marco}>
          <canvas
            ref={lienzo}
            className={estilos.lienzo}
            width={VISTA_W}
            height={VISTA_H}
            role="img"
            aria-label="Un polluelo atraviesa la granja hacia su mamá gallina, saltando zanjas y plataformas"
            onPointerDown={(e) => {
              e.preventDefault();
              if (partida === 'jugando') ent.current.nuevo = true;
              ent.current.salto = true;
            }}
            onPointerUp={() => (ent.current.salto = false)}
            onPointerCancel={() => (ent.current.salto = false)}
            onPointerLeave={() => (ent.current.salto = false)}
          />
          {mensaje.texto && partida !== 'perdido' && (
            <p key={mensaje.n} className={estilos.cartel} role="status">
              {mensaje.texto}
            </p>
          )}
          {partida === 'perdido' && (
            <div className={estilos.perdida}>
              <Sprite dibujo="polluelo" className={estilos.cuadro} />
              <p>¡El polluelo se cansó de caer!</p>
              <button type="button" className={estilos.otra} onClick={empezar}>
                Otra vez
              </button>
            </div>
          )}
        </div>

        <div className={estilos.mandos} role="group" aria-label="Controles">
          <div className={estilos.cruceta}>
            <button type="button" className={`${estilos.mando} ${estilos.izq}`} aria-label="Izquierda" {...botones('izq')}>
              <i aria-hidden="true" />
            </button>
            <button type="button" className={`${estilos.mando} ${estilos.der}`} aria-label="Derecha" {...botones('der')}>
              <i aria-hidden="true" />
            </button>
          </div>
          <button type="button" className={`${estilos.mando} ${estilos.saltar}`} aria-label="Saltar" {...botones('salto')}>
            Saltar
          </button>
        </div>

        <p className={estilos.guia} role="status" aria-live="polite">
          {guia}
        </p>
      </div>
      <Aviso texto={avisoRed} onReintentar={reintentar} />
    </Cabina>
  );
}
