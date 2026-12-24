import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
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

/** Alguien que camina: los 4 cuadros apilados se turnan por CSS y la sombra se queda en el suelo. */
function Caminante({ quien, clase }: { quien: 'caballero' | 'princesa' | 'princesa_frente'; clase: string }) {
  return (
    <span className={`${estilos.caminante} ${clase}`}>
      <span className={estilos.sombra} />
      <span className={estilos.cuadros}>
        {[0, 1, 2, 3].map((n) => (
          <Sprite key={n} dibujo={`paseo_${quien}_${n}`} escala={3} />
        ))}
      </span>
      <span className={estilos.polvo} />
    </span>
  );
}

/** Varios puntitos repartidos sin azar (mismo dibujo en cada visita). */
function Puntos({ n, clase }: { n: number; clase: string }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className={clase} style={{ left: `${(i * 37 + 9) % 96}%`, top: `${(i * 23 + 5) % 62}%`, '--i': i } as CSSProperties} />
      ))}
    </>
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
        {['girasol', 'tulipan', 'margarita', 'rosa', 'lirio', 'clavel', 'margarita', 'girasol'].map((flor, i) => (
          <Pieza key={i} dibujo={flor} x={[8, 19, 30, 41, 59, 70, 81, 92][i]} i={2 + ((i * 3) % 7)} escala={i % 3 === 0 ? 3 : 2} clase={estilos.flor} />
        ))}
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
        <span className={estilos.ventana}>
          <Sprite dibujo="luna" escala={2} />
          <Puntos n={8} clase={estilos.copito} />
        </span>
        <span className={estilos.mesa} />
        <Corazones x={52} cuantos={3} desde={6} />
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
        <span className={estilos.alfombra} />
        <Pieza dibujo="vela" x={22} i={2} escala={2} />
        <Pieza dibujo="vela" x={78} i={3} escala={2} />
        <span className={estilos.halo} style={en(22, 30)} />
        <span className={estilos.halo} style={en(78, 30)} />
        <Puntos n={12} clase={estilos.chispita} />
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
        <Pieza dibujo="luna" x={88} y={120} clase={estilos.flota} />
        <span className={estilos.nube} />
        <span className={`${estilos.nube} ${estilos.nubeB}`} />
        <span className={estilos.lomas} />
        <span className={estilos.escalones} />
        <Pieza dibujo="margarita" x={8} y={17} i={2} escala={2} clase={estilos.flor} />
        <Pieza dibujo="tulipan" x={50} i={4} escala={2} clase={estilos.flor} />
        <Pieza dibujo="girasol" x={94} y={25} i={5} escala={2} clase={estilos.flor} />
        <Caminante quien="princesa" clase={estilos.ella} />
        <Caminante quien="caballero" clase={estilos.el} />
        <span className={estilos.amor}>
          <Sprite dibujo="corazon" escala={2} />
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
        <Pieza dibujo="muneco" x={80} i={3} clase={estilos.salta} />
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
        <span className={`${estilos.pieza} ${estilos.galan}`} style={en(50)}>
          <Caballero guion="entrada" escala={3} />
        </span>
        <Caminante quien="princesa_frente" clase={estilos.llegaElla} />
        <Pieza dibujo="rosa" x={14} i={3} clase={estilos.flor} />
        <Pieza dibujo="girasol" x={88} i={5} clase={estilos.flor} />
        <Corazones x={24} cuantos={3} />
        <Corazones x={74} cuantos={4} desde={16} />
      </>
    ),
  },
];

/**
 * Escenario animado sobre la hoja: ilustra lo que cuenta la página. Es solo decorado.
 * Las escenas se dibujan en píxeles pequeños y se agrandan según el espacio que haya.
 */
export function Diorama({ pagina }: { pagina: number }) {
  const { nombre, escena } = ESCENAS[pagina % ESCENAS.length];
  const marco = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);

  useLayoutEffect(() => {
    const el = marco.current;
    if (!el) return;
    const medir = () => {
      const { clientWidth: w, clientHeight: h } = el;
      setZoom(w >= 520 && h >= 380 ? 2 : w >= 390 && h >= 270 ? 1.5 : 1);
    };
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, []);

  return (
    <div ref={marco} className={estilos.diorama} aria-hidden="true">
      <div key={pagina} className={estilos.lienzo} data-escena={nombre} style={{ '--zoom': zoom } as CSSProperties}>
        <Puntos n={16} clase={estilos.lucero} />
        {escena}
        <Puntos n={7} clase={estilos.luciernaga} />
        <span className={estilos.suelo} />
        <span className={estilos.telonIzq} />
        <span className={estilos.telonDer} />
      </div>
    </div>
  );
}
