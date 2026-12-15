import { memo, type CSSProperties } from 'react';
import { Sprite } from '../../../sprites/Sprite';
import estilos from './Escenarios.module.css';

/**
 * Los lugares del recorrido, en tres capas que se desplazan a distinta velocidad (paralaje):
 * cada capa tiene la ciudad a la izquierda y el parque a la derecha, y la cámara pasa de uno a otro.
 * Todo se mide en "u" (--u), así se ve igual de proporcionado en compu y en celular.
 */
function azar(semilla: number) {
  let s = semilla;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}
const entre = (r: () => number, a: number, b: number) => a + Math.floor(r() * (b - a + 1));

type Edificio = { cols: number; filas: number; tono: number; techo: number; ventanas: number[] };

function ciudad(semilla: number, anchoU: number): Edificio[] {
  const r = azar(semilla);
  const lista: Edificio[] = [];
  for (let x = 0; x < anchoU; ) {
    const cols = entre(r, 3, 6);
    const filas = entre(r, 4, 9);
    lista.push({
      cols,
      filas,
      tono: entre(r, 0, 2),
      techo: r() < 0.35 ? entre(r, 1, 2) : 0,
      ventanas: Array.from({ length: cols * filas }, () => Math.round(r() * 100) / 100),
    });
    x += cols * 1.7 + 1.7;
  }
  return lista;
}

const CIUDAD = ciudad(11, 140);
const SKYLINE = (() => {
  const r = azar(5);
  return Array.from({ length: 30 }, () => ({ w: entre(r, 3, 7), h: entre(r, 10, 26) }));
})();
const ARBOLES_LEJOS = (() => {
  // Silueta de arboleda lejana, en escalones
  let puntos = '0,20';
  for (let i = 0; i <= 100; i++) {
    const y = Math.round((20 - 8 - Math.sin(i * 0.33) * 2.2 - Math.sin(i * 0.9) * 1.2) * 2) / 2;
    puntos += ` ${i * 2},${y} ${i * 2 + 2},${y}`;
  }
  return `${puntos} 200,20`;
})();
const ARBOLES = (() => {
  const r = azar(23);
  return Array.from({ length: 17 }, (_, i) => ({ x: 253 + i * 4.2 + r() * 2, s: 7 + r() * 6, tono: Math.round(r() * 10) / 10 }));
})();
const FLORES = (() => {
  const r = azar(41);
  return Array.from({ length: 46 }, () => ({ x: 274 + r() * 124, y: r() * 2.2, c: entre(r, 0, 2), h: 0.7 + r() * 0.8 }));
})();


/* ---------- Capa lejana ---------- */
function LejosBase() {
  return (
    <div className={`${estilos.capa} ${estilos.lejos}`}>
      <div className={estilos.skyline}>
        {SKYLINE.map((e, i) => (
          <i key={i} style={{ '--w': e.w, '--h': e.h } as CSSProperties} />
        ))}
      </div>
      <div className={estilos.viaducto}>
        <i className={estilos.tren}>
          <s />
        </i>
      </div>
      <b className={estilos.torre}>
        <s />
      </b>

      <svg className={estilos.arboleda} viewBox="0 0 200 20" preserveAspectRatio="none" shapeRendering="crispEdges" aria-hidden="true">
        <polygon points={ARBOLES_LEJOS} />
      </svg>

      <svg className={estilos.noria} viewBox="0 0 100 112" aria-hidden="true">
        <path className={estilos.pata} d="M50 50 L28 112 M50 50 L72 112" />
        <g className={estilos.gira}>
          <circle className={estilos.aro} cx="50" cy="50" r="44" />
          <circle className={estilos.luces} cx="50" cy="50" r="44" />
          <circle className={estilos.aro} cx="50" cy="50" r="24" />
          <path className={estilos.radios} d="M50 6V94M6 50H94M19 19L81 81M81 19L19 81" />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            return (
              <g key={i} transform={`translate(${50 + Math.cos(a) * 44} ${50 + Math.sin(a) * 44})`}>
                <rect className={`${estilos.cabina} ${estilos[`cabina${i % 3}`]}`} x="-4" y="-2" width="8" height="8" />
              </g>
            );
          })}
        </g>
        <rect className={estilos.centro} x="46" y="46" width="8" height="8" />
      </svg>
    </div>
  );
}

/* ---------- Capa media: edificios con ventanas que se encienden y árboles ---------- */
function MedioBase() {
  return (
    <div className={`${estilos.capa} ${estilos.medio}`}>
      {[34, 98].map((x, i) => (
        <div key={x} className={estilos.grua} style={{ left: `${x}vw`, '--r': i } as CSSProperties}>
          <i className={estilos.torreGrua} />
          <b className={estilos.brazo}>
            <s className={estilos.cable} />
            <u className={estilos.carga} />
          </b>
          <em className={estilos.lucecita} />
        </div>
      ))}
      <div className={estilos.fila}>
        {CIUDAD.map((e, i) => (
          <div key={i} className={`${estilos.edificio} ${estilos[`tono${e.tono}`]} ${e.techo ? estilos[`techo${e.techo}`] : ''}`} style={{ '--c': e.cols } as CSSProperties}>
            {e.ventanas.map((t, k) => (
              <i key={k} style={{ '--t': t } as CSSProperties} />
            ))}
            <u className={estilos.lado} />
            {!e.techo && i % 4 === 1 && <em className={`${estilos.cartel} ${estilos[`cartel${i % 3}`]}`} />}
            {e.techo === 2 && (
              <s className={estilos.vapor}>
                <i />
                <i />
                <i />
              </s>
            )}
          </div>
        ))}
      </div>
      <div className={estilos.tienda}>
        <i className={estilos.vitrina} />
        <b className={estilos.toldo} />
        <s className={estilos.torreVerde}>
          <u />
        </s>
      </div>
      <Departamentos />
      <div className={estilos.valla}>
        <i />
        <b />
      </div>
      {ARBOLES.map((a, i) => (
        <div key={i} className={estilos.arbol} style={{ left: `${a.x}vw`, '--s': a.s, '--tono': a.tono } as CSSProperties}>
          <i className={estilos.tronco} />
          <b className={estilos.copa} />
          <b className={estilos.brillo} />
        </div>
      ))}
    </div>
  );
}

function Farola({ x }: { x: number }) {
  return (
    <div className={estilos.farola} style={{ left: `${x}vw` }}>
      <s className={estilos.cono} />
      <i className={estilos.poste} />
      <b className={estilos.foco} />
      <s className={estilos.charco} />
    </div>
  );
}

function Coche({ clase, color, sirena, x }: { clase: string; color: string; sirena?: boolean; x?: number }) {
  return (
    <div className={`${estilos.coche} ${clase}`} style={{ '--carro': color, ...(x === undefined ? {} : { left: `${x}vw` }) } as CSSProperties}>
      <i className={estilos.estela} />
      <i className={estilos.carroceria} />
      <i className={estilos.espejo} />
      <b className={estilos.haz} />
      {sirena && <s className={estilos.sirena} />}
    </div>
  );
}

/* ---------- El óvalo de la cruz: el lugar al que llega el recorrido ---------- */
const ARBUSTOS = [
  { x: 4, s: 3.4, t: 0 }, { x: 9, s: 2.6, t: 0.6 }, { x: 15, s: 3, t: 0.3 },
  { x: 34, s: 2.6, t: 0.5 }, { x: 39, s: 3.2, t: 0.1 }, { x: 44, s: 2.4, t: 0.7 },
];
function OvaloBase() {
  return (
    <div className={estilos.ovalo}>
      <div className={estilos.cespedOvalo} />
      <div className={estilos.arbol} style={{ left: 0, bottom: 'calc(var(--uo) * 2)', '--s': 10, '--tono': 0.25 } as CSSProperties}>
        <i className={estilos.tronco} />
        <b className={estilos.copa} />
        <b className={estilos.brillo} />
      </div>
      <div className={estilos.escalinata}>
        {[0, 1, 2, 3, 4].map((k) => (
          <i key={k} style={{ '--k': k } as CSSProperties} />
        ))}
      </div>
      <div className={estilos.cruz}>
        <s className={estilos.focoCruz} />
        <i className={estilos.fuste} />
        <b className={estilos.travesano} />
      </div>
      <i className={`${estilos.macizo} ${estilos.macizoIzq}`} />
      <i className={`${estilos.macizo} ${estilos.macizoDer}`} />
      {ARBUSTOS.map((a, i) => (
        <i key={i} className={estilos.arbusto} style={{ left: `calc(var(--uo) * ${a.x})`, '--s': a.s, '--tono': a.t } as CSSProperties} />
      ))}
      {[{ x: 6, r: 0 }, { x: 40, r: 1 }].map((p) => (
        <div key={p.x} className={estilos.agave} style={{ left: `calc(var(--uo) * ${p.x})`, '--r': p.r } as CSSProperties}>
          {[-52, -22, 6, 34, 60].map((a) => (
            <i key={a} style={{ '--a': `${a}deg` } as CSSProperties} />
          ))}
        </div>
      ))}
    </div>
  );
}
const Ovalo = memo(OvaloBase);

/* ---------- Los departamentos: bloques blancos de cinco pisos con torres salmón de escalera ---------- */
type Tono = 'cal' | 'cal2' | 'salmon';
type Planta = { tipo: 'rejas' | 'puerta' | 'porton' | 'puertaDoble'; x: number };
type Bloque = { w: number; p: number; tono: Tono; cols: number[]; planta: Planta; balcon?: boolean; parabola?: boolean; ancho?: number };
const BLOQUES: Bloque[] = [
  { w: 15, p: 5, tono: 'cal', cols: [14, 62], planta: { tipo: 'rejas', x: 10 }, parabola: true },
  { w: 6, p: 5, tono: 'cal2', cols: [30], planta: { tipo: 'puerta', x: 22 } },
  { w: 6.5, p: 6, tono: 'salmon', cols: [28], planta: { tipo: 'porton', x: 20 }, balcon: true },
  { w: 7, p: 5, tono: 'cal', cols: [26], planta: { tipo: 'puerta', x: 24 } },
  { w: 20, p: 5, tono: 'cal2', cols: [12, 56], planta: { tipo: 'rejas', x: 36 } },
  { w: 16, p: 5, tono: 'cal', cols: [14, 60], planta: { tipo: 'rejas', x: 18 } },
  { w: 6.5, p: 5, tono: 'cal2', cols: [30], planta: { tipo: 'puertaDoble', x: 24 } },
  { w: 9, p: 6, tono: 'salmon', cols: [26, 62], planta: { tipo: 'porton', x: 22 }, balcon: true },
];
const TIPOS_VENTANA = ['cortina', 'vidrio', 'cortina', 'vidrio', 'cortina', 'oscura', 'vidrio', 'cortina', 'cortina', 'vidrio', 'mostaza', 'cortina'];
const VENTANAS = (() => {
  const r = azar(77);
  return BLOQUES.map((b) =>
    Array.from({ length: b.p - 1 }, () => b.cols.map(() => ({ tipo: TIPOS_VENTANA[Math.floor(r() * TIPOS_VENTANA.length)], t: Math.round(r() * 100) / 100 }))),
  );
})();
function DepartamentosBase() {
  return (
    <div className={estilos.dptos}>
      {BLOQUES.map((b, i) => (
        <div
          key={i}
          className={`${estilos.dpto} ${estilos[`d_${b.tono}`]}`}
          style={{ '--w': b.w, '--p': b.p } as CSSProperties}
        >
          {VENTANAS[i].map((fila, f) =>
            b.balcon && f < 2 ? (
              <u key={f} className={estilos.balcon} style={{ '--f': f } as CSSProperties} />
            ) : (
              fila.map((v, k) => (
                <i
                  key={`${f}-${k}`}
                  className={`${estilos.ven} ${estilos[`v_${v.tipo}`]} ${b.tono === 'salmon' ? estilos.chica : ''}`}
                  style={{ left: `${b.cols[k]}%`, '--f': f, '--t': v.t } as CSSProperties}
                />
              ))
            ),
          )}
          {b.planta.tipo === 'rejas' && (
            <>
              <i className={`${estilos.ven} ${estilos.v_reja} ${estilos.baja}`} style={{ left: `${b.planta.x}%` }} />
              <i className={`${estilos.ven} ${estilos.v_reja} ${estilos.baja}`} style={{ left: `${b.planta.x + 24}%` }} />
            </>
          )}
          {(b.planta.tipo === 'puerta' || b.planta.tipo === 'puertaDoble') && (
            <>
              <b className={estilos.puerta} style={{ left: `${b.planta.x}%` }} />
              <i className={`${estilos.ven} ${estilos.v_reja} ${estilos.baja}`} style={{ left: `${b.planta.x + 38}%` }} />
              {b.planta.tipo === 'puertaDoble' && <i className={`${estilos.ven} ${estilos.v_reja} ${estilos.baja}`} style={{ left: `${b.planta.x - 22}%` }} />}
            </>
          )}
          {b.planta.tipo === 'porton' && <b className={estilos.porton} style={{ left: `${b.planta.x}%` }} />}
          {b.parabola && <s className={estilos.parabola} />}
        </div>
      ))}
      <div className={estilos.jardin} />
    </div>
  );
}
const Departamentos = memo(DepartamentosBase);

/* La calle de adelante: arenilla, coches estacionados, bolardos y un escarabajo viejo */
function ParqueoBase() {
  return (
    <>
      <div className={estilos.gravilla} />
      <div className={estilos.setos}>
        {[0, 9, 14, 38, 44, 50, 56].map((x, i) => (
          <i key={x} style={{ left: `${x}vw`, '--s': 2.2 + (i % 3) * 0.7, '--tono': (i % 4) * 0.2 } as CSSProperties} />
        ))}
      </div>
      <Coche clase={`${estilos.estacionado}`} color="var(--girasol-oscuro)" x={194} />
      <Coche clase={`${estilos.estacionado} ${estilos.suv}`} color="var(--fresa)" x={208} />
      <Coche clase={`${estilos.estacionado} ${estilos.escarabajo}`} color="color-mix(in srgb, var(--azul-claro) 62%, var(--azul-noche))" x={250} />
      {[202, 228, 248].map((x) => (
        <i key={x} className={estilos.bolardo} style={{ left: `${x}vw` }} />
      ))}
      <i className={`${estilos.peaton} ${estilos.peaton5}`} />
    </>
  );
}
const Parqueo = memo(ParqueoBase);

/* ---------- Primer plano: hierba y arbustos oscuros que pasan más rápido que todo (falso 2.5D) ---------- */
const ARBUSTOS_PRIMERO = [22, 117, 190, 281, 346, 420];
function PrimeroBase() {
  return (
    <div className={`${estilos.capa} ${estilos.primero}`}>
      <div className={estilos.hierba} />
      {ARBUSTOS_PRIMERO.map((x, i) => (
        <i key={x} className={estilos.mata} style={{ left: `${x}vw`, '--s': 0.7 + (i % 3) * 0.3 } as CSSProperties} />
      ))}
    </div>
  );
}
const Primero = memo(PrimeroBase);

/* ---------- Capa cercana: la calle, el parque y lo que se mueve ---------- */
function CercaBase() {
  const farolasCiudad = [10, 38, 66, 94, 122, 150];
  const farolasParque = [286, 322, 362, 392];
  return (
    <div className={`${estilos.capa} ${estilos.cerca}`}>
      <div className={estilos.calle} />
      <Ovalo />
      <Parqueo />
      {farolasCiudad.map((x) => (
        <Farola key={x} x={x} />
      ))}
      <Coche clase={estilos.derecha} color="var(--fresa)" />
      <Coche clase={estilos.izquierda} color="var(--azul)" />
      <Coche clase={`${estilos.derecha} ${estilos.lento}`} color="var(--girasol-oscuro)" />
      <Coche clase={`${estilos.izquierda} ${estilos.patrulla}`} color="var(--hueso)" sirena />
      <Coche clase={`${estilos.derecha} ${estilos.bus}`} color="var(--girasol-oscuro)" />
      <div className={estilos.bici}>
        <i className={estilos.rueda} />
        <i className={`${estilos.rueda} ${estilos.rueda2}`} />
        <b className={estilos.ciclista} />
      </div>
      {[0, 1, 2, 3, 4].map((i) => (
        <i key={i} className={`${estilos.peaton} ${estilos[`peaton${i}`]}`} />
      ))}
      {[46, 112].map((x) => (
        <div key={x} className={estilos.semaforo} style={{ left: `${x}vw` }}>
          <i className={estilos.sRojo} />
          <i className={estilos.sAmbar} />
          <i className={estilos.sVerde} />
        </div>
      ))}
      {[20, 74, 130].map((x, i) => (
        <div key={x} className={estilos.palomas} style={{ left: `${x}vw`, '--r': i } as CSSProperties}>
          <i />
          <i />
          <i />
        </div>
      ))}

      <div className={estilos.arco}>
        <i />
        <i />
        <b />
      </div>

      <div className={estilos.cesped} />
      <div className={estilos.sendero} />
      {farolasParque.map((x) => (
        <Farola key={x} x={x} />
      ))}
      {[303, 355].map((x) => (
        <div key={x} className={estilos.banca} style={{ left: `${x}vw` }} />
      ))}
      {FLORES.map((f, i) => (
        <i key={i} className={`${estilos.flor} ${estilos[`flor${f.c}`]}`} style={{ left: `${f.x}vw`, bottom: `calc(var(--u) * ${0.5 + f.y})`, '--h': f.h } as CSSProperties} />
      ))}
      <div className={estilos.estanque}>
        <i />
        <i />
        <i />
      </div>
      <div className={estilos.perro}>
        <Sprite dibujo="perro_dormido" escala={3} />
      </div>
    </div>
  );
}

/* ---------- Cielo vivo: pasa gente por arriba, sin depender de la cámara ---------- */
function CieloBase() {
  return (
    <div className={estilos.cielo}>
      <div className={estilos.avion}>
        <i />
        <s />
      </div>
      <div className={estilos.helicoptero}>
        <i />
        <b />
        <s />
      </div>
      <div className={estilos.globo}>
        <i />
        <b />
      </div>
      <div className={`${estilos.bandada} ${estilos.aves}`}>
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} style={{ '--i': i } as CSSProperties} />
        ))}
      </div>
      <div className={`${estilos.bandada} ${estilos.murcis}`}>
        {[0, 1, 2, 3].map((i) => (
          <i key={i} style={{ '--i': i } as CSSProperties} />
        ))}
      </div>
    </div>
  );
}

export const Cielo = memo(CieloBase);
export const Lejos = memo(LejosBase);
export const Medio = memo(MedioBase);
export const Cerca = memo(CercaBase);
export { Primero };
