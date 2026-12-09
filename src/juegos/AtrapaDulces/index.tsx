import { useEffect, useRef, useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { PALETA, type Dibujo } from '../../sprites/paleta';
import { spritePorNombre } from '../../sprites/dibujos';
import { canasta } from '../../sprites/dibujos/iconos';
import { tocar } from '../../hooks/useSonido';
import { Aviso, Enunciado, useEnvio } from '../comun';
import comun from '../comun.module.css';
import estilos from './AtrapaDulces.module.css';

type Config = { enunciado: string; duracion?: number; meta?: number; velocidad?: number; dulces?: string[] };

const ANCHO = 160;
const ALTO = 200;
const DULCES = ['bombon', 'gomitas', 'chocolate', 'corazon', 'jugo'];

type Cosa = { x: number; y: number; v: number; sprite: string; mala: boolean };

/** Pinta un sprite una vez en un canvas chico para dibujarlo rápido después. */
function preparar(d: Dibujo, escala = 1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = d[0].length * escala;
  c.height = d.length * escala;
  const ctx = c.getContext('2d')!;
  d.forEach((fila, y) => {
    for (let x = 0; x < fila.length; x++) {
      const color = PALETA[fila[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * escala, y * escala, escala, escala);
    }
  });
  return c;
}

/** Mueve la canasta con el dedo o las flechas. Los dulces suman; las gotas restan. */
export default function AtrapaDulces({ config, enviarPuntaje }: PropsJuego<Config>) {
  const duracion = config.duracion ?? 30;
  const meta = config.meta ?? 15;
  const velocidad = config.velocidad ?? 1;
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [fase, setFase] = useState<'inicio' | 'jugando' | 'fin'>('inicio');
  const [puntos, setPuntos] = useState(0);
  const [tiempo, setTiempo] = useState(duracion);
  const { aviso, enviar } = useEnvio();
  const canastaX = useRef(ANCHO / 2 - 12);
  const teclas = useRef({ izq: false, der: false });
  const alTerminar = useRef((pts: number) => void enviar(() => enviarPuntaje(pts)));
  alTerminar.current = (pts: number) => void enviar(() => enviarPuntaje(pts));

  useEffect(() => {
    if (fase !== 'jugando') return;
    const ctx = lienzo.current?.getContext('2d');
    if (!ctx) return;
    const imagenes: Record<string, HTMLCanvasElement> = {};
    for (const n of [...(config.dulces ?? DULCES), 'gota']) imagenes[n] = preparar(spritePorNombre(n));
    const imgCanasta = preparar(canasta);

    let cosas: Cosa[] = [];
    let ultimo = performance.now();
    let inicio = ultimo;
    let proximo = 0;
    let pts = 0;
    let destello = 0;
    let id = 0;

    function cuadro(ahora: number) {
      const dt = Math.min(0.05, (ahora - ultimo) / 1000);
      ultimo = ahora;
      const restante = Math.max(0, duracion - (ahora - inicio) / 1000);

      // Teclado
      if (teclas.current.izq) canastaX.current -= 120 * dt;
      if (teclas.current.der) canastaX.current += 120 * dt;
      canastaX.current = Math.max(0, Math.min(ANCHO - 24, canastaX.current));

      // Aparecen cosas
      proximo -= dt;
      if (proximo <= 0) {
        const mala = Math.random() < 0.22;
        const lista = config.dulces ?? DULCES;
        cosas.push({
          x: Math.floor(Math.random() * (ANCHO - 16)),
          y: -16,
          v: (38 + Math.random() * 30) * velocidad * (1 + (duracion - restante) / duracion / 2),
          sprite: mala ? 'gota' : lista[Math.floor(Math.random() * lista.length)],
          mala,
        });
        proximo = (0.55 + Math.random() * 0.4) / velocidad;
      }

      // Caen y se atrapan
      const cy = ALTO - 14;
      cosas = cosas.filter((c) => {
        c.y += c.v * dt;
        const alto = c.mala ? 8 : 16;
        const tocaCanasta = c.y + alto >= cy && c.y + alto <= cy + 10 && c.x + 12 > canastaX.current && c.x + 4 < canastaX.current + 24;
        if (tocaCanasta) {
          if (c.mala) {
            pts = Math.max(0, pts - 2);
            destello = 0.15;
            tocar('error');
          } else {
            pts++;
            tocar('moneda');
          }
          setPuntos(pts);
          return false;
        }
        return c.y < ALTO;
      });

      // Dibujo
      ctx!.fillStyle = destello > 0 ? PALETA.B : PALETA.A;
      destello = Math.max(0, destello - dt);
      ctx!.fillRect(0, 0, ANCHO, ALTO);
      ctx!.fillStyle = PALETA.N;
      for (let x = 0; x < ANCHO; x += 2) ctx!.fillRect(x, ALTO - 3, 1, 1);
      ctx!.fillRect(0, ALTO - 2, ANCHO, 2);
      for (const c of cosas) ctx!.drawImage(imagenes[c.sprite], Math.round(c.x), Math.round(c.y));
      ctx!.drawImage(imgCanasta, Math.round(canastaX.current), cy);

      setTiempo(Math.ceil(restante));
      if (restante <= 0) {
        setFase('fin');
        alTerminar.current(pts);
        return;
      }
      id = requestAnimationFrame(cuadro);
    }
    inicio = performance.now();
    ultimo = inicio;
    id = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(id);
  }, [fase, duracion, velocidad, config.dulces]);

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
    canastaX.current = ((clientX - r.left) / r.width) * ANCHO - 12;
  }

  function empezar() {
    tocar('abrir');
    setPuntos(0);
    setTiempo(duracion);
    setFase('jugando');
  }

  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      <p className={comun.marcador}>
        <span>
          Dulces {puntos}/{meta}
        </span>
        <span>Tiempo {tiempo}s</span>
      </p>
      <div className={estilos.marco}>
        <canvas
          ref={lienzo}
          width={ANCHO}
          height={ALTO}
          className={comun.lienzo}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            moverA(e.clientX);
          }}
          onPointerMove={(e) => moverA(e.clientX)}
          aria-label="Juego: mueve la canasta para atrapar dulces"
        />
        {fase !== 'jugando' && (
          <div className={estilos.capa}>
            {fase === 'fin' && (
              <p className={estilos.resultado}>
                {puntos >= meta ? `¡${puntos} dulces!` : `${puntos} de ${meta}. Casi.`}
              </p>
            )}
            <BotonPixel onClick={empezar} sonido={false}>
              {fase === 'inicio' ? 'Empezar' : 'Otra vez'}
            </BotonPixel>
            {fase === 'inicio' && <p className={estilos.instruccion}>Desliza el dedo para mover la canasta</p>}
          </div>
        )}
      </div>
      <Aviso texto={aviso} />
    </div>
  );
}
