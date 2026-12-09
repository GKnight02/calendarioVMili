import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { PALETA } from '../../sprites/paleta';
import { tocar } from '../../hooks/useSonido';
import { Cabina } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, useEnvio } from '../comun';
import { anguloFinal, gajoBajo } from './giro';
import estilos from './Ruleta.module.css';

/**
 * segmentos: de 2 a 12 premios. El servidor elige uno al azar, lo guarda en el vale
 * y devuelve su índice: la rueda solo anima hasta ahí. (opciones/gana: formato de la sala demo)
 */
type Config = { enunciado: string; segmentos?: string[]; opciones?: string[]; gana?: number };

/** "Vale por un masaje de 10 minutos" → "masaje de 10…" para que quepa en el gajo. */
function corto(texto: string): string {
  const t = texto.replace(/^vale por\s+(un|una|unos|unas)?\s*/i, '');
  return t.length > 14 ? `${t.slice(0, 13).trimEnd()}…` : t;
}

const LADO = 80; // píxeles del dibujo de la rueda
const COLORES: [string, string][] = [
  ['R', 'var(--hueso)'],
  ['W', 'var(--noche)'],
  ['Y', 'var(--noche)'],
  ['B', 'var(--hueso)'],
];
const FOCOS = 20;
const DURACION = 4800;

/** Rueda en píxeles: cada píxel mira en qué gajo cae. */
function pintarRueda(canvas: HTMLCanvasElement, n: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const c = LADO / 2;
  const gajo = (Math.PI * 2) / n;
  for (let y = 0; y < LADO; y++) {
    for (let x = 0; x < LADO; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const d = Math.hypot(dx, dy) / c;
      if (d > 1) continue;
      let color: string;
      if (d > 0.9) color = PALETA.M;
      else if (d > 0.86) color = PALETA.O;
      else {
        const a = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2);
        const i = Math.floor(a / gajo);
        const borde = Math.min(a - i * gajo, (i + 1) * gajo - a) * d * c;
        color = borde < 0.7 ? PALETA.N : PALETA[COLORES[(n % 4 === 1 && i === n - 1 ? 2 : i) % 4][0]];
        // sombra del aro interior
        if (d > 0.8 && d <= 0.86) color = borde < 0.7 ? PALETA.N : shade(color);
      }
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function shade(color: string) {
  return color === PALETA.W ? PALETA.E : color === PALETA.Y ? PALETA.O : color === PALETA.R ? PALETA.M : PALETA.A;
}

/** Ruleta de feria: gira de verdad, frena sola y el puntero golpea cada gajo. */
export default function Ruleta({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const opciones = useMemo(() => {
    const o = (config.segmentos ?? config.opciones ?? []).filter(Boolean).slice(0, 12);
    while (o.length < 2) o.push('Sorpresa');
    return o;
  }, [config.segmentos, config.opciones]);
  const n = opciones.length;
  const [gana, setGana] = useState(0);
  const gajo = 360 / n;
  const lienzo = useRef<HTMLCanvasElement>(null);
  const rueda = useRef<HTMLDivElement>(null);
  const zona = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<'quieta' | 'sorteando' | 'girando' | 'lista'>('quieta');
  const [golpe, setGolpe] = useState(0);
  const { aviso, enviar } = useEnvio();
  const { efectos, lanzar } = useEfectos();
  const animacion = useRef(0);

  // El lienzo nace recién al tocar "Jugar" (antes está la pantalla de título): se pinta al montarse.
  const montarLienzo = useCallback(
    (c: HTMLCanvasElement | null) => {
      lienzo.current = c;
      if (c) pintarRueda(c, n);
    },
    [n],
  );

  useEffect(() => () => cancelAnimationFrame(animacion.current), []);

  /** Pide el sorteo al servidor y, con el índice, hace girar la rueda hasta ese gajo. */
  async function girar() {
    if (estado !== 'quieta') return;
    setEstado('sorteando');
    tocar('arranque');
    // Dia espera a que la rueda pare antes de celebrar.
    const r = await enviar(() => enviarPuntaje(1, { esperar: DURACION + 1400 }));
    if (!r?.correcto) {
      setEstado('quieta');
      return;
    }
    const elegido = Math.min(n - 1, Math.max(0, r.indice ?? config.gana ?? Math.floor(Math.random() * n)));
    setGana(elegido);
    setEstado('girando');
    animar(elegido);
  }

  function animar(gana: number) {
    const jitter = (Math.random() - 0.5) * gajo * 0.6;
    const final = anguloFinal(gana, n, jitter);
    const inicio = performance.now();
    let ultimoGajo = -1;
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / DURACION);
      // sale con impulso y frena despacito al final
      const e = 1 - Math.pow(1 - t, 4);
      const angulo = final * e;
      if (rueda.current) rueda.current.style.transform = `rotate(${angulo}deg)`;
      const bajo = gajoBajo(angulo, n);
      if (bajo !== ultimoGajo) {
        ultimoGajo = bajo;
        tocar('tic');
        setGolpe((g) => g + 1);
      }
      if (t < 1) {
        animacion.current = requestAnimationFrame(paso);
        return;
      }
      setEstado('lista');
      tocar('premio');
      const r = zona.current?.getBoundingClientRect();
      if (r) {
        lanzar(r.width / 2, r.height * 0.12, { cantidad: 18, grande: true });
        window.setTimeout(() => lanzar(r.width * 0.25, r.height * 0.3, { cantidad: 12, color: 'var(--fresa)' }), 200);
        window.setTimeout(() => lanzar(r.width * 0.75, r.height * 0.3, { cantidad: 12, color: 'var(--azul-claro)' }), 350);
      }
    };
    animacion.current = requestAnimationFrame(paso);
  }

  return (
    <Cabina
      tema="feria"
      nombre="La ruleta"
      icono="estrella"
      dia={dia}
      como="Toca el centro de la rueda y mira dónde para. Lo que salga es tu premio."
      enunciado={config.enunciado}
    >
      <div ref={zona} className={`${estilos.zona} ${estilos[estado]}`}>
        <div className={estilos.puesto}>
          <div className={estilos.focos} aria-hidden="true">
            {Array.from({ length: FOCOS }, (_, i) => (
              <span key={i} style={{ '--a': `${(360 / FOCOS) * i}deg`, '--i': i } as CSSProperties} />
            ))}
          </div>
          <div ref={rueda} className={estilos.rueda}>
            <canvas ref={montarLienzo} width={LADO} height={LADO} className={estilos.lienzo} aria-hidden="true" />
            {opciones.map((o, i) => (
              <span
                key={i}
                className={`${estilos.etiqueta} ${estado === 'lista' && i === gana ? estilos.ganadora : ''}`}
                style={
                  {
                    '--a': `${(i + 0.5) * gajo - 90}deg`,
                    color: COLORES[(n % 4 === 1 && i === n - 1 ? 2 : i) % 4][1],
                    fontSize: n > 8 || corto(o).length > 9 ? 11 : n > 6 ? 13 : 15,
                  } as CSSProperties
                }
              >
                {corto(o)}
              </span>
            ))}
          </div>
          <span key={golpe} className={`${estilos.puntero} ${golpe ? estilos.golpe : ''}`} aria-hidden="true" />
          <button type="button" className={estilos.centro} onClick={girar} disabled={estado !== 'quieta'}>
            {estado === 'quieta' ? 'Girar' : estado === 'lista' ? '¡Ya!' : '...'}
          </button>
        </div>
        <p className={estilos.resultado} aria-live="polite">
          {estado === 'lista' ? (
            <>
              Te tocó <b>{opciones[gana]}</b>
            </>
          ) : (
            ' '
          )}
        </p>
        <CapaEfectos efectos={efectos} />
      </div>
      <Aviso texto={aviso} />
    </Cabina>
  );
}
