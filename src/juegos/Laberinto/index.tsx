import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { PALETA, type Dibujo } from '../../sprites/paleta';
import { cajaChica, candadoChico, corazonChico, estrellaChica, girasolChico, gotaChica } from '../../sprites/dibujos/iconos';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { por } from '../ambientes';
import { aleatorio, Aviso, useEnvio, useJuego, useSacudir } from '../comun';
import { armarMapa, avanzar } from './mapa';
import estilos from './Laberinto.module.css';

/**
 * tamano: celdas por lado (si no, según la dificultad: 7, 9 u 11; hasta 30).
 * niebla: solo se ve alrededor de la ficha (en fácil no hay, salvo que se pida).
 * llaves: gotas que hay que juntar antes de que se abra la meta (que pasa a la celda más lejana).
 * ramas: 0 a 1, cuántos cruces y callejones sin salida tiene (0 = pasillos largos).
 * Si el jardín es grande, la cámara sigue a la ficha y no se ve entero.
 */
type Config = {
  enunciado: string;
  tamano?: number;
  ancho?: number;
  alto?: number;
  semilla?: number;
  meta?: 'corazon' | 'caja';
  niebla?: boolean;
  llaves?: number;
  ramas?: number;
};

const T = 8; // píxeles por baldosa
const RADIO = 3.2; // baldosas iluminadas alrededor de la ficha
const VISTA = 19; // baldosas por lado que entran en pantalla cuando el jardín es grande
const MAX_LADO = 30;

type Chispa = { x: number; y: number; vx: number; vy: number; vida: number; color: string };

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

const sinMovimiento = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Desliza, usa la cruceta o las flechas. Avanza hasta el próximo cruce. */
export default function Laberinto({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad, ambiente } = useJuego();
  const porDefecto = por(dificultad, [7, 9, 11]);
  const lado = (v: number | undefined) => Math.min(MAX_LADO, Math.max(3, v ?? porDefecto));
  const ancho = lado(config.tamano ?? config.ancho);
  const alto = lado(config.tamano ?? config.alto);
  const niebla = config.niebla ?? dificultad !== 'facil';
  // En el ambiente "girasol" la ficha es un girasol; si no, la estrellita.
  const ficha = ambiente === 'girasol' ? girasolChico : estrellaChica;
  const mapa = useMemo(
    () => armarMapa(ancho, alto, config.semilla ?? 7, { llaves: config.llaves, ramas: config.ramas }),
    [ancho, alto, config.semilla, config.llaves, config.ramas],
  );
  const { muros, meta, llaves } = mapa;
  const W = muros[0].length;
  const H = muros.length;
  // Jardín grande: una ventana que sigue a la ficha. Chico: se ve entero, como siempre.
  const VW = Math.min(W, VISTA);
  const VH = Math.min(H, VISTA);
  const conCamara = VW < W || VH < H;
  const totalLlaves = llaves.length;

  const [pasos, setPasos] = useState(0);
  const [llego, setLlego] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [jugando, setJugando] = useState(false);
  const [tecla, setTecla] = useState<string | null>(null);
  const [juntadas, setJuntadas] = useState(0);
  const [cartelito, setCartelito] = useState<{ texto: string; n: number } | null>(null);
  const [golpes, setGolpes] = useState(0);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const toque = useRef<{ x: number; y: number } | null>(null);
  const pos = useRef({ ...mapa.inicio });
  const dibujo = useRef({ ...mapa.inicio });
  const camara = useRef({ x: 0, y: 0 });
  const vistas = useRef(new Set<string>());
  const huellas = useRef(new Set<string>([`${mapa.inicio.x},${mapa.inicio.y}`]));
  const recogidas = useRef(new Set<string>());
  const chispas = useRef<Chispa[]>([]);
  const destello = useRef(0);
  const enviado = useRef(false);
  const { aviso, enviar, reintentar } = useEnvio();
  useSacudir(marco, golpes);

  const avisar = useCallback((texto: string) => setCartelito((c) => ({ texto, n: (c?.n ?? 0) + 1 })), []);

  useEffect(() => {
    if (!cartelito) return;
    const t = window.setTimeout(() => setCartelito(null), 1800);
    return () => window.clearTimeout(t);
  }, [cartelito]);

  useEffect(() => {
    if (!jugando || llego) return;
    const t = window.setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [jugando, llego]);

  // Bucle de dibujo: la ficha se desliza, la cámara y la luz la siguen, las luciérnagas vuelan.
  useEffect(() => {
    if (!jugando) return;
    const ctx = lienzo.current?.getContext('2d');
    if (!ctx) return;
    const fondo = pintarMapa(muros);
    const quieto = sinMovimiento();
    const luciernagas = Array.from({ length: Math.round((W * H) / 70) + 4 }, (_, i) => ({
      x: ((i * 7) % W) * T + 4,
      y: ((i * 5 + Math.floor(i / 3)) % H) * T + 4,
      f: i,
    }));
    const centrar = (v: number, vista: number, total: number) => Math.max(0, Math.min(total - vista, v + 0.5 - vista / 2));
    camara.current = { x: centrar(pos.current.x, VW, W), y: centrar(pos.current.y, VH, H) };
    let id = 0;
    let ultimo = performance.now();
    const cuadro = (ahora: number) => {
      const dt = Math.min(0.05, (ahora - ultimo) / 1000);
      ultimo = ahora;
      const d = dibujo.current;
      const p = pos.current;
      const seguir = quieto ? 1 : Math.min(1, dt * 14);
      d.x += (p.x - d.x) * seguir;
      d.y += (p.y - d.y) * seguir;
      if (Math.abs(p.x - d.x) < 0.02) d.x = p.x;
      if (Math.abs(p.y - d.y) < 0.02) d.y = p.y;
      const cam = camara.current;
      const suave = quieto ? 1 : Math.min(1, dt * 6);
      cam.x += (centrar(d.x, VW, W) - cam.x) * suave;
      cam.y += (centrar(d.y, VH, H) - cam.y) * suave;
      const ox = Math.round(cam.x * T);
      const oy = Math.round(cam.y * T);
      // Baldosas a la vista (con una de margen para el deslizamiento de la cámara).
      const x0 = Math.max(0, Math.floor(cam.x) - 1);
      const y0 = Math.max(0, Math.floor(cam.y) - 1);
      const x1 = Math.min(W, Math.ceil(cam.x + VW) + 1);
      const y1 = Math.min(H, Math.ceil(cam.y + VH) + 1);

      ctx.save();
      ctx.clearRect(0, 0, VW * T, VH * T);
      ctx.translate(-ox, -oy);
      ctx.drawImage(fondo, 0, 0);
      // huellas
      ctx.fillStyle = PALETA.B;
      huellas.current.forEach((k) => {
        const [hx, hy] = k.split(',').map(Number);
        if (hx < x0 || hx >= x1 || hy < y0 || hy >= y1) return;
        ctx.fillRect(hx * T + 2, hy * T + 3, 1, 1);
        ctx.fillRect(hx * T + 5, hy * T + 5, 1, 1);
      });
      const pulso = Math.floor(ahora / 300) % 2;
      const abierta = recogidas.current.size >= totalLlaves;
      // meta que late (con candado mientras falten gotas)
      ctx.fillStyle = abierta ? (pulso ? 'rgba(244,196,48,0.45)' : 'rgba(244,196,48,0.25)') : 'rgba(127,163,217,0.22)';
      ctx.fillRect(meta.x * T - 2, meta.y * T - 2, T + 4, T + 4);
      pintar(ctx, config.meta === 'caja' ? cajaChica : corazonChico, meta.x * T, meta.y * T - (pulso && abierta ? 1 : 0));
      if (!abierta) pintar(ctx, candadoChico, meta.x * T, meta.y * T + 1);
      // gotas que flotan
      const flota = quieto ? 0 : Math.round(Math.sin(ahora / 260) * 1);
      for (const g of llaves) {
        if (recogidas.current.has(`${g.x},${g.y}`)) continue;
        ctx.fillStyle = pulso ? 'rgba(127,163,217,0.4)' : 'rgba(127,163,217,0.2)';
        ctx.fillRect(g.x * T - 1, g.y * T - 1, T + 2, T + 2);
        pintar(ctx, gotaChica, g.x * T, g.y * T + flota);
      }

      // niebla por baldosa: clara cerca, tenue en lo ya visto, oscura en lo desconocido
      if (niebla) {
        const recuerdo = totalLlaves ? 'rgba(13,11,26,0.74)' : 'rgba(13,11,26,0.62)';
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const dist = Math.hypot(x - d.x, y - d.y);
            const k = `${x},${y}`;
            if (dist <= RADIO) {
              vistas.current.add(k);
              continue;
            }
            const cerca = dist <= RADIO + 1.2;
            ctx.fillStyle = cerca ? 'rgba(13,11,26,0.45)' : vistas.current.has(k) ? recuerdo : 'rgba(13,11,26,0.94)';
            ctx.fillRect(x * T, y * T, T, T);
          }
        }
        // la meta y las gotas brillan a través de la niebla
        if (pulso) {
          ctx.fillStyle = abierta ? PALETA.Y : PALETA.C;
          ctx.fillRect(meta.x * T + 3, meta.y * T + 3, 2, 2);
          ctx.fillStyle = PALETA.W;
          for (const g of llaves) if (!recogidas.current.has(`${g.x},${g.y}`)) ctx.fillRect(g.x * T + 3, g.y * T + 3, 2, 2);
        }
      }

      // ficha con un saltito al moverse
      const moviendo = d.x !== p.x || d.y !== p.y;
      const salto = moviendo ? -1 : Math.floor(ahora / 500) % 2 === 0 || quieto ? 0 : -1;
      pintar(ctx, ficha, Math.round(d.x * T), Math.round(d.y * T) + salto);
      // polvito detrás de la ficha mientras corre
      if (moviendo && !quieto && Math.random() < 0.5) {
        chispas.current.push({ x: d.x * T + 4, y: d.y * T + 7, vx: (Math.random() - 0.5) * 10, vy: -4 - Math.random() * 4, vida: 0.35, color: PALETA.E });
      }

      // chispas (gotas recogidas, polvo, el corazón que se abre)
      chispas.current = chispas.current.filter((c) => (c.vida -= dt) > 0);
      for (const c of chispas.current) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 30 * dt;
        ctx.fillStyle = c.color;
        ctx.fillRect(Math.round(c.x), Math.round(c.y), 1, 1);
      }

      // luciérnagas (emiten luz: van encima de la niebla)
      for (const l of luciernagas) {
        if (!quieto) {
          l.x += Math.sin(ahora / 900 + l.f * 2) * 6 * dt;
          l.y += Math.cos(ahora / 1100 + l.f) * 5 * dt;
        }
        if (Math.sin(ahora / 400 + l.f * 3) > -0.3) {
          ctx.fillStyle = PALETA.Y;
          ctx.fillRect(Math.round(l.x), Math.round(l.y), 1, 1);
        }
      }
      ctx.restore();

      // destello de pantalla completa al abrirse el corazón
      if (destello.current > 0) {
        destello.current = Math.max(0, destello.current - dt);
        if (Math.floor(destello.current * 10) % 2 === 0) {
          ctx.fillStyle = 'rgba(244,196,48,0.18)';
          ctx.fillRect(0, 0, VW * T, VH * T);
        }
      }
      id = requestAnimationFrame(cuadro);
    };
    id = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(id);
  }, [jugando, muros, W, H, VW, VH, meta, llaves, totalLlaves, config.meta, niebla, ficha]);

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

  const estallar = useCallback((x: number, y: number, colores: string[], n = 14) => {
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n;
      chispas.current.push({ x: x * T + 4, y: y * T + 4, vx: Math.cos(a) * 26, vy: Math.sin(a) * 26 - 10, vida: 0.6, color: colores[i % colores.length] });
    }
  }, []);

  const mover = useCallback(
    (dx: number, dy: number) => {
      if (llego) return;
      const camino = avanzar(muros, pos.current, dx, dy, meta);
      if (!camino.length) {
        tocar('golpe');
        setGolpes((g) => g + 1);
        return;
      }
      tocar('paso');
      for (const p of camino) {
        const k = `${p.x},${p.y}`;
        huellas.current.add(k);
        if (llaves.some((g) => g.x === p.x && g.y === p.y) && !recogidas.current.has(k)) {
          recogidas.current.add(k);
          const n = recogidas.current.size;
          setJuntadas(n);
          estallar(p.x, p.y, [PALETA.C, PALETA.W, PALETA.B]);
          if (n === totalLlaves) {
            tocar('abrir');
            destello.current = 0.6;
            estallar(meta.x, meta.y, [PALETA.Y, PALETA.R, PALETA.W], 20);
            avisar('¡Se abrió el corazón!');
          } else {
            tocar('moneda');
            avisar(`¡Una gota! Faltan ${totalLlaves - n}`);
          }
        }
      }
      const fin = camino[camino.length - 1];
      pos.current = fin;
      setPasos((s) => s + 1);
      if (fin.x === meta.x && fin.y === meta.y) {
        if (recogidas.current.size >= totalLlaves) setLlego(true);
        else {
          tocar('error');
          const faltan = totalLlaves - recogidas.current.size;
          avisar(`Cerrado: ${faltan === 1 ? 'falta 1 gota' : `faltan ${faltan} gotas`}`);
        }
      }
    },
    [muros, llego, meta, llaves, totalLlaves, estallar, avisar],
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

  const quien = ambiente === 'girasol' ? 'El girasol' : 'La estrellita';
  const como = [
    `Desliza el dedo sobre el jardín o usa la cruceta. ${quien} corre hasta el próximo cruce.`,
    totalLlaves ? `Junta las ${totalLlaves} gotas escondidas: el corazón está cerrado hasta que las tengas todas.` : '',
    conCamara ? 'El jardín es enorme y no entra entero en la pantalla.' : '',
    niebla ? 'Hay niebla: solo ves cerca de ti.' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Cabina
      tema="laberinto"
      nombre="Laberinto"
      icono={config.meta === 'caja' ? 'regalo' : 'corazon'}
      dia={dia}
      como={como}
      onEmpezar={() => setJugando(true)}
      enunciado={config.enunciado}
      hud={
        <>
          <Dato etiqueta="Movidas" valor={pasos} />
          <Dato etiqueta="Tiempo" valor={`${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`} />
          {totalLlaves > 0 ? (
            <Dato etiqueta="Gotas" icono="gota" valor={`${juntadas}/${totalLlaves}`} />
          ) : (
            <Dato etiqueta="Meta" valor={llego ? '¡Sí!' : '...'} />
          )}
        </>
      }
    >
      <div className={estilos.zona}>
        <div ref={marco} className={`${estilos.marcoMapa} ${llego ? estilos.llego : ''} ${conCamara ? estilos.conCamara : ''}`}>
          <canvas
            ref={lienzo}
            width={VW * T}
            height={VH * T}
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
          {conCamara && <span className={estilos.vineta} aria-hidden="true" />}
          {cartelito && !llego && (
            <p key={cartelito.n} className={estilos.cartelito} role="status">
              {cartelito.texto}
            </p>
          )}
          {llego && <p className={estilos.cartel}>¡Llegaste!</p>}
        </div>
        <div className={estilos.mando}>
          {totalLlaves > 0 && (
            <div className={estilos.frascos} aria-label={`Gotas: ${juntadas} de ${totalLlaves}`}>
              {Array.from({ length: totalLlaves }, (_, i) => (
                <span key={i} className={`${estilos.frasco} ${i < juntadas ? estilos.lleno : ''}`} />
              ))}
            </div>
          )}
          <div className={estilos.cruceta} aria-label="Cruceta">
            {boton('arriba', 0, -1, 'Arriba')}
            {boton('izq', -1, 0, 'Izquierda')}
            <span className={estilos.eje} aria-hidden="true" />
            {boton('der', 1, 0, 'Derecha')}
            {boton('abajo', 0, 1, 'Abajo')}
          </div>
          <p className={estilos.nota}>
            {totalLlaves > 0 && juntadas < totalLlaves
              ? 'Las gotas brillan en la niebla. Busca en los callejones.'
              : niebla
                ? 'La luz te sigue: explora sin miedo.'
                : ' '}
          </p>
        </div>
      </div>
      <Aviso texto={aviso} onReintentar={reintentar} />
    </Cabina>
  );
}
