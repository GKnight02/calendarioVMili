import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { PALETA } from '../../sprites/paleta';
import { tocar } from '../../hooks/useSonido';
import { Cabina } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, useEnvio } from '../comun';
import estilos from './Ruleta.module.css';

/** De 2 a 12 opciones; "gana" es el índice donde siempre termina (el premio real es el del día). */
type Config = { enunciado: string; opciones: string[]; gana?: number };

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
    const o = (config.opciones ?? []).filter(Boolean).slice(0, 12);
    while (o.length < 2) o.push('Sorpresa');
    return o;
  }, [config.opciones]);
  const n = opciones.length;
  const gana = Math.min(n - 1, Math.max(0, config.gana ?? 0));
  const gajo = 360 / n;
  const lienzo = useRef<HTMLCanvasElement>(null);
  const rueda = useRef<HTMLDivElement>(null);
  const zona = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<'quieta' | 'girando' | 'lista'>('quieta');
  const [golpe, setGolpe] = useState(0);
  const { aviso, enviar } = useEnvio();
  const { efectos, lanzar } = useEfectos();
  const animacion = useRef(0);

  useEffect(() => {
    if (lienzo.current) pintarRueda(lienzo.current, n);
  });

  useEffect(() => () => cancelAnimationFrame(animacion.current), []);

  function girar() {
    if (estado !== 'quieta') return;
    setEstado('girando');
    tocar('arranque');
    const jitter = (Math.random() - 0.5) * gajo * 0.6;
    const final = 360 * 6 + (360 - (gana + 0.5) * gajo - jitter);
    const inicio = performance.now();
    let ultimoGajo = -1;
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / DURACION);
      // sale con impulso y frena despacito al final
      const e = 1 - Math.pow(1 - t, 4);
      const angulo = final * e;
      if (rueda.current) rueda.current.style.transform = `rotate(${angulo}deg)`;
      const bajo = Math.floor((((-angulo % 360) + 360) % 360) / gajo);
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
      window.setTimeout(() => void enviar(() => enviarPuntaje(1)), 1800);
    };
    animacion.current = requestAnimationFrame(paso);
  }

  return (
    <Cabina
      tema="feria"
      nombre="La ruleta"
      icono="estrella"
      dia={dia}
      como="Toca el centro de la rueda y mira dónde para."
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
            <canvas ref={lienzo} width={LADO} height={LADO} className={estilos.lienzo} aria-hidden="true" />
            {opciones.map((o, i) => (
              <span
                key={i}
                className={`${estilos.etiqueta} ${estado === 'lista' && i === gana ? estilos.ganadora : ''}`}
                style={
                  {
                    '--a': `${(i + 0.5) * gajo - 90}deg`,
                    color: COLORES[(n % 4 === 1 && i === n - 1 ? 2 : i) % 4][1],
                    fontSize: n > 8 ? 11 : n > 6 ? 13 : 15,
                  } as CSSProperties
                }
              >
                {o.length > 11 ? `${o.slice(0, 10)}…` : o}
              </span>
            ))}
          </div>
          <span key={golpe} className={`${estilos.puntero} ${golpe ? estilos.golpe : ''}`} aria-hidden="true" />
          <button type="button" className={estilos.centro} onClick={girar} disabled={estado !== 'quieta'}>
            {estado === 'quieta' ? 'Girar' : estado === 'girando' ? '...' : '¡Ya!'}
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
