import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { PALETA, type Dibujo } from '../../sprites/paleta';
import { cajaChica, corazonChico, estrellaChica } from '../../sprites/dibujos/iconos';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { aleatorio, Aviso, useEnvio } from '../comun';
import estilos from './Laberinto.module.css';

/** niebla: solo se ve alrededor de la estrella (por defecto sí). */
type Config = { enunciado: string; ancho?: number; alto?: number; semilla?: number; meta?: 'corazon' | 'caja'; niebla?: boolean };

const T = 8; // píxeles por baldosa
const RADIO = 3.2; // baldosas iluminadas alrededor de la estrella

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

/** Setos y caminos: se pintan una vez y se reusan en cada cuadro. */
function pintarMapa(muros: boolean[][]): HTMLCanvasElement {
  const H = muros.length;
  const W = muros[0].length;
  const c = document.createElement('canvas');
  c.width = W * T;
  c.height = H * T;
  const ctx = c.getContext('2d')!;
  const azar = aleatorio(W * 31 + H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = x * T;
      const py = y * T;
      if (muros[y][x]) {
        const frente = y + 1 < H && !muros[y + 1][x];
        ctx.fillStyle = PALETA.H;
        ctx.fillRect(px, py, T, T);
        // brotes claros en la copa del seto
        ctx.fillStyle = PALETA.N;
        if (azar() > 0.45) ctx.fillRect(px + 1 + Math.floor(azar() * 5), py + 2 + Math.floor(azar() * 3), 1, 1);
        if (frente) {
          // cara frontal del seto: más oscura, con una raya de tierra
          ctx.fillStyle = PALETA.A;
          ctx.fillRect(px, py + T - 3, T, 2);
          ctx.fillStyle = PALETA.N;
          ctx.fillRect(px, py + T - 1, T, 1);
        }
        if (azar() > 0.86) {
          ctx.fillStyle = azar() > 0.5 ? PALETA.R : PALETA.Y;
          ctx.fillRect(px + 2 + Math.floor(azar() * 4), py + 2, 1, 1);
        }
      } else {
        ctx.fillStyle = PALETA.A;
        ctx.fillRect(px, py, T, T);
        // piedritas del camino
        ctx.fillStyle = PALETA.N;
        if (azar() > 0.5) ctx.fillRect(px + Math.floor(azar() * 6), py + Math.floor(azar() * 6), 2, 1);
        // sombra del seto de arriba
        if (y > 0 && muros[y - 1][x]) {
          ctx.fillStyle = PALETA.N;
          ctx.fillRect(px, py, T, 1);
        }
      }
    }
  }
  return c;
}

/** Desliza, usa la cruceta o las flechas. Avanza hasta el próximo cruce. */
export default function Laberinto({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const ancho = Math.min(14, Math.max(3, config.ancho ?? 9));
  const alto = Math.min(14, Math.max(3, config.alto ?? 9));
  const niebla = config.niebla !== false;
  const muros = useMemo(() => generar(ancho, alto, config.semilla ?? 7), [ancho, alto, config.semilla]);
  const W = muros[0].length;
  const H = muros.length;
  const meta = useMemo(() => ({ x: W - 2, y: H - 2 }), [W, H]);
  const [pasos, setPasos] = useState(0);
  const [llego, setLlego] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [jugando, setJugando] = useState(false);
  const [tecla, setTecla] = useState<string | null>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const toque = useRef<{ x: number; y: number } | null>(null);
  const pos = useRef({ x: 1, y: 1 });
  const dibujo = useRef({ x: 1, y: 1 });
  const vistas = useRef(new Set<string>());
  const huellas = useRef(new Set<string>(['1,1']));
  const enviado = useRef(false);
  const { aviso, enviar } = useEnvio();

  useEffect(() => {
    if (!jugando || llego) return;
    const t = window.setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [jugando, llego]);

  // Bucle de dibujo: la estrella se desliza, la luz la sigue, las luciérnagas vuelan.
  useEffect(() => {
    if (!jugando) return;
    const ctx = lienzo.current?.getContext('2d');
    if (!ctx) return;
    const mapa = pintarMapa(muros);
    const luciernagas = Array.from({ length: 6 }, (_, i) => ({ x: ((i * 7) % W) * T, y: ((i * 5) % H) * T, f: i }));
    let id = 0;
    let ultimo = performance.now();
    const cuadro = (ahora: number) => {
      const dt = Math.min(0.05, (ahora - ultimo) / 1000);
      ultimo = ahora;
      const d = dibujo.current;
      const p = pos.current;
      d.x += (p.x - d.x) * Math.min(1, dt * 14);
      d.y += (p.y - d.y) * Math.min(1, dt * 14);
      if (Math.abs(p.x - d.x) < 0.02) d.x = p.x;
      if (Math.abs(p.y - d.y) < 0.02) d.y = p.y;

      ctx.drawImage(mapa, 0, 0);
      // huellas
      ctx.fillStyle = PALETA.B;
      huellas.current.forEach((k) => {
        const [hx, hy] = k.split(',').map(Number);
        ctx.fillRect(hx * T + 2, hy * T + 3, 1, 1);
        ctx.fillRect(hx * T + 5, hy * T + 5, 1, 1);
      });
      // meta que late
      const pulso = Math.floor(ahora / 300) % 2;
      ctx.fillStyle = pulso ? 'rgba(244,196,48,0.45)' : 'rgba(244,196,48,0.25)';
      ctx.fillRect(meta.x * T - 2, meta.y * T - 2, T + 4, T + 4);
      pintar(ctx, config.meta === 'caja' ? cajaChica : corazonChico, meta.x * T, meta.y * T - (pulso ? 1 : 0));

      // niebla por baldosa: clara cerca, tenue en lo ya visto, oscura en lo desconocido
      if (niebla) {
        for (let y = 0; y < H; y++) {
          for (let x = 0; x < W; x++) {
            const dist = Math.hypot(x - d.x, y - d.y);
            const k = `${x},${y}`;
            if (dist <= RADIO) {
              vistas.current.add(k);
              continue;
            }
            const cerca = dist <= RADIO + 1.2;
            ctx.fillStyle = cerca ? 'rgba(13,11,26,0.45)' : vistas.current.has(k) ? 'rgba(13,11,26,0.62)' : 'rgba(13,11,26,0.94)';
            ctx.fillRect(x * T, y * T, T, T);
          }
        }
        // la meta brilla a través de la niebla
        if (pulso) {
          ctx.fillStyle = PALETA.Y;
          ctx.fillRect(meta.x * T + 3, meta.y * T + 3, 2, 2);
        }
      }

      // estrella con un saltito al moverse
      const moviendo = d.x !== p.x || d.y !== p.y;
      const salto = moviendo ? -1 : Math.floor(ahora / 500) % 2 === 0 ? 0 : -1;
      pintar(ctx, estrellaChica, Math.round(d.x * T), Math.round(d.y * T) + salto);

      // luciérnagas (emiten luz: van encima de la niebla)
      for (const l of luciernagas) {
        l.x += Math.sin(ahora / 900 + l.f * 2) * 6 * dt;
        l.y += Math.cos(ahora / 1100 + l.f) * 5 * dt;
        if (Math.sin(ahora / 400 + l.f * 3) > -0.3) {
          ctx.fillStyle = PALETA.Y;
          ctx.fillRect(Math.round(l.x), Math.round(l.y), 1, 1);
        }
      }
      id = requestAnimationFrame(cuadro);
    };
    id = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(id);
  }, [jugando, muros, W, H, meta, config.meta, niebla]);

  useEffect(() => {
    if (!llego || enviado.current) return;
    enviado.current = true;
    tocar('nivel');
    const t = window.setTimeout(
      () =>
        void enviar(() => enviarPuntaje(1)).then((r) => {
          if (!r || r.error) enviado.current = false;
        }),
      900,
    );
    return () => window.clearTimeout(t);
  }, [llego, enviar, enviarPuntaje]);

  const libre = useCallback((x: number, y: number) => y >= 0 && y < H && x >= 0 && x < W && !muros[y][x], [muros, W, H]);

  const mover = useCallback(
    (dx: number, dy: number) => {
      if (llego) return;
      let { x, y } = pos.current;
      let n = 0;
      // Avanza mientras el pasillo siga recto y sin desvíos (se detiene en cada cruce).
      while (libre(x + dx, y + dy)) {
        x += dx;
        y += dy;
        n++;
        huellas.current.add(`${x},${y}`);
        if (x === meta.x && y === meta.y) break;
        const lados = dx !== 0 ? libre(x, y - 1) || libre(x, y + 1) : libre(x - 1, y) || libre(x + 1, y);
        if (lados && n % 2 === 0) break;
      }
      if (!n) {
        tocar('golpe');
        return;
      }
      tocar('paso');
      pos.current = { x, y };
      setPasos((s) => s + 1);
      if (x === meta.x && y === meta.y) setLlego(true);
    },
    [libre, llego, meta],
  );

  useEffect(() => {
    if (!jugando) return;
    const alTecla = (e: KeyboardEvent) => {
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
    window.addEventListener('keydown', alTecla);
    return () => window.removeEventListener('keydown', alTecla);
  }, [mover, jugando]);

  const boton = (nombre: string, dx: number, dy: number, etiqueta: string) => (
    <button
      type="button"
      className={`${estilos[nombre]} ${tecla === nombre ? estilos.presionado : ''}`}
      onPointerDown={() => {
        setTecla(nombre);
        mover(dx, dy);
      }}
      onPointerUp={() => setTecla(null)}
      onPointerLeave={() => setTecla(null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') mover(dx, dy);
      }}
      aria-label={etiqueta}
    />
  );

  return (
    <Cabina
      tema="laberinto"
      nombre="Laberinto"
      icono={config.meta === 'caja' ? 'regalo' : 'corazon'}
      dia={dia}
      como="Desliza el dedo sobre el jardín o usa la cruceta. La estrellita corre hasta el próximo cruce."
      onEmpezar={() => setJugando(true)}
      enunciado={config.enunciado}
      hud={
        <>
          <Dato etiqueta="Movidas" valor={pasos} />
          <Dato etiqueta="Tiempo" valor={`${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`} />
          <Dato etiqueta="Meta" valor={llego ? '¡Sí!' : '...'} />
        </>
      }
    >
      <div className={estilos.zona}>
        <div className={`${estilos.marcoMapa} ${llego ? estilos.llego : ''}`}>
          <canvas
            ref={lienzo}
            width={W * T}
            height={H * T}
            className={estilos.mapa}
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
          {llego && <p className={estilos.cartel}>¡Llegaste!</p>}
        </div>
        <div className={estilos.mando}>
          <div className={estilos.cruceta} aria-label="Cruceta">
            {boton('arriba', 0, -1, 'Arriba')}
            {boton('izq', -1, 0, 'Izquierda')}
            <span className={estilos.eje} aria-hidden="true" />
            {boton('der', 1, 0, 'Derecha')}
            {boton('abajo', 0, 1, 'Abajo')}
          </div>
          <p className={estilos.nota}>{niebla ? 'La luz te sigue: explora sin miedo.' : ' '}</p>
        </div>
      </div>
      <Aviso texto={aviso} />
    </Cabina>
  );
}
