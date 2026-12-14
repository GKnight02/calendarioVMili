import type { CSSProperties } from 'react';
import { Flotantes, type PiezaFlotante } from '../Flotantes/Flotantes';
import estilos from './Trasfondo.module.css';

const FLOTANTES: PiezaFlotante[] = [
  { sprite: 'estrella', x: 3, y: 8, prof: 16, escala: 2, dur: 5, gira: true },
  { sprite: 'mariposa', x: 91, y: 22, prof: 44, escala: 3, dur: 8 },
  { sprite: 'corazon', x: 4, y: 48, prof: 36, escala: 2, dur: 6 },
  { sprite: 'estrella', x: 94, y: 56, prof: 12, escala: 1, dur: 4, gira: true },
  { sprite: 'girasol', x: 6, y: 80, prof: 52, escala: 3, dur: 7 },
  { sprite: 'luna', x: 90, y: 84, prof: 30, escala: 2, dur: 9 },
];

/** Motas de polvo en dos capas de profundidad: suben despacio por la luz y se apagan al llegar arriba. */
function motas(cantidad: number, semilla: number) {
  return Array.from({ length: cantidad }, (_, i) => ({
    x: (i * 37 + semilla) % 100,
    dur: 9 + ((i * 5 + semilla) % 9),
    retraso: -((i * 3 + semilla) % 14),
    vaiven: 8 + ((i * 7) % 22),
    color: i % 3 === 0 ? 'var(--girasol)' : i % 3 === 1 ? 'var(--hueso)' : 'var(--azul-claro)',
    grande: i % 5 === 0,
  }));
}

const LEJOS = motas(14, 11);
const CERCA = motas(9, 53);

function Polvo({ lista, clase }: { lista: ReturnType<typeof motas>; clase: string }) {
  return (
    <div className={`${estilos.polvo} ${clase}`}>
      {lista.map((m, i) => (
        <span
          key={i}
          className={m.grande ? estilos.grande : undefined}
          style={{ left: `${m.x}%`, '--dur': `${m.dur}s`, '--retraso': `${m.retraso}s`, '--vaiven': `${m.vaiven}px`, '--color': m.color } as CSSProperties}
        />
      ))}
    </div>
  );
}

/**
 * Lo que hay detrás del estante: haces de luz, un suelo en perspectiva que avanza despacio, un foco
 * que sigue al puntero, polvo en suspensión y sprites flotando a distintas profundidades.
 * Usa --px y --py del ancestro (hooks/usePuntero). Es decoración pura.
 */
export function Trasfondo() {
  return (
    <div className={estilos.trasfondo} aria-hidden="true">
      <span className={estilos.foco} />
      <div className={estilos.rayos}>
        <span />
        <span />
        <span />
      </div>
      <div className={estilos.suelo}>
        <span className={estilos.rejilla} />
        <span className={estilos.charco} />
      </div>
      <Polvo lista={LEJOS} clase={estilos.lejos} />
      <Flotantes piezas={FLOTANTES} />
      <Polvo lista={CERCA} clase={estilos.cerca} />
    </div>
  );
}
