import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { PALETA } from '../../sprites/paleta';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, useEnvio } from '../comun';
import estilos from './RascaGana.module.css';

type Config = { enunciado: string; texto: string; sprite?: string };

const COLS = 48;
const FILAS = 28;
const META = 0.55;
const PINCEL = 2;

/** Letras de 3x5 para escribir "RASPA" en la capa (sin depender de fuentes). */
const LETRAS: Record<string, string[]> = {
  R: ['110', '101', '110', '101', '101'],
  A: ['010', '101', '111', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  P: ['110', '101', '110', '100', '100'],
};

/** Tarjeta para raspar con el dedo: una moneda raspa en cuadritos y saltan virutas. */
export default function RascaGana({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const zona = useRef<HTMLDivElement>(null);
  const raspadas = useRef(new Set<number>());
  const [porcentaje, setPorcentaje] = useState(0);
  const [revelado, setRevelado] = useState(false);
  const [moneda, setMoneda] = useState<{ x: number; y: number } | null>(null);
  const { aviso, enviar, reintentar } = useEnvio();
  const { efectos, lanzar } = useEfectos();
  const ultimoSonido = useRef(0);
  const ultimaViruta = useRef(0);

  // Capa para raspar: cuadros de caramelo, estrellitas y la palabra RASPA.
  function pintarCapa() {
    const ctx = lienzo.current?.getContext('2d');
    if (!ctx) return;
    for (let y = 0; y < FILAS; y++) {
      for (let x = 0; x < COLS; x++) {
        ctx.fillStyle = ((x >> 1) + (y >> 1)) % 2 === 0 ? PALETA.K : PALETA.O;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = PALETA.Y;
    for (const [x, y] of [[5, 5], [42, 4], [24, 23], [9, 22], [40, 22], [30, 5]]) {
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    }
    const palabra = 'RASPA';
    const ancho = palabra.length * 4 - 1;
    const x0 = Math.floor((COLS - ancho) / 2);
    const y0 = Math.floor((FILAS - 5) / 2);
    [...palabra].forEach((l, k) =>
      LETRAS[l].forEach((fila, y) =>
        [...fila].forEach((b, x) => {
          if (b !== '1') return;
          ctx.fillStyle = PALETA.M;
          ctx.fillRect(x0 + k * 4 + x + 1, y0 + y + 1, 1, 1);
          ctx.fillStyle = PALETA.W;
          ctx.fillRect(x0 + k * 4 + x, y0 + y, 1, 1);
        }),
      ),
    );
  }

  // El lienzo existe recién cuando empieza el juego (después de la pantalla de título).
  const [listo, setListo] = useState(false);
  useEffect(() => {
    if (listo) pintarCapa();
  }, [listo]);

  // Al revelar: lo que queda de la capa se deshace en píxeles.
  useEffect(() => {
    if (!revelado) return;
    tocar('nivel');
    const ctx = lienzo.current?.getContext('2d');
    const restantes = Array.from({ length: COLS * FILAS }, (_, i) => i).filter((i) => !raspadas.current.has(i));
    for (let i = restantes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [restantes[i], restantes[j]] = [restantes[j], restantes[i]];
    }
    let id = 0;
    const porCuadro = Math.ceil(restantes.length / 24);
    const disolver = () => {
      for (const i of restantes.splice(0, porCuadro)) ctx?.clearRect(i % COLS, Math.floor(i / COLS), 1, 1);
      if (restantes.length) id = requestAnimationFrame(disolver);
    };
    id = requestAnimationFrame(disolver);
    const t = window.setTimeout(() => void enviar(() => enviarPuntaje(1)), 1600);
    return () => {
      cancelAnimationFrame(id);
      window.clearTimeout(t);
    };
  }, [revelado, enviar, enviarPuntaje]);

  function raspar(e: PointerEvent<HTMLCanvasElement>) {
    const c = lienzo.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const r = c.getBoundingClientRect();
    const zr = zona.current?.getBoundingClientRect();
    if (zr) setMoneda({ x: e.clientX - zr.left, y: e.clientY - zr.top });
    if (revelado || (e.pointerType === 'mouse' && e.buttons === 0)) return;
    const cx = Math.floor(((e.clientX - r.left) / r.width) * COLS);
    const cy = Math.floor(((e.clientY - r.top) / r.height) * FILAS);
    let nuevas = 0;
    for (let dy = -PINCEL; dy <= PINCEL; dy++) {
      for (let dx = -PINCEL; dx <= PINCEL; dx++) {
        if (dx * dx + dy * dy > PINCEL * PINCEL + 1) continue;
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= COLS || y >= FILAS) continue;
        const k = y * COLS + x;
        if (raspadas.current.has(k)) continue;
        ctx.clearRect(x, y, 1, 1);
        raspadas.current.add(k);
        nuevas++;
      }
    }
    if (!nuevas) return;
    const ahora = performance.now();
    if (ahora - ultimoSonido.current > 70) {
      tocar('raspar');
      ultimoSonido.current = ahora;
    }
    if (zr && ahora - ultimaViruta.current > 90) {
      ultimaViruta.current = ahora;
      lanzar(e.clientX - zr.left, e.clientY - zr.top, { cantidad: 4, color: 'var(--caramelo)' });
    }
    const p = raspadas.current.size / (COLS * FILAS);
    setPorcentaje(Math.min(100, Math.round((p / META) * 100)));
    if (p >= META) setRevelado(true);
  }

  return (
    <Cabina
      tema="raspadita"
      nombre="Raspa y gana"
      icono="vale"
      dia={dia}
      como="Raspa la tarjeta con el dedo hasta descubrir el premio."
      onEmpezar={() => setListo(true)}
      enunciado={config.enunciado}
      hud={
        <>
          <Dato etiqueta="Raspado" valor={`${porcentaje}%`} />
          <Barra valor={porcentaje} total={100} etiqueta="Cuánto falta raspar" />
        </>
      }
    >
      <div className={estilos.boleto}>
        <div className={estilos.cabecera}>
          <span className={estilos.marca}>Raspa y gana</span>
          <span className={estilos.serie}>Nº {String(dia).padStart(4, '0')}</span>
        </div>
        <div
          ref={zona}
          className={`${estilos.tarjeta} ${revelado ? estilos.revelada : ''}`}
          onPointerLeave={() => setMoneda(null)}
        >
          <div className={estilos.premio}>
            {revelado && <span className={estilos.rayos} aria-hidden="true" />}
            <Sprite dibujo={config.sprite ?? 'estrella'} className={estilos.sprite} />
            <p>{config.texto || 'TODO: escribe el premio'}</p>
          </div>
          <canvas
            ref={lienzo}
            width={COLS}
            height={FILAS}
            className={estilos.capa}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              raspar(e);
            }}
            onPointerMove={raspar}
            onPointerUp={(e) => e.pointerType !== 'mouse' && setMoneda(null)}
            aria-label="Capa para raspar"
          />
          {moneda && !revelado && (
            <span className={estilos.moneda} style={{ left: moneda.x, top: moneda.y }} aria-hidden="true" />
          )}
          <CapaEfectos efectos={efectos} />
        </div>
        <p className={estilos.letraChica}>Válido solo para ti. No se aceptan devoluciones.</p>
      </div>
      <Aviso texto={aviso} onReintentar={reintentar} />
    </Cabina>
  );
}
