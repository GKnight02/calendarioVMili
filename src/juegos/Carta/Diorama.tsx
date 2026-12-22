import type { CSSProperties, ReactNode } from 'react';
import { Caballero } from '../../componentes/Caballero/Caballero';
import { Sprite } from '../../sprites/Sprite';
import estilos from './Diorama.module.css';

/** Posición (en % del ancho), altura desde el suelo y turno de entrada de una pieza. */
const en = (x: number, y = 0, i = 0) => ({ '--x': `${x}%`, '--y': `${y}px`, '--i': i }) as CSSProperties;

function Pieza({ dibujo, x, y, i, escala = 3, clase = estilos.brota }: { dibujo: string; x: number; y?: number; i?: number; escala?: number; clase?: string }) {
  return (
    <span className={`${estilos.pieza} ${clase}`} style={en(x, y, i)}>
      <Sprite dibujo={dibujo} escala={escala} />
    </span>
  );
}

/** Corazones que suben en fila. */
function Corazones({ x, cuantos = 4, desde = 0 }: { x: number; cuantos?: number; desde?: number }) {
  return (
    <>
      {Array.from({ length: cuantos }, (_, i) => (
        <Pieza key={i} dibujo="corazon" x={x + ((i % 3) - 1) * 9} y={34} i={desde + i * 3} escala={2} clase={estilos.sube} />
      ))}
    </>
  );
}

/** Ocho escenas, una por página de la carta. Si hubiera más páginas, se repiten. */
const ESCENAS: { nombre: string; escena: ReactNode }[] = [
  {
    // «Querida Milagros»: llega el sobre volando y florece un jardín.
    nombre: 'jardin',
    escena: (
      <>
        <Pieza dibujo="girasol" x={12} i={2} />
        <Pieza dibujo="tulipan" x={25} i={4} />
        <Pieza dibujo="margarita" x={75} i={5} />
        <Pieza dibujo="girasol" x={88} i={3} />
        <Pieza dibujo="sobre" x={50} y={46} escala={4} clase={estilos.vuela} />
        <Pieza dibujo="mariposa" x={34} y={66} i={4} escala={2} clase={estilos.revolotea} />
        <Pieza dibujo="mariposa" x={68} y={78} i={9} escala={2} clase={estilos.revolotea} />
      </>
    ),
  },
  {
    // La carta escrita a la luz de una vela.
    nombre: 'escritorio',
    escena: (
      <>
        <span className={estilos.mesa} />
        <span className={estilos.halo} style={en(20, 48)} />
        <Pieza dibujo="vela" x={20} y={36} />
        <Pieza dibujo="carta" x={52} y={36} i={2} escala={4} />
        <span className={estilos.tinta}>
          <i />
          <i />
          <i />
        </span>
        <Pieza dibujo="lapiz" x={68} y={46} clase={estilos.escribe} />
        <Pieza dibujo="taza" x={86} y={36} i={3} />
      </>
    ),
  },
  {
    // La puerta cerrada y la llave correcta.
    nombre: 'puerta',
    escena: (
      <>
        <span className={estilos.vano}>
          <span className={estilos.luz} />
          <span className={estilos.puerta} />
        </span>
        <Pieza dibujo="candado" x={50} y={40} clase={estilos.cae} />
        <Pieza dibujo="llave" x={50} y={44} clase={estilos.gira} />
        <Corazones x={50} cuantos={5} desde={11} />
      </>
    ),
  },
  {
    // Altibajos: los dos caminan juntos, subiendo y bajando.
    nombre: 'camino',
    escena: (
      <>
        <span className={estilos.escalones} />
        <Pieza dibujo="luna" x={84} y={98} clase={estilos.flota} />
        <span className={estilos.caminantes}>
          <Sprite dibujo="caballero_espalda" escala={2} />
          <Sprite dibujo="princesa_espalda" escala={2} />
          <Sprite dibujo="corazon" escala={2} className={estilos.entreLosDos} />
        </span>
      </>
    ),
  },
  {
    // Algo especial que vale la pena descubrir: dos estrellas se encuentran.
    nombre: 'encuentro',
    escena: (
      <>
        <Pieza dibujo="estrella" x={50} y={66} clase={estilos.desdeIzq} />
        <Pieza dibujo="estrella" x={50} y={66} clase={estilos.desdeDer} />
        <span className={estilos.halo} style={en(50, 74)} />
        <Pieza dibujo="corazon" x={50} y={50} i={14} escala={5} clase={estilos.nace} />
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={estilos.rayo} style={{ '--a': `${i * 36}deg`, '--i': i % 2 } as CSSProperties} />
        ))}
      </>
    ),
  },
  {
    // El regalo bajo el arbolito.
    nombre: 'arbol',
    escena: (
      <>
        <Pieza dibujo="arbolito" x={50} escala={6} />
        {[
          [46, 30],
          [55, 38],
          [50, 52],
          [43, 48],
          [57, 22],
          [52, 68],
        ].map(([x, y], i) => (
          <span key={i} className={estilos.foco} style={en(x, y, i)} />
        ))}
        <Pieza dibujo="regalo" x={26} i={3} clase={estilos.salta} />
        <Pieza dibujo="regalo" x={74} i={6} clase={estilos.salta} />
        <Pieza dibujo="calcetin" x={10} y={40} i={5} />
        <Pieza dibujo="campana" x={90} y={70} i={4} clase={estilos.columpia} />
      </>
    ),
  },
  {
    // Feliz Navidad: trineo por el cielo y fuegos artificiales.
    nombre: 'navidad',
    escena: (
      <>
        <Pieza dibujo="luna" x={82} y={94} clase={estilos.flota} />
        <Pieza dibujo="arbolito" x={16} i={1} escala={4} />
        <Pieza dibujo="regalo" x={30} i={4} />
        <Pieza dibujo="muneco" x={80} i={3} />
        <Pieza dibujo="arbolito_b" x={62} i={2} />
        <span className={estilos.trineo}>
          <Sprite dibujo="trineo" escala={2} />
          <Sprite dibujo="reno" escala={2} />
        </span>
        {[
          [30, 96, 0],
          [56, 80, 5],
          [70, 108, 9],
        ].map(([x, y, i]) => (
          <span key={x} className={estilos.fuego} style={en(x, y, i)} />
        ))}
      </>
    ),
  },
  {
    // Con cariño: el caballero G ofrece su rosa.
    nombre: 'caballero',
    escena: (
      <>
        <span className={estilos.halo} style={en(50, 40)} />
        <span className={`${estilos.pieza} ${estilos.brota}`} style={en(50)}>
          <Caballero guion="entrada" escala={3} />
        </span>
        <Pieza dibujo="rosa" x={24} i={3} />
        <Pieza dibujo="girasol" x={76} i={5} />
        <Corazones x={30} cuantos={3} />
        <Corazones x={70} cuantos={3} desde={2} />
      </>
    ),
  },
];

/** Escenario animado sobre la hoja: ilustra lo que cuenta la página. Es solo decorado. */
export function Diorama({ pagina }: { pagina: number }) {
  const { nombre, escena } = ESCENAS[pagina % ESCENAS.length];
  return (
    <div key={pagina} className={estilos.diorama} data-escena={nombre} aria-hidden="true">
      {escena}
      <span className={estilos.suelo} />
      <span className={estilos.telonIzq} />
      <span className={estilos.telonDer} />
    </div>
  );
}
