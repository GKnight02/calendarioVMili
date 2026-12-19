import { memo, type CSSProperties } from 'react';
import { Sprite } from '../../../sprites/Sprite';
import estilos from './Parque.module.css';

/**
 * El parque de las fotos: una plaza redonda de concreto con pérgolas de madera y techo blanco,
 * bancas de hierro y listones, un flamboyán que atraviesa el techo (flores rojas y vainas oscuras
 * colgando), un sauce, farolas negras con panel solar y, detrás, la losa deportiva con su muro rojo.
 * Todo se mide en "up" (--up) desde el centro de la plaza, así la composición no se deforma.
 */
type Mancha = [l: number, b: number, w: number, h: number, t: number];
type Racimo = [l: number, b: number, s: number];

const FOLLAJE_CENTRO: Mancha[] = [
  [0, 8, 36, 66, 0.5], [20, 0, 40, 78, 0.15], [46, 4, 38, 74, 0.45],
  [68, 10, 32, 70, 0.25], [10, 40, 42, 56, 0.7], [48, 46, 40, 52, 0.35],
];
const RACIMOS_CENTRO: Racimo[] = [
  [72, 50, 3.6], [80, 34, 3], [86, 56, 3.2], [62, 60, 2.6], [90, 40, 2.4],
  [4, 38, 2.6], [12, 56, 2.2], [34, 66, 2], [52, 70, 2.4], [94, 66, 2],
];
const FOLLAJE_DER: Mancha[] = [
  [0, 14, 44, 70, 0.3], [30, 0, 50, 86, 0.1], [56, 18, 44, 70, 0.5], [16, 46, 50, 52, 0.4],
];
const RACIMOS_DER: Racimo[] = [
  [10, 62, 3.4], [24, 70, 3], [40, 76, 3.4], [58, 66, 3.2], [74, 72, 3], [86, 58, 3.4],
  [30, 46, 2.8], [66, 44, 3], [50, 52, 2.4], [92, 40, 2.6], [6, 38, 2.4], [44, 30, 2.2],
];

type PropsFlamboyan = { x: number; ancho: number; bajo: number; alto: number; follaje: Mancha[]; racimos: Racimo[]; vainas: number; semilla: number };

/** Copa de flamboyán: follaje oscuro, racimos rojo anaranjado y una cortina de vainas que se mece. */
function Flamboyan({ x, ancho, bajo, alto, follaje, racimos, vainas, semilla }: PropsFlamboyan) {
  return (
    <div className={estilos.flam} style={{ '--x': x, '--w': ancho, '--b': bajo, '--h': alto } as CSSProperties}>
      {follaje.map(([l, b, w, h, t], i) => (
        <b key={i} className={estilos.follaje} style={{ left: `${l}%`, bottom: `${b}%`, width: `${w}%`, height: `${h}%`, '--t': t } as CSSProperties} />
      ))}
      {Array.from({ length: vainas }, (_, i) => (
        <i
          key={i}
          className={estilos.vaina}
          style={{
            left: `${(i * 37 + semilla * 11) % 86 + 7}%`,
            top: `${40 + ((i * 7 + semilla) % 26)}%`,
            height: `calc(var(--up) * ${(1.5 + (((i * 13 + semilla) % 10) * 0.3)).toFixed(2)})`,
            animationDuration: `${(4 + (i % 5) * 0.7).toFixed(1)}s`,
            animationDelay: `${-((i * 3) % 7) * 0.9}s`,
          }}
        />
      ))}
      {racimos.map(([l, b, s], i) => (
        <u key={i} className={estilos.racimo} style={{ left: `${l}%`, bottom: `${b}%`, '--s': s, animationDelay: `${-i * 0.7}s` } as CSSProperties} />
      ))}
    </div>
  );
}

function Tronco({ x, bajo, alto, ancho, ramas }: { x: number; bajo: number; alto: number; ancho: number; ramas: [angulo: number, largo: number][] }) {
  return (
    <div className={estilos.tronco} style={{ '--x': x, '--b': bajo, '--h': alto, '--w': ancho } as CSSProperties}>
      <i />
      {ramas.map(([a, l], k) => (
        <b key={k} style={{ '--a': `${a}deg`, '--l': l } as CSSProperties} />
      ))}
    </div>
  );
}

const POSTES_TRAS = [-25, -15, -5, 5, 15, 25];
const POSTES_FRENTE = [-27, -17, -8, 12, 21, 27];
const BANCOS = [
  { x: -25, y: 3.6, s: 0.8 }, { x: -14, y: 3.6, s: 0.8 }, { x: 6, y: 3.6, s: 0.8 }, { x: 16, y: 3.6, s: 0.8 },
  { x: -5, y: 2, s: 1.3 }, { x: 13, y: 2, s: 1.15 },
];
const LAMPARAS = [
  { x: -30, y: 2.4, h: 15 }, { x: 9, y: 3.2, h: 14 }, { x: 30, y: 2, h: 15 }, { x: -13, y: 4.4, h: 9 },
];

function Lampara({ x, y, h }: { x: number; y: number; h: number }) {
  return (
    <div className={estilos.lampara} style={{ '--x': x, '--y': y, '--h': h } as CSSProperties}>
      <s className={estilos.cono} />
      <i className={estilos.poste} />
      <b className={estilos.tapa} />
      <u className={estilos.luz} />
      <s className={estilos.charco} />
    </div>
  );
}

function ParqueBase() {
  return (
    <div className={estilos.parque}>
      <div className={estilos.plaza} />
      <div className={estilos.sombraSuelo} />

      {POSTES_TRAS.map((x) => (
        <i key={x} className={estilos.posteTras} style={{ '--x': x } as CSSProperties} />
      ))}
      {BANCOS.filter((b) => b.y > 3).map((b) => (
        <i key={b.x} className={estilos.banco} style={{ '--x': b.x, '--y': b.y, '--s': b.s } as CSSProperties} />
      ))}
      <i className={`${estilos.persona} ${estilos.sentada}`} style={{ '--x': -22.4, '--y': 4, '--c': 'var(--azul-claro)' } as CSSProperties} />

      <div className={estilos.techo} />
      <div className={estilos.viga} />

      <Tronco x={0.4} bajo={2.6} alto={14} ancho={3.4} ramas={[[-34, 8], [30, 8.6], [-8, 7]]} />
      <Flamboyan x={-27} ancho={54} bajo={14.6} alto={8} follaje={FOLLAJE_CENTRO} racimos={RACIMOS_CENTRO} vainas={46} semilla={3} />

      {/* La pareja de la banca del centro, de espaldas: asoman sobre el respaldo (van antes de la banca para quedar detrás) */}
      <div className={`${estilos.pareja} ${estilos.caballero}`} style={{ '--x': -3.5 } as CSSProperties}>
        <Sprite dibujo="caballero_espalda" className={estilos.cuerpo} />
        <Sprite dibujo="rubor_espalda" className={`${estilos.efecto} ${estilos.cuerpo} ${estilos.rubor}`} />
        <Sprite dibujo="gotita" className={`${estilos.efecto} ${estilos.gota}`} />
      </div>
      <div className={`${estilos.pareja} ${estilos.princesa}`} style={{ '--x': 0.3 } as CSSProperties}>
        <Sprite dibujo="princesa_espalda" className={estilos.cuerpo} />
      </div>
      {/* Conversan (ciclo de 16 s), los dos hablan:
          acto 1: él le habla (globo), ella se ríe (rayitas) y le salen corazones;
          acto 2: ella le habla (globo y un corazón que viaja hasta él), y él se sonroja y se ríe en una nubecita. */}
      <div className={`${estilos.efecto} ${estilos.burbuja} ${estilos.burbujaEl}`} aria-hidden="true">
        <Sprite dibujo="burbuja_dialogo" className={estilos.burbujaDibujo} />
        <i />
        <i />
        <i />
      </div>
      <Sprite dibujo="marcas_risa" className={`${estilos.efecto} ${estilos.risa}`} />
      <Sprite dibujo="corazon_mini" className={`${estilos.efecto} ${estilos.corazonito} ${estilos.deElla}`} />
      <Sprite dibujo="corazon_mini" className={`${estilos.efecto} ${estilos.corazonito} ${estilos.deElla} ${estilos.deElla2}`} />
      <div className={`${estilos.efecto} ${estilos.burbuja} ${estilos.burbujaElla}`} aria-hidden="true">
        <Sprite dibujo="burbuja_dialogo" className={estilos.burbujaDibujo} />
        <i />
        <i />
        <i />
      </div>
      <Sprite dibujo="corazon_mini" className={`${estilos.efecto} ${estilos.mensaje}`} />
      <div className={`${estilos.efecto} ${estilos.nube}`} aria-hidden="true">
        <Sprite dibujo="nubecita" className={estilos.nubeDibujo} />
        <Sprite dibujo="cara_risa" className={`${estilos.cara} ${estilos.caraA}`} />
        <Sprite dibujo="cara_rubor" className={`${estilos.cara} ${estilos.caraB}`} />
        <Sprite dibujo="brillito" className={`${estilos.brillo} ${estilos.brillo1}`} />
        <Sprite dibujo="brillito" className={`${estilos.brillo} ${estilos.brillo2}`} />
        <Sprite dibujo="brillito" className={`${estilos.brillo} ${estilos.brillo3}`} />
      </div>
      <Sprite dibujo="corazon_mini" className={`${estilos.efecto} ${estilos.corazonito} ${estilos.deNube}`} />
      <Sprite dibujo="corazon_mini" className={`${estilos.efecto} ${estilos.corazonito} ${estilos.deNube} ${estilos.deNube2}`} />
      {BANCOS.filter((b) => b.y < 3).map((b) => (
        <i key={b.x} className={estilos.banco} style={{ '--x': b.x, '--y': b.y, '--s': b.s } as CSSProperties} />
      ))}
      <i className={`${estilos.persona} ${estilos.sentada}`} style={{ '--x': 17.6, '--y': 2.7, '--c': 'var(--fresa)' } as CSSProperties} />
      <i className={estilos.nino} />

      {POSTES_FRENTE.map((x) => (
        <i key={x} className={estilos.posteFrente} style={{ '--x': x } as CSSProperties} />
      ))}

      {/* Flamboyán grande de la derecha y árbol oscuro de la izquierda, que enmarcan la escena */}
      <Tronco x={28} bajo={2.2} alto={15} ancho={3} ramas={[[-26, 9], [22, 8]]} />
      <Flamboyan x={18} ancho={28} bajo={14.6} alto={8} follaje={FOLLAJE_DER} racimos={RACIMOS_DER} vainas={26} semilla={7} />

      <div className={estilos.arbolIzq}>
        <i className={estilos.troncoIzq} />
        <b className={estilos.copaIzq} />
        <b className={`${estilos.copaIzq} ${estilos.copaIzq2}`} />
      </div>

      {LAMPARAS.map((l) => (
        <Lampara key={l.x} {...l} />
      ))}
    </div>
  );
}
export const Parque = memo(ParqueBase);

/* ---------- Detrás de la plaza: edificios blancos, el muro rojo de la losa, la portería y el sauce ---------- */
const HEBRAS = Array.from({ length: 26 }, (_, i) => ({
  l: 1 + i * 3.7,
  top: 40 + ((i * 7) % 11),
  h: 22 + ((i * 11) % 26),
  t: (i % 5) / 5,
  d: -((i * 3) % 11) * 0.7,
}));
const NINOS = [
  { x: -31, c: 'var(--hueso)' }, { x: -24, c: 'var(--fresa)' }, { x: 3, c: 'var(--hueso)' }, { x: 24, c: 'var(--azul-claro)' },
];

function ParqueFondoBase() {
  return (
    <div className={estilos.fondoParque}>
      <div className={estilos.ancla}>
      <div className={estilos.edificio} style={{ '--x': -40, '--w': 22, '--h': 10 } as CSSProperties} />
      <div className={estilos.edificio} style={{ '--x': 14, '--w': 24, '--h': 7.4 } as CSSProperties} />

      <div className={estilos.techoCancha}>
        <i />
        <i />
        <i />
      </div>
      <b className={estilos.porteria} />

      <div className={estilos.sauce}>
        <i className={estilos.troncoSauce} />
        <b className={estilos.copaSauce} />
        {HEBRAS.map((h, i) => (
          <s key={i} style={{ left: `${h.l}%`, top: `${h.top}%`, height: `${h.h}%`, '--t': h.t, animationDelay: `${h.d}s` } as CSSProperties} />
        ))}
      </div>

      <div className={estilos.muro} />
      {NINOS.map((n) => (
        <i key={n.x} className={estilos.chico} style={{ '--x': n.x, '--c': n.c } as CSSProperties} />
      ))}
      </div>
    </div>
  );
}
export const ParqueFondo = memo(ParqueFondoBase);
