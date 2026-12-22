import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { esCelular } from '../../hooks/celular';
import { Sprite } from '../../sprites/Sprite';
import { CajaRegalo } from '../CajaRegalo/CajaRegalo';
import type { DiaResumen } from '../../tipos';
import {
  COLUMNAS,
  COMPARTIMENTOS,
  GUIRNALDAS,
  INCLINACION,
  PROFUNDIDAD,
  type Adorno,
  type Compartimento,
  type Forma,
  type Guirnalda,
  disenoDelDia,
} from './diseno';
import estilos from './Estante.module.css';

type Props = {
  dias: DiaResumen[];
  manana: string;
  onAbrir: (n: number) => void;
  onBloqueada: (dia: DiaResumen) => void;
  /** Al tocar un adorno marcado como secreto. */
  onSecreto: () => void;
};

/** Cuánto sobresale cada forma por sí sola, en pasos de profundidad. */
const RELIEVE_BASE: Record<Forma, number> = {
  repisa: 0,
  saliente: 1.6,
  vitrina: 0,
  torre: 0,
  cajon: 0,
  colgante: -0.4,
  atico: 0.3,
  pedestal: 0.6,
};

const FILAS = Math.max(...COMPARTIMENTOS.map((c) => c.fila + c.alto - 1));

function sinMovimiento() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Inclina el mueble hacia el puntero (o lo deja derivar solo en celular).
 * Escribe --rx y --ry (de −1 a 1) en el elemento.
 */
function useInclinacion(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || sinMovimiento() || esCelular() || (!INCLINACION.x && !INCLINACION.y)) return;
    let objetivoX = 0;
    let objetivoY = 0;
    let x = 0;
    let y = 0;
    let marco = 0;
    let ultimo = 0;

    function mover(e: PointerEvent) {
      const r = el!.getBoundingClientRect();
      ultimo = performance.now();
      objetivoX = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2)));
      objetivoY = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2)));
    }

    function paso(t: number) {
      if (t - ultimo > 2500) {
        objetivoX = Math.sin(t / 3800) * 0.55;
        objetivoY = Math.cos(t / 5300) * 0.35;
      }
      x += (objetivoX - x) * 0.06;
      y += (objetivoY - y) * 0.06;
      el!.style.setProperty('--rx', x.toFixed(4));
      el!.style.setProperty('--ry', y.toFixed(4));
      marco = requestAnimationFrame(paso);
    }

    window.addEventListener('pointermove', mover, { passive: true });
    marco = requestAnimationFrame(paso);
    return () => {
      window.removeEventListener('pointermove', mover);
      cancelAnimationFrame(marco);
    };
  }, [ref]);
}

/** Puntos de una guirnalda que cuelga en curva entre dos esquinas de la cuadrícula. */
function puntosGuirnalda(g: Guirnalda) {
  const [c1, f1] = g.desde;
  const [c2, f2] = g.hasta;
  const x1 = ((c1 - 1) / COLUMNAS) * 100;
  const y1 = ((f1 - 1) / FILAS) * 100;
  const x2 = ((c2 - 1) / COLUMNAS) * 100;
  const y2 = ((f2 - 1) / FILAS) * 100;
  const curva = (t: number) => ({
    x: x1 + (x2 - x1) * t,
    y: y1 + (y2 - y1) * t + 4 * g.caida * t * (1 - t),
  });
  const linea = Array.from({ length: 25 }, (_, i) => curva(i / 24));
  const focos = Array.from({ length: g.focos }, (_, i) => curva((i + 0.5) / g.focos));
  return { linea, focos };
}

const COLORES_FOCO = ['var(--girasol)', 'var(--fresa)', 'var(--azul-claro)', 'var(--hoja)', 'var(--hueso)'];

/** Un foco por día: se prende cuando el día se desbloquea y el último pulsa para decir "este sigue". */
function Guirnaldas({ dias }: { dias: DiaResumen[] }) {
  const todas = useMemo(() => GUIRNALDAS.map(puntosGuirnalda), []);
  const ultimo = dias.reduce((m, d, i) => (d.estado !== 'bloqueado' ? i : m), -1);
  let n = -1;
  return (
    <div className={estilos.guirnalda} aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className={estilos.cable}>
        {todas.map((g, i) => (
          <polyline
            key={i}
            points={g.linea.map((p) => `${p.x},${p.y}`).join(' ')}
            vectorEffect="non-scaling-stroke"
            shapeRendering="crispEdges"
          />
        ))}
      </svg>
      {todas.flatMap((g, i) =>
        g.focos.map((p, j) => {
          n += 1;
          const prendido = dias[n] !== undefined && dias[n].estado !== 'bloqueado';
          return (
            <span
              key={`${i}-${j}`}
              className={`${estilos.foco} ${prendido ? estilos.prendido : ''} ${n === ultimo ? estilos.ultimo : ''}`}
              style={{ left: `${p.x}%`, top: `${p.y}%`, '--color': COLORES_FOCO[n % COLORES_FOCO.length], '--n': j } as CSSProperties}
            />
          );
        }),
      )}
    </div>
  );
}

/** Un adorno con su movimiento; si trae segundo cuadro, parpadea entre los dos. */
function Pieza({ a, k, clase }: { a: Adorno; k: number; clase: string }) {
  const mueve = a.mueve ?? (a.donde === 'colgando' ? 'balancear' : 'mecer');
  return (
    <span className={`${clase} ${estilos[mueve]}`} style={{ left: `${a.x}%`, '--k': k } as CSSProperties} aria-hidden="true">
      <Sprite dibujo={a.sprite} />
      {a.alt && <Sprite dibujo={a.alt} className={estilos.parpadeo} />}
    </span>
  );
}

/** Copos que caen por delante del estante: cuadritos de hueso, cada uno con su ritmo. */
const COPOS = Array.from({ length: 26 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  dur: 9 + ((i * 7) % 8),
  retraso: -((i * 5) % 13),
  grande: i % 4 === 0,
  vaiven: 10 + ((i * 3) % 14),
}));

function Nieve() {
  return (
    <div className={estilos.nieve} aria-hidden="true">
      {COPOS.map((c, i) => (
        <span
          key={i}
          className={`${estilos.copo} ${c.grande ? estilos.copoGrande : ''}`}
          style={{ left: `${c.x}%`, '--dur': `${c.dur}s`, '--retraso': `${c.retraso}s`, '--vaiven': `${c.vaiven}px` } as CSSProperties}
        />
      ))}
    </div>
  );
}

function CompartimentoVista({
  c,
  orden,
  props,
}: {
  c: Compartimento;
  orden: number;
  props: Props;
}) {
  const relieve = RELIEVE_BASE[c.forma] + (c.relieve ?? 0);
  const encima = c.adornos?.filter((a) => a.donde === 'encima') ?? [];
  const dentro = c.adornos?.filter((a) => a.donde === 'dentro') ?? [];
  const colgando = c.adornos?.filter((a) => a.donde === 'colgando') ?? [];

  const cajitas = c.dias.map((n, i) => {
    const dia = props.dias[n - 1];
    if (!dia) return null;
    const protagonista = c.forma === 'pedestal' && i === c.dias.length - 1;
    return (
      <div
        key={n}
        className={`${estilos.ranura} ${protagonista ? estilos.protagonista : ''}`}
        style={{ '--k': i } as CSSProperties}
      >
        {c.forma === 'colgante' && <span className={estilos.hilo} />}
        <CajaRegalo dia={dia} manana={props.manana} onAbrir={props.onAbrir} onBloqueada={props.onBloqueada} diseno={disenoDelDia(c, n)} compacta={c.ancho === 1} />
      </div>
    );
  });

  return (
    <div
      className={`${estilos.compartimento} ${estilos[c.forma]} ${estilos[c.tono ?? 'madera']}`}
      style={
        {
          gridColumn: `${c.col} / span ${c.ancho}`,
          gridRow: `${c.fila} / span ${c.alto}`,
          '--z': relieve,
          '--orden': orden,
        } as CSSProperties
      }
    >
      {/* Caras del hueco: fondo, piso, techo y lados, cada una en su plano 3D */}
      <span className={estilos.fondo} />
      <span className={estilos.piso} />
      <span className={estilos.techo} />
      <span className={`${estilos.lado} ${estilos.izq}`} />
      <span className={`${estilos.lado} ${estilos.der}`} />
      {c.forma === 'torre' && <span className={estilos.entrepano} />}
      {c.forma === 'pedestal' && (
        <>
          <span className={estilos.haz} />
          <span className={estilos.tarima} />
        </>
      )}

      {c.forma === 'cajon' ? (
        <div className={estilos.gaveta}>
          <span className={estilos.cajonPiso} />
          <span className={`${estilos.cajonLado} ${estilos.izq}`} />
          <span className={`${estilos.cajonLado} ${estilos.der}`} />
          <div className={estilos.contenido}>
            {cajitas}
            {dentro.map((a, i) => (
              <Pieza key={i} a={a} k={i} clase={estilos.adornoDentro} />
            ))}
          </div>
          <span className={estilos.cajonFrente}>
            <span className={estilos.tirador} />
          </span>
        </div>
      ) : (
        <div className={estilos.contenido}>
          {cajitas}
          {dentro.map((a, i) => (
            <Pieza key={i} a={a} k={i} clase={estilos.adornoDentro} />
          ))}
          {colgando.map((a, i) => (
            <Pieza key={`c${i}`} a={a} k={i} clase={estilos.adornoColgado} />
          ))}
        </div>
      )}

      {c.forma === 'vitrina' && <span className={estilos.vidrio} />}
      {c.forma === 'saliente' && (
        <>
          <span className={`${estilos.mensula} ${estilos.izq}`} />
          <span className={`${estilos.mensula} ${estilos.der}`} />
        </>
      )}
      {c.forma === 'atico' && (
        <>
          <span className={`${estilos.tejado} ${estilos.tejadoAtras}`} />
          <span className={estilos.tejado} />
        </>
      )}

      <span className={estilos.marco} />

      {encima.length > 0 && (
        <div className={estilos.encima}>
          {encima.map((a, i) =>
            a.secreto ? (
              <button
                key={i}
                type="button"
                className={`${estilos.adorno} ${estilos.secreto}`}
                style={{ left: `${a.x}%`, '--k': i } as CSSProperties}
                onClick={props.onSecreto}
                aria-label="Algo escondido en el estante"
              >
                <Sprite dibujo={a.sprite} />
              </button>
            ) : (
              <Pieza key={i} a={a} k={i} clase={estilos.adorno} />
            ),
          )}
        </div>
      )}
    </div>
  );
}

/** El mueble en 3D: compartimentos irregulares definidos en diseno.ts. */
export function Estante(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useInclinacion(ref);

  return (
    <div
      ref={ref}
      className={estilos.mundo}
      style={
        {
          '--cols': COLUMNAS,
          '--filas': FILAS,
          '--pasos': PROFUNDIDAD,
          '--incl-x': INCLINACION.x,
          '--incl-y': INCLINACION.y,
        } as CSSProperties
      }
    >
      <div className={estilos.estante}>
        {COMPARTIMENTOS.map((c, i) => (
          <CompartimentoVista key={c.id} c={c} orden={i} props={props} />
        ))}
        {GUIRNALDAS.length > 0 && <Guirnaldas dias={props.dias} />}
      </div>
      <Nieve />
      <span className={estilos.sombra} aria-hidden="true" />
    </div>
  );
}
