import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { PALETA, type Dibujo } from '../../sprites/paleta';
import { cajaChica, corazonChico, estrellaChica } from '../../sprites/dibujos/iconos';
import { tocar } from '../../hooks/useSonido';
import { aleatorio, Aviso, Enunciado, useEnvio } from '../comun';
import comun from '../comun.module.css';
import estilos from './Laberinto.module.css';

type Config = { enunciado: string; ancho?: number; alto?: number; semilla?: number; meta?: 'corazon' | 'caja' };

const T = 8; // píxeles por baldosa

/** Laberinto perfecto con "backtracking": devuelve una grilla de muros (true = pared). */
function generar(ancho: number, alto: number, semilla: number): boolean[][] {
  const W = ancho * 2 + 1;
  const H = alto * 2 + 1;
  const g = Array.from({ length: H }, () => Array<boolean>(W).fill(true));
  const azar = aleatorio(semilla);
  const pila: [number, number][] = [[0, 0]];
  const visto = new Set(['0,0']);
  g[1][1] = false;
  while (pila.length) {
    const [cx, cy] = pila[pila.length - 1];
    const vecinos = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][])
      .map(([dx, dy]) => [cx + dx, cy + dy, dx, dy] as const)
      .filter(([x, y]) => x >= 0 && y >= 0 && x < ancho && y < alto && !visto.has(`${x},${y}`));
    if (!vecinos.length) {
      pila.pop();
      continue;
    }
    const [nx, ny, dx, dy] = vecinos[Math.floor(azar() * vecinos.length)];
    g[cy * 2 + 1 + dy][cx * 2 + 1 + dx] = false;
    g[ny * 2 + 1][nx * 2 + 1] = false;
    visto.add(`${nx},${ny}`);
    pila.push([nx, ny]);
  }
  return g;
}

function pintar(ctx: CanvasRenderingContext2D, d: Dibujo, x0: number, y0: number) {
  d.forEach((fila, y) => {
    for (let x = 0; x < fila.length; x++) {
      const c = PALETA[fila[x]];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x0 + x, y0 + y, 1, 1);
    }
  });
}

/** Desliza, usa la cruceta o las flechas. Avanza hasta el próximo cruce. */
export default function Laberinto({ config, enviarPuntaje }: PropsJuego<Config>) {
  const ancho = config.ancho ?? 9;
  const alto = config.alto ?? 9;
  const muros = useMemo(() => generar(ancho, alto, config.semilla ?? 7), [ancho, alto, config.semilla]);
  const W = muros[0].length;
  const H = muros.length;
  const meta = useMemo(() => ({ x: W - 2, y: H - 2 }), [W, H]);
  const [pos, setPos] = useState({ x: 1, y: 1 });
  const [pasos, setPasos] = useState(0);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const toque = useRef<{ x: number; y: number } | null>(null);
  const enviado = useRef(false);
  const { aviso, enviar } = useEnvio();
  const llego = pos.x === meta.x && pos.y === meta.y;

  useEffect(() => {
    const ctx = lienzo.current?.getContext('2d');
    if (!ctx) return;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (muros[y][x]) {
          ctx.fillStyle = PALETA.H;
          ctx.fillRect(x * T, y * T, T, T);
          ctx.fillStyle = PALETA.N;
          ctx.fillRect(x * T, y * T + T - 2, T, 2);
          ctx.fillStyle = PALETA.E;
          if ((x + y) % 3 === 0) ctx.fillRect(x * T + 2, y * T + 2, 1, 1);
          ctx.fillStyle = PALETA.R;
          if ((x * 7 + y * 3) % 11 === 0) ctx.fillRect(x * T + 5, y * T + 3, 1, 1);
        } else {
          ctx.fillStyle = PALETA.A;
          ctx.fillRect(x * T, y * T, T, T);
        }
      }
    }
    pintar(ctx, config.meta === 'caja' ? cajaChica : corazonChico, meta.x * T, meta.y * T);
    pintar(ctx, estrellaChica, pos.x * T, pos.y * T);
  }, [muros, W, H, pos, meta, config.meta]);

  useEffect(() => {
    if (!llego || enviado.current) return;
    enviado.current = true;
    tocar('exito');
    void enviar(() => enviarPuntaje(1)).then((r) => {
      if (!r || r.error) enviado.current = false;
    });
  }, [llego, enviar, enviarPuntaje]);

  const libre = useCallback((x: number, y: number) => y >= 0 && y < H && x >= 0 && x < W && !muros[y][x], [muros, W, H]);

  const posActual = useRef(pos);
  posActual.current = pos;

  const mover = useCallback(
    (dx: number, dy: number) => {
      if (llego) return;
      let { x, y } = posActual.current;
      let n = 0;
      // Avanza mientras el pasillo siga recto y sin desvíos (se detiene en cada cruce).
      while (libre(x + dx, y + dy)) {
        x += dx;
        y += dy;
        n++;
        if (x === meta.x && y === meta.y) break;
        const lados = dx !== 0 ? libre(x, y - 1) || libre(x, y + 1) : libre(x - 1, y) || libre(x + 1, y);
        if (lados && n % 2 === 0) break;
      }
      if (!n) return;
      tocar('paso');
      posActual.current = { x, y };
      setPos({ x, y });
      setPasos((s) => s + 1);
    },
    [libre, llego, meta],
  );

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const d: Record<string, [number, number]> = {
        ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
        w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
      };
      const m = d[e.key];
      if (m) {
        e.preventDefault();
        mover(...m);
      }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [mover]);

  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      <p className={comun.marcador}>
        <span>Movidas {pasos}</span>
        <span>{llego ? '¡Llegaste!' : ' '}</span>
      </p>
      <div className={estilos.zona}>
        <canvas
          ref={lienzo}
          width={W * T}
          height={H * T}
          className={`${comun.lienzo} ${estilos.mapa}`}
          onPointerDown={(e) => (toque.current = { x: e.clientX, y: e.clientY })}
          onPointerUp={(e) => {
            if (!toque.current) return;
            const dx = e.clientX - toque.current.x;
            const dy = e.clientY - toque.current.y;
            toque.current = null;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
            if (Math.abs(dx) > Math.abs(dy)) mover(Math.sign(dx), 0);
            else mover(0, Math.sign(dy));
          }}
          aria-label="Laberinto: desliza o usa las flechas"
        />
        <div className={estilos.cruceta} aria-label="Cruceta">
          <button type="button" className={estilos.arriba} onClick={() => mover(0, -1)} aria-label="Arriba">▲</button>
          <button type="button" className={estilos.izq} onClick={() => mover(-1, 0)} aria-label="Izquierda">◀</button>
          <button type="button" className={estilos.der} onClick={() => mover(1, 0)} aria-label="Derecha">▶</button>
          <button type="button" className={estilos.abajo} onClick={() => mover(0, 1)} aria-label="Abajo">▼</button>
        </div>
      </div>
      <Aviso texto={aviso} />
    </div>
  );
}
