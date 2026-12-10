import { useEffect, useRef, useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../../sprites/Sprite';
import { PALETA, type Dibujo } from '../../sprites/paleta';
import { spritePorNombre } from '../../sprites/dibujos';
import { canasta, luna } from '../../sprites/dibujos/iconos';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { por } from '../ambientes';
import { Aviso, useEnvio, useJuego } from '../comun';
import estilos from './AtrapaDulces.module.css';

/**
 * meta la agrega el servidor (es puntaje_min). duracion: nombre antiguo de duracion_seg.
 * aviso: advertencia que se ve antes de jugar y sobre el lienzo (qué no debe atrapar).
 */
type Config = {
  enunciado: string;
  duracion_seg?: number;
  duracion?: number;
  meta?: number;
  velocidad?: number;
  dulces?: string[];
  aviso?: string;
};

const ANCHO = 160;
const ALTO = 220;
const SUELO = ALTO - 12;
const DULCES = ['bombon', 'gomitas', 'chocolate', 'corazon', 'jugo'];

type Cosa = { x: number; y: number; v: number; fase: number; sprite: string; tipo: 'dulce' | 'gota' | 'estrella' };
type Particula = { x: number; y: number; vx: number; vy: number; vida: number; color: string };
type Estrella = { x: number; y: number; capa: number };

/** Pinta un sprite una vez en un canvas chico para dibujarlo rápido después. */
function preparar(d: Dibujo): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = d[0].length;
  c.height = d.length;
  const ctx = c.getContext('2d')!;
  d.forEach((fila, y) => {
    for (let x = 0; x < fila.length; x++) {
      const color = PALETA[fila[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

/** Fondo fijo: cielo en bandas, luna y colinas. Se pinta una sola vez. */
function pintarFondo(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ANCHO;
  c.height = ALTO;
  const ctx = c.getContext('2d')!;
  const bandas: [number, string][] = [
    [0, '#0d0b1a'],
    [60, '#19173a'],
    [120, '#1f2a4d'],
    [165, '#2e2558'],
  ];
  bandas.forEach(([y, color]) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, y, ANCHO, ALTO - y);
  });
  ctx.drawImage(preparar(luna), 118, 14);
  // colinas en escalones
  const colina = (base: number, alto: number, desfase: number, color: string) => {
    ctx.fillStyle = color;
    for (let x = 0; x < ANCHO; x += 4) {
      const h = Math.round((Math.sin((x + desfase) / 22) * 0.5 + 0.5) * alto);
      ctx.fillRect(x, base - h, 4, ALTO - base + h);
    }
  };
  colina(SUELO - 14, 14, 0, '#2e2558');
  colina(SUELO - 4, 10, 40, PALETA.A);
  ctx.fillStyle = PALETA.H;
  ctx.fillRect(0, SUELO, ANCHO, ALTO - SUELO);
  ctx.fillStyle = PALETA.N;
  ctx.fillRect(0, SUELO + 4, ANCHO, ALTO - SUELO - 4);
  ctx.fillStyle = '#4f7a3a';
  for (let x = 0; x < ANCHO; x += 6) ctx.fillRect(x + ((x / 6) % 2) * 2, SUELO - 2, 2, 2);
  return c;
}

/** Mueve la canasta con el dedo o las flechas. Los dulces suman; las gotas restan. */
export default function AtrapaDulces({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const duracion = config.duracion_seg ?? config.duracion ?? 30;
  const meta = config.meta ?? 15;
  const velocidad = config.velocidad ?? 1;
  const { dificultad } = useJuego();
  // Fácil: caen más lento y casi sin gotas; difícil: rápido y con más gotas.
  const caida = por(dificultad, [0.85, 1, 1.2]);
  const gotas = por(dificultad, [0.5, 1, 1.5]);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [fase, setFase] = useState<'cuenta' | 'jugando' | 'fin'>('cuenta');
  const [cuenta, setCuenta] = useState(3);
  const [partida, setPartida] = useState(0);
  const [puntos, setPuntos] = useState(0);
  const [racha, setRacha] = useState(0);
  const [tiempo, setTiempo] = useState(duracion);
  const [empezo, setEmpezo] = useState(false);
  const { aviso, enviar, reintentar } = useEnvio();
  const { efectos, lanzar } = useEfectos();
  const objetivo = useRef(ANCHO / 2 - 12);
  const teclas = useRef({ izq: false, der: false });
  const alTerminar = useRef((pts: number) => void enviar(() => enviarPuntaje(pts)));
  alTerminar.current = (pts: number) => void enviar(() => enviarPuntaje(pts));
  const efecto = useRef(lanzar);
  efecto.current = lanzar;

  // 3, 2, 1, ¡Ya!
  useEffect(() => {
    if (!empezo || fase !== 'cuenta') return;
    if (cuenta === 0) {
      tocar('arranque');
      const t = window.setTimeout(() => setFase('jugando'), 450);
      return () => window.clearTimeout(t);
    }
    tocar('cuenta');
    const t = window.setTimeout(() => setCuenta((c) => c - 1), 650);
    return () => window.clearTimeout(t);
  }, [empezo, fase, cuenta]);

  // Dibuja el escenario quieto mientras se cuenta.
  useEffect(() => {
    const ctx = lienzo.current?.getContext('2d');
    if (!ctx || fase === 'jugando') return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(pintarFondo(), 0, 0);
    ctx.drawImage(preparar(canasta), Math.round(objetivo.current), SUELO - 10);
  }, [fase, empezo]);

  useEffect(() => {
    if (fase !== 'jugando') return;
    const ctx = lienzo.current?.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    const lista = config.dulces?.length ? config.dulces : DULCES;
    const imagenes: Record<string, HTMLCanvasElement> = {};
    for (const n of [...lista, 'gota', 'estrella']) imagenes[n] = preparar(spritePorNombre(n));
    const imgCanasta = preparar(canasta);
    const fondo = pintarFondo();
    const estrellas: Estrella[] = Array.from({ length: 34 }, (_, i) => ({
      x: (i * 47) % ANCHO,
      y: (i * 83) % (SUELO - 30),
      capa: 1 + (i % 3),
    }));

    let cosas: Cosa[] = [];
    let particulas: Particula[] = [];
    let ultimo = performance.now();
    const inicio = ultimo;
    let proximo = 0.3;
    let pts = 0;
    let combo = 0;
    let temblor = 0;
    let aplastar = 0;
    let x = objetivo.current;
    let ultimoSegundo = duracion;
    let id = 0;

    const escalaDom = () => (lienzo.current?.getBoundingClientRect().width ?? ANCHO) / ANCHO;

    function estallar(px: number, py: number, color: string, n = 8) {
      for (let k = 0; k < n; k++) {
        const a = (Math.PI * 2 * k) / n + Math.random() * 0.5;
        const v = 30 + Math.random() * 40;
        particulas.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, vida: 0.5 + Math.random() * 0.3, color });
      }
    }

    function cuadro(ahora: number) {
      const dt = Math.min(0.05, (ahora - ultimo) / 1000);
      ultimo = ahora;
      const transcurrido = (ahora - inicio) / 1000;
      const restante = Math.max(0, duracion - transcurrido);
      const avance = transcurrido / duracion;

      // Canasta: el teclado mueve el objetivo; la canasta lo sigue con inercia.
      if (teclas.current.izq) objetivo.current -= 150 * dt;
      if (teclas.current.der) objetivo.current += 150 * dt;
      objetivo.current = Math.max(0, Math.min(ANCHO - 24, objetivo.current));
      x += (objetivo.current - x) * Math.min(1, dt * 16);

      // Aparecen cosas: cada vez más seguido.
      proximo -= dt;
      if (proximo <= 0) {
        const r = Math.random();
        const tipo: Cosa['tipo'] = r < 0.06 ? 'estrella' : r < 0.06 + (0.18 + avance * 0.1) * gotas ? 'gota' : 'dulce';
        cosas.push({
          x: 4 + Math.floor(Math.random() * (ANCHO - 24)),
          y: -16,
          v: (40 + Math.random() * 28) * velocidad * caida * (1 + avance * 0.6) * (tipo === 'estrella' ? 1.35 : 1),
          fase: Math.random() * 6,
          sprite: tipo === 'dulce' ? lista[Math.floor(Math.random() * lista.length)] : tipo,
          tipo,
        });
        proximo = (0.6 - avance * 0.22 + Math.random() * 0.35) / velocidad;
      }

      // Caen, se atrapan o se pierden.
      const cy = SUELO - 10;
      cosas = cosas.filter((c) => {
        c.y += c.v * dt;
        c.fase += dt * 4;
        const alto = c.tipo === 'gota' ? 8 : 16;
        const cx = c.x + Math.sin(c.fase) * (c.tipo === 'estrella' ? 6 : 1.5);
        const tocaCanasta = c.y + alto >= cy && c.y + alto <= cy + 8 && cx + 13 > x && cx + 3 < x + 24;
        if (tocaCanasta) {
          const e = escalaDom();
          if (c.tipo === 'gota') {
            pts = Math.max(0, pts - 2);
            combo = 0;
            temblor = 0.25;
            tocar('golpe');
            estallar(cx + 8, cy, PALETA.C, 10);
            efecto.current((cx + 8) * e, cy * e, { texto: '-2', color: 'var(--azul-claro)', cantidad: 0 });
          } else {
            combo++;
            const extra = c.tipo === 'estrella' ? 3 : combo % 5 === 0 ? 2 : 1;
            pts += extra;
            aplastar = 0.12;
            tocar(c.tipo === 'estrella' ? 'bonus' : combo % 5 === 0 ? 'combo' : 'moneda');
            estallar(cx + 8, cy, c.tipo === 'estrella' ? PALETA.Y : PALETA.W, c.tipo === 'estrella' ? 16 : 8);
            efecto.current((cx + 8) * e, cy * e, {
              texto: c.tipo === 'estrella' ? '+3' : combo % 5 === 0 ? `Racha +2` : '+1',
              color: c.tipo === 'estrella' ? 'var(--girasol)' : 'var(--hueso)',
              cantidad: 0,
            });
          }
          setPuntos(pts);
          setRacha(combo);
          return false;
        }
        if (c.y >= SUELO - alto + 4) {
          if (c.tipo === 'dulce') {
            combo = 0;
            setRacha(0);
            estallar(cx + 8, SUELO, PALETA.K, 5);
          }
          return false;
        }
        return true;
      });

      // Partículas
      particulas = particulas.filter((p) => {
        p.vida -= dt;
        p.vy += 160 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        return p.vida > 0;
      });

      // Dibujo
      const dx = temblor > 0 ? Math.round((Math.random() - 0.5) * 6) : 0;
      const dy = temblor > 0 ? Math.round((Math.random() - 0.5) * 4) : 0;
      temblor = Math.max(0, temblor - dt);
      aplastar = Math.max(0, aplastar - dt);
      const c2 = ctx!;
      c2.save();
      c2.translate(dx, dy);
      c2.drawImage(fondo, 0, 0);
      for (const s of estrellas) {
        s.y += s.capa * 4 * dt;
        if (s.y > SUELO - 30) s.y = 0;
        const brillo = Math.sin(ahora / 300 + s.x) > 0.6;
        c2.fillStyle = brillo ? PALETA.W : s.capa === 3 ? PALETA.C : PALETA.B;
        c2.fillRect(Math.round(s.x), Math.round(s.y), 1, 1);
      }
      for (const c of cosas) {
        const cx = c.x + Math.sin(c.fase) * (c.tipo === 'estrella' ? 6 : 1.5);
        if (c.tipo === 'estrella') {
          c2.fillStyle = 'rgba(244,196,48,0.25)';
          c2.fillRect(Math.round(cx) - 2, Math.round(c.y) - 2, 20, 20);
        }
        c2.drawImage(imagenes[c.sprite], Math.round(cx), Math.round(c.y));
      }
      // canasta con aplastón al atrapar
      const sq = aplastar > 0 ? 1 : 0;
      c2.drawImage(imgCanasta, Math.round(x) - sq, cy + sq * 2, 24 + sq * 2, 10 - sq * 2);
      for (const p of particulas) {
        c2.fillStyle = p.color;
        const t = p.vida > 0.25 ? 2 : 1;
        c2.fillRect(Math.round(p.x), Math.round(p.y), t, t);
      }
      // últimos segundos: borde rojo que late
      if (restante <= 5 && Math.floor(restante * 4) % 2 === 0) {
        c2.fillStyle = PALETA.R;
        c2.fillRect(0, 0, ANCHO, 2);
        c2.fillRect(0, ALTO - 2, ANCHO, 2);
        c2.fillRect(0, 0, 2, ALTO);
        c2.fillRect(ANCHO - 2, 0, 2, ALTO);
      }
      c2.restore();

      const seg = Math.ceil(restante);
      if (seg !== ultimoSegundo) {
        ultimoSegundo = seg;
        setTiempo(seg);
        if (seg <= 5 && seg > 0) tocar('tic');
      }
      if (restante <= 0) {
        tocar(pts >= meta ? 'nivel' : 'error');
        setFase('fin');
        alTerminar.current(pts);
        return;
      }
      id = requestAnimationFrame(cuadro);
    }
    id = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(id);
  }, [fase, duracion, velocidad, caida, gotas, meta, config.dulces, partida]);

  useEffect(() => {
    const abajo = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') teclas.current.izq = true;
      if (e.key === 'ArrowRight') teclas.current.der = true;
    };
    const arriba = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') teclas.current.izq = false;
      if (e.key === 'ArrowRight') teclas.current.der = false;
    };
    window.addEventListener('keydown', abajo);
    window.addEventListener('keyup', arriba);
    return () => {
      window.removeEventListener('keydown', abajo);
      window.removeEventListener('keyup', arriba);
    };
  }, []);

  function moverA(clientX: number) {
    const r = lienzo.current?.getBoundingClientRect();
    if (!r) return;
    objetivo.current = Math.max(0, Math.min(ANCHO - 24, ((clientX - r.left) / r.width) * ANCHO - 12));
  }

  function otraVez() {
    tocar('abrir');
    setPuntos(0);
    setRacha(0);
    setTiempo(duracion);
    setCuenta(3);
    setPartida((p) => p + 1);
    setFase('cuenta');
  }

  const gano = puntos >= meta;

  return (
    <Cabina
      tema="dulceria"
      nombre="Lluvia de dulces"
      icono="gomitas"
      dia={dia}
      como={`Desliza el dedo para mover la canasta. Los dulces suman, las gotas restan y la estrella vale 3.${config.aviso ? ` ${config.aviso}` : ''}`}
      onEmpezar={() => setEmpezo(true)}
      enunciado={config.enunciado}
      hud={
        <>
          <Dato etiqueta="Dulces" valor={`${puntos}/${meta}`} />
          <Barra valor={puntos} total={meta} etiqueta="Dulces atrapados" />
          <Dato etiqueta="Racha" valor={racha} />
          <Dato etiqueta="Tiempo" valor={`${tiempo}s`} alerta={tiempo <= 5 && fase === 'jugando'} />
        </>
      }
    >
      {config.aviso && (
        <p className={estilos.advertencia} role="note">
          <Sprite dibujo="gota" className={estilos.iconoAviso} />
          <span>{config.aviso}</span>
        </p>
      )}
      <div className={estilos.marco}>
        <canvas
          ref={lienzo}
          width={ANCHO}
          height={ALTO}
          className={estilos.lienzo}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            moverA(e.clientX);
          }}
          onPointerMove={(e) => moverA(e.clientX)}
          aria-label="Juego: mueve la canasta para atrapar dulces"
        />
        <CapaEfectos efectos={efectos} />
        {fase === 'cuenta' && empezo && (
          <div className={estilos.capa}>
            <span key={cuenta} className={estilos.cuenta}>
              {cuenta > 0 ? cuenta : '¡Ya!'}
            </span>
          </div>
        )}
        {fase === 'fin' && (
          <div className={`${estilos.capa} ${estilos.velo}`}>
            <p className={estilos.tituloFin}>{gano ? '¡Canasta llena!' : 'Se acabó el tiempo'}</p>
            <p className={estilos.resultado}>
              <b>{puntos}</b> de {meta}
            </p>
            {!gano && (
              <BotonPixel onClick={otraVez} sonido={false}>
                Otra vez
              </BotonPixel>
            )}
          </div>
        )}
      </div>
      <Aviso texto={aviso} onReintentar={reintentar} />
    </Cabina>
  );
}
