import { memo, useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react';
import { Sprite } from '../../../sprites/Sprite';
import { Cerca, Lejos, Medio, Cielo, Primero } from './Escenarios';
import { usePausarFueraDeVista } from './usePausarFueraDeVista';
import escenas from './Escenarios.module.css';
import estilos from './Fondo.module.css';

/**
 * El recorrido, por actos: una ciudad de día, la tarde que cae y se encienden las luces,
 * la noche en la calle y, al final, el paseo hasta un parque donde ya es de noche.
 * `paso` es el avance de la canción en pasos de 0,5 %.
 */
type Parada = {
  en: number;
  bandas: [string, string, string, string, string];
  estrellas: number;
  /** 0 = pleno día, 1 = noche cerrada: enciende ventanas, farolas y faros. */
  noche: number;
};

const PARADAS: Parada[] = [
  { en: 0, bandas: ['#3b5ba5', '#7fa3d9', '#7fa3d9', '#f2e6c9', '#f2e6c9'], estrellas: 0, noche: 0 },
  { en: 0.4, bandas: ['#3b5ba5', '#7fa3d9', '#f2e6c9', '#f4c430', '#f2e6c9'], estrellas: 0, noche: 0.02 },
  { en: 0.55, bandas: ['#2e2558', '#5b4a9a', '#d94a5a', '#c98f1c', '#f4c430'], estrellas: 0.1, noche: 0.3 },
  { en: 0.66, bandas: ['#14121a', '#19173a', '#2e2558', '#5b4a9a', '#d94a5a'], estrellas: 0.7, noche: 0.75 },
  { en: 0.78, bandas: ['#0d0b1a', '#0d0b1a', '#19173a', '#1f2a4d', '#2e2558'], estrellas: 1, noche: 1 },
  { en: 1, bandas: ['#0d0b1a', '#14121a', '#19173a', '#1f2a4d', '#2e2558'], estrellas: 1, noche: 1 },
];

const aRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mezclar = (a: string, b: string, t: number) => {
  const [x, y] = [aRgb(a), aRgb(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
};
const limitar = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (t: number) => t * t * (3 - 2 * t);

export function cielo(progreso: number) {
  const p = limitar(progreso);
  let i = PARADAS.findIndex((s) => s.en > p) - 1;
  if (i < 0) i = PARADAS.length - 2;
  const [a, b] = [PARADAS[i], PARADAS[i + 1]];
  const t = (p - a.en) / (b.en - a.en);
  return {
    bandas: a.bandas.map((c, k) => mezclar(c, b.bandas[k], t)),
    estrellas: a.estrellas + (b.estrellas - a.estrellas) * t,
    noche: a.noche + (b.noche - a.noche) * t,
  };
}

const ESTRELLAS = Array.from({ length: 46 }, (_, i) => ({
  x: (i * 53 + 7) % 100,
  y: (i * 31 + 11) % 50,
  t: i % 7 === 0 ? 6 : i % 3 === 0 ? 4 : 2,
  d: 2 + (i % 5),
  r: -(i % 9),
}));
const NUBES = [
  { y: 9, w: 15, d: 150, r: -20 },
  { y: 20, w: 11, d: 190, r: -90 },
  { y: 5, w: 19, d: 230, r: -150 },
  { y: 27, w: 9, d: 170, r: -60 },
  { y: 14, w: 13, d: 210, r: -120 },
];
const LUCIERNAGAS = Array.from({ length: 24 }, (_, i) => ({
  x: (i * 41 + 9) % 100,
  y: 56 + ((i * 23) % 38),
  d: 9 + ((i * 7) % 12),
  r: -((i * 5) % 15),
  mx: ((i * 17) % 21) - 10,
}));
const CIUDAD_LEJOS = Array.from({ length: 16 }, (_, i) => ({ x: (i * 29 + 5) % 100, y: 58 + ((i * 11) % 14), d: 2 + (i % 4), r: -(i % 6), c: i % 3 }));
const HOJAS = Array.from({ length: 9 }, (_, i) => ({ x: (i * 37 + 11) % 100, d: 11 + ((i * 5) % 9), r: -((i * 4) % 17), t: i % 2 ? 6 : 4, c: i % 3 }));
const POLVO = Array.from({ length: 14 }, (_, i) => ({ x: (i * 67 + 13) % 100, d: 14 + ((i * 3) % 10), r: -((i * 7) % 20), t: i % 4 === 0 ? 4 : 2 }));

/** En modo ligero se dibuja la mitad de las partículas (se reparten parejo por toda la pantalla). */
const mitad = <T,>(lista: T[], ligero: boolean) => (ligero ? lista.filter((_, i) => i % 2 === 0) : lista);

function FondoBase({ paso, ligero = false }: { paso: number; ligero?: boolean }) {
  const progreso = paso / 200;
  const raiz = useRef<HTMLDivElement>(null);
  usePausarFueraDeVista(raiz, ligero);
  // Cada cambio de color obliga al celular a recalcular toda la escena (un tirón): allí el cielo cambia en
  // pasos de 2 % y, ya de noche cerrada, se queda quieto.
  const tono = ligero ? Math.min(0.78, Math.round(progreso * 50) / 50) : progreso;
  const { bandas, estrellas, noche } = useMemo(() => cielo(tono), [tono]);

  // La cámara pasa de la ciudad al parque mientras ya es de noche.
  // La cámara avanza por la ciudad, se detiene en el óvalo, luego en los departamentos y sigue al parque
  const P1 = 1 / 3;
  const P2 = 0.62;
  const pan = suave(limitar((progreso - 0.06) / 0.16)) * P1 + suave(limitar((progreso - 0.32) / 0.1)) * (P2 - P1) + suave(limitar((progreso - 0.5) / 0.2)) * (1 - P2);

  // El sol cruza el cielo y se pone detrás de los edificios; la luna sale después.
  const tSol = progreso / 0.7;
  const sol = tSol < 1 ? { x: 12 + tSol * 76, y: 14 + tSol * tSol * 56, bajo: limitar((tSol - 0.55) / 0.45) } : null;
  const m = limitar((progreso - 0.5) / 0.5);
  const luna = progreso > 0.5 ? { x: 10 + m * 78, y: 62 - Math.sin(Math.PI * (0.08 + 0.84 * m)) * 50 } : null;

  // En celular, la cámara y la noria se mueven aplicando el estilo directo a cada pieza: como variable en la
  // raíz, cada paso obligaba a recalcular toda la escena.
  useLayoutEffect(() => {
    if (!ligero) return;
    const poner = (clase: string, estilo: 'rotate' | 'transform', valor: string) =>
      raiz.current?.querySelectorAll<SVGElement>(`.${clase}`).forEach((el) => (el.style[estilo] = valor));
    poner(escenas.capa, 'transform', `translateX(calc(${pan.toFixed(3)} * var(--recorre) * -1))`);
    poner(escenas.gira, 'rotate', `${paso * 3.5}deg`);
    poner(escenas.cabina, 'rotate', `${-paso * 3.5}deg`);
  }, [paso, pan, ligero]);

  const colores = { '--b1': bandas[0], '--b2': bandas[1], '--b3': bandas[2], '--b4': bandas[3], '--b5': bandas[4] } as CSSProperties;
  const enElParque = ligero ? { opacity: limitar((pan - 0.3) * 3) } : undefined;

  // En celular se mueven con `translate` (lo desliza la tarjeta gráfica); animar left/top repinta todo en cada cuadro.
  const donde = (x: number, y: number): CSSProperties => (ligero ? { translate: `${x}cqw ${y}cqh` } : { left: `${x}%`, top: `${y}%` });

  // En la raíz, el celular lleva la hora y los colores que tiñen los edificios en décimos: cambian pocas veces
  // en toda la canción. El cielo, que no tiene piezas dentro, sigue cambiando fino.
  const edificios = cielo(Math.round(tono * 10) / 10).bandas;
  const hora = ligero ? Math.round(noche * 10) / 10 : noche;
  const vars: Record<string, string | number> = {
    '--n': hora.toFixed(3),
    '--dia': (1 - hora).toFixed(3),
    ...(ligero
      ? { '--b1': edificios[0], '--b2': edificios[1], '--b3': edificios[2], '--b4': edificios[3], '--b5': edificios[4] }
      : { ...colores, '--estrellas': estrellas, '--pan': pan.toFixed(3) }),
  };

  return (
    <div ref={raiz} className={estilos.fondo} style={vars as CSSProperties} aria-hidden="true">
      <div className={estilos.cielo} style={ligero ? colores : undefined} />

      <div className={estilos.estrellas} style={ligero ? { opacity: estrellas } : undefined}>
        {mitad(ESTRELLAS, ligero).map((e, i) => (
          <i key={i} style={{ left: `${e.x}%`, top: `${e.y}%`, width: e.t, height: e.t, animationDuration: `${e.d}s`, animationDelay: `${e.r}s` }} />
        ))}
        <b className={estilos.fugaz} style={{ animationDelay: '3s' }} />
        {!ligero && <b className={estilos.fugaz} style={{ animationDelay: '17s', top: '22%' }} />}
      </div>

      {sol && <div className={estilos.sol} style={{ ...donde(sol.x, sol.y), '--bajo': sol.bajo.toFixed(2) } as CSSProperties} />}
      {luna && (
        <div className={estilos.luna} style={donde(luna.x, luna.y)}>
          <Sprite dibujo="luna" escala={6} />
        </div>
      )}

      <div className={estilos.nubes}>
        {NUBES.map((n, i) => (
          <i key={i} style={{ top: `${n.y}%`, width: `${n.w}vw`, animationDuration: `${n.d}s`, animationDelay: `${n.r}s` }} />
        ))}
      </div>

      {sol && <div className={estilos.aura} style={donde(sol.x, sol.y)}><i /></div>}
      {luna && <div className={`${estilos.aura} ${estilos.auraLuna}`} style={donde(luna.x, luna.y)}><i /></div>}

      <div className={estilos.bokehLejos}>
        {mitad(CIUDAD_LEJOS, ligero).map((l, i) => (
          <i key={i} className={estilos[`b${l.c}`]} style={{ left: `${l.x}%`, top: `${l.y}%`, animationDuration: `${l.d}s`, animationDelay: `${l.r}s` }} />
        ))}
      </div>

      {!ligero && (
        <div className={estilos.hazes}>
          <i />
          <i />
          <i />
        </div>
      )}

      <Cielo />
      <Lejos />
      {!ligero && <div className={`${estilos.niebla} ${estilos.nieblaLejos}`}><i /><i /></div>}
      <Medio />
      {!ligero && <div className={`${estilos.niebla} ${estilos.nieblaMedia}`}><i /><i /></div>}
      <Cerca />
      {!ligero && <div className={estilos.sombraNubes}><i /><i /></div>}
      {!ligero && <div className={estilos.brillos}><i /></div>}
      <Primero />
      <div className={estilos.hojas} style={enElParque}>
        {mitad(HOJAS, ligero).map((h, i) => (
          <i key={i} className={estilos[`h${h.c}`]} style={{ left: `${h.x}%`, width: h.t, height: h.t, animationDuration: `${h.d}s`, animationDelay: `${h.r}s` }} />
        ))}
      </div>
      {!ligero && <div className={estilos.destello} />}

      <div className={estilos.luciernagas} style={enElParque}>
        {mitad(LUCIERNAGAS, ligero).map((l, i) => (
          <i key={i} style={{ left: `${l.x}%`, top: `${l.y}%`, animationDuration: `${l.d}s`, animationDelay: `${l.r}s`, '--mx': `${l.mx}vw` } as CSSProperties} />
        ))}
      </div>
      <div className={estilos.polvo}>
        {mitad(POLVO, ligero).map((p, i) => (
          <i key={i} style={{ left: `${p.x}%`, width: p.t, height: p.t, animationDuration: `${p.d}s`, animationDelay: `${p.r}s` }} />
        ))}
      </div>
      <div className={estilos.velo} />
      <div className={estilos.vineta} />
    </div>
  );
}

/** Solo se vuelve a pintar cuando el cielo cambia de verdad (cada 0,5 % de la canción; 1 % en modo ligero). */
export const Fondo = memo(FondoBase);
