import type { CSSProperties } from 'react';
import { lineaActiva, type LineaLetra } from './letra';
import { MENSAJES_INTRO } from './fotos';
import estilos from './Versos.module.css';

/**
 * Sitios de la pantalla donde aparece cada verso. sx, sy = punto (en vw / vh); ax, ay = qué parte del texto
 * se ancla ahí (%); ex, ey = desde dónde llega. Recorren todo el cuadro y las fotos se apartan hacia el lado opuesto.
 */
export type Sitio = { sx: number; sy: number; ax: number; ay: number; al: 'left' | 'center' | 'right'; ex: number; ey: number; giro: number; ancho: number };
export const SITIOS: Sitio[] = [
  { sx: 3, sy: 93, ax: 0, ay: -100, al: 'left', ex: -30, ey: 6, giro: -2, ancho: 40 },
  { sx: 97, sy: 93, ax: -100, ay: -100, al: 'right', ex: 30, ey: 6, giro: 2, ancho: 40 },
  { sx: 50, sy: 93, ax: -50, ay: -100, al: 'center', ex: 0, ey: 10, giro: 0, ancho: 64 },
  { sx: 3, sy: 52, ax: 0, ay: -50, al: 'left', ex: -30, ey: 0, giro: -2, ancho: 28 },
  { sx: 97, sy: 52, ax: -100, ay: -50, al: 'right', ex: 30, ey: 0, giro: 2, ancho: 28 },
];
/** Orden: esquina inferior izquierda, derecha, centro inferior y los dos lados medios, alternando. */
const ORDEN = [2, 0, 1, 3, 4, 2, 1, 0, 4, 3, 2, 0, 3, 1, 4];
export const sitioDe = (indice: number): Sitio => SITIOS[ORDEN[((indice % ORDEN.length) + ORDEN.length) % ORDEN.length]];
const ENTRADAS = ['entraDeslizar', 'entraCaer', 'entraZoom'];
/** Cinco diseños de letra que se turnan: cada verso se ve distinto. */
const ESTILOS = ['pixel', 'neon', 'historieta', 'dorado', 'hielo'];
const MAX_REVELADO_MS = 4500;
const REVELADO_RAPIDO_MS = 2200;
/** Parte del hueco entre versos en que saltan las palabras (menos = más rápido). */
const RITMO_VERSO = 0.7;
/** El último renglón ("Alguien que deberías conocer", solo) salta aún más rápido que el estribillo. */
const REVELADO_FINAL_MS = 1500;
const RITMO_MENSAJE = 0.85;

function Verso({ linea, siguienteMs, ms, indice, sale }: { linea: LineaLetra; siguienteMs: number; ms: number; indice: number; sale: boolean }) {
  const palabras = linea.es.split(/\s+/).filter(Boolean);
  // Todo verso que diga "conocer" (el estribillo) se pinta más rápido que el resto.
  const rapida = /conocer/i.test(linea.es);
  const final = /^alguien que deber/i.test(linea.es);
  const duracion = final ? REVELADO_FINAL_MS : rapida ? REVELADO_RAPIDO_MS : Math.min(Math.max(siguienteMs - linea.ms, 800), MAX_REVELADO_MS) * (linea.original ? RITMO_VERSO : RITMO_MENSAJE);
  const cantadas = sale ? palabras.length : Math.min(palabras.length, Math.ceil(((ms - linea.ms) / duracion) * palabras.length));
  const t = sitioDe(indice);
  const posicion = { '--sx': `${t.sx}vw`, '--sy': `${t.sy}vh`, '--ax': `${t.ax}%`, '--ay': `${t.ay}%`, '--ex': `${t.ex}vw`, '--ey': `${t.ey}vh`, '--giro': `${t.giro}deg`, '--ancho': `${t.ancho}vw`, textAlign: t.al } as CSSProperties;
  return (
    <div className={`${estilos.verso} ${estilos[ENTRADAS[(indice + Math.floor(indice / 3)) % ENTRADAS.length]]} ${estilos[`e_${ESTILOS[(indice * 2 + 1) % ESTILOS.length]}`]} ${sale ? estilos.sale : ''}`} style={posicion}>
      <div className={estilos.respira}>
        <p className={estilos.es}>
          {palabras.map((p, i) => (
            <span key={i} className={`${estilos.palabra} ${i < cantadas ? estilos.cantada : ''}`} style={{ '--w': i, '--o': i % 2 ? 1 : -1 } as CSSProperties}>
              {p}
            </span>
          ))}
        </p>
        {linea.original && linea.original !== linea.es && <p className={estilos.original}>{linea.original}</p>}
      </div>
    </div>
  );
}

function Mensajes({ ms }: { ms: number }) {
  const i = MENSAJES_INTRO.findIndex((m) => ms >= m.desde && ms < m.hasta + 800);
  if (i < 0) return null;
  const m = MENSAJES_INTRO[i];
  const linea: LineaLetra = { ms: m.desde, es: m.texto, original: '' };
  return (
    <div className={`${estilos.mensaje} ${ms >= m.hasta ? estilos.mensajeSale : ''}`}>
      <Verso key={i} linea={linea} siguienteMs={m.hasta} ms={ms} indice={0} sale={ms >= m.hasta} />
    </div>
  );
}

export function Versos({ lineas, ms }: { lineas: LineaLetra[]; ms: number }) {
  const activa = lineaActiva(lineas, ms);
  const sigMs = (i: number) => lineas[i + 1]?.ms ?? lineas[i].ms + 3000;
  return (
    <div className={estilos.letra}>
      <Mensajes ms={ms} />
      {activa > 0 && lineas[activa - 1].es && <Verso key={activa - 1} linea={lineas[activa - 1]} siguienteMs={sigMs(activa - 1)} ms={ms} indice={activa - 1} sale />}
      {activa >= 0 && lineas[activa].es && <Verso key={activa} linea={lineas[activa]} siguienteMs={sigMs(activa)} ms={ms} indice={activa} sale={false} />}
    </div>
  );
}
