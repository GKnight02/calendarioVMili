import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { PALETA } from '../../sprites/paleta';
import { tocar } from '../../hooks/useSonido';
import { Aviso, Enunciado, useEnvio } from '../comun';
import estilos from './RascaGana.module.css';

type Config = { enunciado: string; texto: string; sprite?: string };

const COLS = 30;
const FILAS = 18;
const META = 0.6;

/** Tarjeta para raspar con el dedo: se borra en cuadritos grandes. */
export default function RascaGana({ config, enviarPuntaje }: PropsJuego<Config>) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const raspadas = useRef(new Set<number>());
  const [revelado, setRevelado] = useState(false);
  const { aviso, enviar } = useEnvio();
  const ultimoSonido = useRef(0);

  useEffect(() => {
    const ctx = lienzo.current?.getContext('2d');
    if (!ctx) return;
    // Capa para raspar: caramelo con un patrón de cuadros y estrellitas
    for (let y = 0; y < FILAS; y++) {
      for (let x = 0; x < COLS; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? PALETA.K : PALETA.O;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = PALETA.Y;
    for (const [x, y] of [[4, 4], [24, 3], [14, 13], [7, 14], [26, 14], [18, 6]]) {
      ctx.fillRect(x, y, 1, 1);
      ctx.fillRect(x - 1, y, 3, 1);
      ctx.fillRect(x, y - 1, 1, 3);
    }
  }, []);

  useEffect(() => {
    if (!revelado) return;
    tocar('exito');
    const t = window.setTimeout(() => void enviar(() => enviarPuntaje(1)), 600);
    return () => window.clearTimeout(t);
  }, [revelado, enviar, enviarPuntaje]);

  function raspar(e: PointerEvent<HTMLCanvasElement>) {
    if (revelado || (e.pointerType === 'mouse' && e.buttons === 0)) return;
    const c = lienzo.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const r = c.getBoundingClientRect();
    const cx = Math.floor(((e.clientX - r.left) / r.width) * COLS);
    const cy = Math.floor(((e.clientY - r.top) / r.height) * FILAS);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= COLS || y >= FILAS) continue;
        ctx.clearRect(x, y, 1, 1);
        raspadas.current.add(y * COLS + x);
      }
    }
    const ahora = performance.now();
    if (ahora - ultimoSonido.current > 90) {
      tocar('letra');
      ultimoSonido.current = ahora;
    }
    if (raspadas.current.size / (COLS * FILAS) >= META) setRevelado(true);
  }

  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      <div className={estilos.tarjeta}>
        <div className={estilos.premio}>
          <Sprite dibujo={config.sprite ?? 'estrella'} />
          <p>{config.texto}</p>
        </div>
        <canvas
          ref={lienzo}
          width={COLS}
          height={FILAS}
          className={`${estilos.capa} ${revelado ? estilos.fuera : ''}`}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            raspar(e);
          }}
          onPointerMove={raspar}
          aria-label="Capa para raspar"
        />
      </div>
      <Aviso texto={aviso} />
    </div>
  );
}
