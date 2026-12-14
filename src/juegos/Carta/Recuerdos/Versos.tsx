import type { CSSProperties } from 'react';
import { lineaActiva, type LineaLetra } from './letra';
import { MENSAJES_INTRO } from './fotos';
import estilos from './Versos.module.css';

/** Sitios de la pantalla donde aparece cada verso; van rotando para que la letra recorra todo el cuadro. */
const ORDEN = [0, 1, 2, 3, 4, 5, 6, 2, 5, 3];
const MAX_REVELADO_MS = 4500;

function Verso({ linea, siguienteMs, ms, indice, sale }: { linea: LineaLetra; siguienteMs: number; ms: number; indice: number; sale: boolean }) {
  const palabras = linea.es.split(/\s+/).filter(Boolean);
  const duracion = Math.min(Math.max(siguienteMs - linea.ms, 800), MAX_REVELADO_MS) * 0.85;
  const cantadas = sale ? palabras.length : Math.min(palabras.length, Math.ceil(((ms - linea.ms) / duracion) * palabras.length));
  return (
    <div className={`${estilos.verso} ${estilos[`sitio${ORDEN[indice % ORDEN.length]}`]} ${sale ? estilos.sale : ''}`}>
      <div className={estilos.respira}>
        <p className={estilos.es}>
          {palabras.map((p, i) => (
            <span key={i} className={`${estilos.palabra} ${i < cantadas ? estilos.cantada : ''}`} style={{ '--w': i } as CSSProperties}>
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
