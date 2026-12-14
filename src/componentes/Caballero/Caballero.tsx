import { useEffect, useState, type CSSProperties } from 'react';
import { Sprite } from '../../sprites/Sprite';
import estilos from './Caballero.module.css';

/** Cada guion es una lista de [cuadro, milisegundos]. Se repite en bucle desde `desde`. */
type Paso = [string, number];
type Guion = { pasos: Paso[]; desde: number };

const REPOSO: Paso[] = [
  ['caballero_a', 700],
  ['caballero_b', 700],
  ['caballero_c', 600],
  ['caballero_b', 500],
  ['caballero_parpadeo', 140],
  ['caballero_a', 800],
  ['caballero_saluda', 260],
  ['caballero_saluda2', 260],
  ['caballero_saluda', 260],
  ['caballero_saluda2', 260],
  ['caballero_feliz', 500],
  ['caballero_espada', 700],
  ['caballero_feliz', 400],
];

const GUIONES = {
  /** Reposo con vida: respira, parpadea, saluda y alza la espada. */
  reposo: { pasos: REPOSO, desde: 0 },
  /** Llega: reverencia, ofrece su rosa y sigue en reposo. */
  entrada: {
    pasos: [['caballero_reverencia', 900], ['caballero_a', 200], ['caballero_rosa', 650], ['caballero_rosa2', 650], ['caballero_rosa', 650], ['caballero_rosa2', 650], ...REPOSO],
    desde: 6,
  },
  /** Celebra con la espada en alto. */
  celebra: {
    pasos: [['caballero_espada', 420], ['caballero_feliz', 260], ['caballero_espada', 420], ['caballero_saluda', 240], ['caballero_saluda2', 240]],
    desde: 0,
  },
  /** Niega con la cabeza: «no se hace trampa». */
  niega: {
    pasos: [
      ['caballero_niega_centro', 350],
      ['caballero_niega_izq1', 70],
      ['caballero_niega_izq', 220],
      ['caballero_niega_izq1', 70],
      ['caballero_niega_centro', 60],
      ['caballero_niega_der1', 70],
      ['caballero_niega_der', 220],
      ['caballero_niega_der1', 70],
      ['caballero_niega_centro', 60],
      ['caballero_niega_izq1', 70],
      ['caballero_niega_izq', 220],
      ['caballero_niega_izq1', 70],
      ['caballero_niega_centro', 60],
      ['caballero_niega_der1', 70],
      ['caballero_niega_der', 220],
      ['caballero_niega_der1', 70],
      ['caballero_niega_centro', 500],
    ],
    desde: 0,
  },
} satisfies Record<string, Guion>;

export type GuionCaballero = keyof typeof GUIONES;

function sinMovimiento() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

type Props = {
  guion?: GuionCaballero;
  escala?: number;
  className?: string;
  /** Si es true, un toque lo hace saltar y alzar la espada. */
  interactivo?: boolean;
};

/**
 * El caballero G, vivo: cambia de pose en un bucle, sube y baja al respirar,
 * y al tocarlo salta. Con movimiento reducido se queda en su pose de reposo.
 */
export function Caballero({ guion = 'reposo', escala = 3, className, interactivo }: Props) {
  const [paso, setPaso] = useState(0);
  const [salto, setSalto] = useState(0);
  const [propio, setPropio] = useState<GuionCaballero | null>(null);
  const actual: Guion = GUIONES[propio ?? guion];

  // Al cambiar de guion se vuelve a empezar.
  useEffect(() => setPaso(0), [guion, propio]);

  useEffect(() => {
    if (sinMovimiento()) return;
    const [, ms] = actual.pasos[paso] ?? actual.pasos[0];
    const id = window.setTimeout(() => {
      const siguiente = paso + 1;
      if (siguiente >= actual.pasos.length) {
        if (propio) setPropio(null);
        else setPaso(actual.desde);
      } else setPaso(siguiente);
    }, ms);
    return () => window.clearTimeout(id);
  }, [paso, actual, propio]);

  const cuadro = sinMovimiento() ? 'caballero_a' : (actual.pasos[paso] ?? actual.pasos[0])[0];

  function tocar() {
    if (!interactivo) return;
    setSalto((n) => n + 1);
    setPropio('celebra');
  }

  const cuerpo = (
    <span key={salto} className={`${estilos.cuerpo} ${salto ? estilos.salta : ''}`}>
      <Sprite dibujo={cuadro} escala={escala} titulo="El caballero G" />
    </span>
  );

  return (
    <span className={`${estilos.caballero} ${className ?? ''}`} style={{ '--escala': escala } as CSSProperties}>
      {interactivo ? (
        <button type="button" className={estilos.boton} onClick={tocar} aria-label="Saludar al caballero G">
          {cuerpo}
        </button>
      ) : (
        cuerpo
      )}
      <span className={estilos.sombra} aria-hidden="true" />
    </span>
  );
}
