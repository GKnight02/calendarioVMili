import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { anilloCandelabro, platoGrande } from '../../sprites/dibujos/cena';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { Aviso, useEnvio, useJuego } from '../comun';
import {
  FIGURAS,
  LADO,
  NOMBRES_TIEMPO,
  ORDINALES,
  PAN_ALTO,
  PAN_ANCHO,
  RANURAS,
  SERVIDO,
  TIEMPOS,
  claveArista,
  corteJusto,
  doblar,
  fraccionCorte,
  hornearPan,
  leerPatron,
  mitades,
  patron,
  pintarPan,
  prepararServilleta,
  prepararVelas,
  puedePintar,
  regiones,
  reglas,
  seCae,
  servirBandeja,
  tocarVela,
  torque,
  type Doblez,
  type Pan,
  type Pieza,
  type Punto,
  type Region,
  type Reglas,
} from './cena';
import estilos from './Cena.module.css';

type Config = { enunciado: string };

/** Lo que recibe cada tiempo: las reglas, cómo avisar que se ganó y cómo hablarle a la jugadora. */
type PropsTiempo = {
  r: Reglas;
  alGanar: () => void;
  decir: (texto: string) => void;
  sacudir: () => void;
};

/** Pausa entre servir un tiempo y pasar al siguiente. */
const T_SERVIR = 1500;

/** Un reloj que corre solo mientras el tiempo está en pantalla. */
function useCuadro(f: (t: number) => void) {
  const ultima = useRef(f);
  useEffect(() => {
    ultima.current = f;
  });
  useEffect(() => {
    let id = 0;
    const inicio = performance.now();
    const bucle = (ahora: number) => {
      ultima.current(ahora - inicio);
      id = requestAnimationFrame(bucle);
    };
    id = requestAnimationFrame(bucle);
    return () => cancelAnimationFrame(id);
  }, []);
}

/** setTimeout que se limpia solo al salir del tiempo. */
function useLuego() {
  const ids = useRef<number[]>([]);
  useEffect(() => {
    const t = ids.current;
    return () => t.forEach((x) => window.clearTimeout(x));
  }, []);
  return useCallback((ms: number, f: () => void) => {
    ids.current.push(window.setTimeout(f, ms));
  }, []);
}

/**
 * La cena de cinco tiempos: cinco retos distintos, uno por tiempo. Cada uno que se supera deja algo
 * servido en la mesa de arriba; con los cinco, la mesa queda lista para dos. Un fallo solo repite ese tiempo.
 */
export default function Cena({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const r = reglas(dificultad);

  const [tiempo, setTiempo] = useState(0);
  const [servidos, setServidos] = useState(0);
  const [fin, setFin] = useState(false);
  const [mensaje, setMensaje] = useState({ texto: '', n: 0 });
  const [sacudida, setSacudida] = useState(0);
  const { aviso, enviar, reintentar } = useEnvio();
  const luego = useLuego();
  const mensajeId = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(mensajeId.current), []);

  const decir = useCallback((texto: string) => {
    setMensaje((a) => ({ texto, n: a.n + 1 }));
    window.clearTimeout(mensajeId.current);
    mensajeId.current = window.setTimeout(() => setMensaje((a) => ({ ...a, texto: '' })), 1800);
  }, []);
  const sacudir = useCallback(() => setSacudida((n) => n + 1), []);

  const alGanar = useCallback(() => {
    const n = tiempo + 1;
    setServidos(n);
    if (n >= TIEMPOS) {
      tocar('premio');
      luego(T_SERVIR, () => {
        setFin(true);
        luego(1200, () => void enviar(() => enviarPuntaje(TIEMPOS)));
      });
      return;
    }
    tocar('bonus');
    luego(T_SERVIR, () => setTiempo(n));
  }, [tiempo, luego, enviar, enviarPuntaje]);

  const props: PropsTiempo = { r, alGanar, decir, sacudir };
  const sirviendo = servidos > tiempo;

  return (
    <Cabina
      tema="restaurante"
      nombre="Cena"
      icono="cena"
      dia={dia}
      como="Cinco tiempos, cinco retos: corta el pan, equilibra la bandeja, prende el candelabro, decora el plato y adivina la servilleta. Cada uno deja algo servido en la mesa. Si fallas, solo repites ese tiempo."
      enunciado={config.enunciado}
      sacudida={sacudida}
      hud={
        <>
          <Dato etiqueta="Tiempo" valor={`${Math.min(tiempo + 1, TIEMPOS)}/${TIEMPOS}`} icono="cena" />
          <Barra valor={servidos} total={TIEMPOS} etiqueta="En la mesa" />
        </>
      }
    >
      <div className={estilos.sala} data-tiempo={tiempo} data-servidos={servidos} data-fin={fin ? 'si' : 'no'}>
        <ol className={estilos.mesa} aria-label="La mesa">
          {SERVIDO.map((s, i) => (
            <li
              key={s}
              className={`${estilos.puesto} ${i < servidos ? estilos.servido : ''} ${i === tiempo && !sirviendo ? estilos.actual : ''}`}
              aria-label={`${NOMBRES_TIEMPO[i]}: ${i < servidos ? 'servido' : 'falta'}`}
            >
              <Sprite dibujo={s} className={estilos.puestoSprite} />
            </li>
          ))}
        </ol>
        <p className={estilos.titulo}>
          <small>{ORDINALES[Math.min(tiempo, TIEMPOS - 1)]}</small>
          {NOMBRES_TIEMPO[Math.min(tiempo, TIEMPOS - 1)]}
        </p>

        <div className={estilos.escena} data-escena={tiempo} aria-busy={sirviendo}>
          {tiempo === 0 && <ElPan key={0} {...props} />}
          {tiempo === 1 && <LaBandeja key={1} {...props} />}
          {tiempo === 2 && <ElCandelabro key={2} {...props} />}
          {tiempo === 3 && <LaSalsa key={3} {...props} />}
          {tiempo === 4 && <LaServilleta key={4} {...props} />}
          {sirviendo && !fin && (
            <div className={estilos.sirve} aria-hidden="true">
              <span className={estilos.campana}>
                <Sprite dibujo={SERVIDO[Math.min(tiempo, TIEMPOS - 1)]} className={estilos.sirveSprite} />
              </span>
              <p>{servidos >= TIEMPOS ? '¡Todo listo!' : '¡Servido!'}</p>
            </div>
          )}
          {fin && <MesaServida />}
        </div>

        <p key={mensaje.n} className={estilos.guia} role="status" aria-live="polite">
          {mensaje.texto || (fin ? 'Mesa para dos' : ' ')}
        </p>
      </div>
      <Aviso texto={aviso} onReintentar={reintentar} />
    </Cabina>
  );
}

/** El final: la mesa puesta con todo lo ganado, las velas encendidas y un corazón que sube. */
function MesaServida() {
  return (
    <div className={estilos.servida}>
      <span className={estilos.corazonSube} aria-hidden="true">
        <Sprite dibujo="corazon" className={estilos.corazonSprite} />
      </span>
      <div className={estilos.mantelFinal}>
        {SERVIDO.map((s, i) => (
          <span key={s} className={estilos.finalCosa} style={{ '--i': i } as CSSProperties}>
            {s === 'vela' && <span className={estilos.halo} aria-hidden="true" />}
            <Sprite dibujo={s} className={estilos.finalSprite} />
          </span>
        ))}
      </div>
      <p>La mesa está servida</p>
    </div>
  );
}

/* ───────────────────────── 1 · El pan (cortarlo en dos mitades iguales) ───────────────────────── */

type Corte = { a: Punto; b: Punto; partes: [number, number]; etiquetas: [number, number]; bien: boolean; centros: [Punto, Punto] };

/** Dónde queda el centro de cada mitad (en % del pan), para poner su porcentaje encima. */
function centrosMitades(pan: Pan, a: Punto, b: Punto): [Punto, Punto] {
  const suma = [
    { x: 0, y: 0, n: 0 },
    { x: 0, y: 0, n: 0 },
  ];
  pan.forEach((fila, y) =>
    fila.forEach((lleno, x) => {
      if (!lleno) return;
      const c = (b.x - a.x) * (y + 0.5 - a.y) - (b.y - a.y) * (x + 0.5 - a.x);
      const s = suma[c > 0 ? 0 : 1];
      s.x += x + 0.5;
      s.y += y + 0.5;
      s.n++;
    }),
  );
  return suma.map((s) => ({ x: (s.x / Math.max(1, s.n) / PAN_ANCHO) * 100, y: (s.y / Math.max(1, s.n) / PAN_ALTO) * 100 })) as [Punto, Punto];
}

const MIGAS = Array.from({ length: 12 }, (_, i) => i);

function ElPan({ r, alGanar, decir, sacudir }: PropsTiempo) {
  const [n, setN] = useState(0);
  const [pan, setPan] = useState<Pan>(() => hornearPan(Math.random));
  const [hornada, setHornada] = useState(0);
  const [corte, setCorte] = useState<Corte | null>(null);
  const [trazo, setTrazo] = useState<{ a: Punto; b: Punto } | null>(null);
  const [listo, setListo] = useState(false);
  const tabla = useRef<HTMLDivElement>(null);
  const hogaza = useRef<HTMLDivElement>(null);
  const luego = useLuego();

  const entero = useMemo(() => pintarPan(pan, () => true), [pan]);

  /** Del puntero a % de la tabla (para dibujar) y a celdas del pan (para medir). */
  function enTabla(e: PointerEvent): Punto {
    const c = tabla.current!.getBoundingClientRect();
    return { x: ((e.clientX - c.left) / c.width) * 100, y: ((e.clientY - c.top) / c.height) * 100 };
  }
  function enCeldas(p: Punto): Punto {
    const t = tabla.current!.getBoundingClientRect();
    const h = hogaza.current!.getBoundingClientRect();
    const x = t.left + (p.x / 100) * t.width;
    const y = t.top + (p.y / 100) * t.height;
    return { x: ((x - h.left) / h.width) * PAN_ANCHO, y: ((y - h.top) / h.height) * PAN_ALTO };
  }

  function empezar(e: PointerEvent<HTMLDivElement>) {
    if (corte || listo) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = enTabla(e);
    setTrazo({ a: p, b: p });
  }

  function mover(e: PointerEvent) {
    if (!trazo) return;
    setTrazo({ a: trazo.a, b: enTabla(e) });
  }

  function soltar(e: PointerEvent) {
    if (!trazo) return;
    const fin = enTabla(e);
    setTrazo(null);
    const a = enCeldas(trazo.a);
    const b = enCeldas(fin);
    if (Math.hypot(b.x - a.x, b.y - a.y) < 6) {
      decir('Desliza el cuchillo de arriba abajo');
      return;
    }
    const f = fraccionCorte(pan, a, b);
    if (f <= 0 || f >= 1) {
      decir('Pasa el cuchillo por encima del pan');
      return;
    }
    const bien = corteJusto(pan, a, b, r.tolerancia);
    const partes = mitades(pan, a, b);
    const uno = Math.round(f * 100);
    setCorte({ a, b, partes, etiquetas: [uno, 100 - uno], bien, centros: centrosMitades(pan, a, b) });
    tocar('raspar');
    if (bien) {
      luego(350, () => tocar('moneda'));
      decir(`¡${partes[0]}% y ${partes[1]}%! Parejitas`);
      if (n + 1 >= r.panes) {
        setListo(true);
        luego(900, alGanar);
      } else {
        luego(1700, () => {
          setN(n + 1);
          setPan(hornearPan(Math.random));
          setHornada((h) => h + 1);
          setCorte(null);
        });
      }
    } else {
      luego(350, () => {
        tocar('error');
        sacudir();
      });
      decir(`Quedó ${partes[0]}% y ${partes[1]}%. Otro pan`);
      luego(2000, () => {
        setPan(hornearPan(Math.random));
        setHornada((h) => h + 1);
        setCorte(null);
      });
    }
  }

  /** Las dos mitades, con miga en la cara del corte; cada una se aparta hacia su lado. */
  const partes = useMemo(() => {
    if (!corte) return null;
    const { a, b } = corte;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const largo = Math.hypot(dx, dy) || 1;
    const lado = (x: number, y: number) => dx * (y + 0.5 - a.y) - dy * (x + 0.5 - a.x);
    const cerca = (x: number, y: number) => Math.abs(lado(x, y)) / largo < 2.2;
    const normal = { x: -dy / largo, y: dx / largo };
    return [1, -1].map((s) => ({
      dibujo: pintarPan(pan, (x, y) => lado(x, y) * s > 0, cerca),
      dx: normal.x * s,
      dy: normal.y * s,
    }));
  }, [corte, pan]);

  return (
    <div className={estilos.panEscena} data-pan={n} data-panes={r.panes} data-mitad={corte ? corte.partes.join(',') : ''}>
      <p className={estilos.cuenta}>
        Pan {Math.min(n + 1, r.panes)} de {r.panes} · mitades iguales
      </p>
      <div
        ref={tabla}
        className={estilos.tabla}
        onPointerDown={empezar}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={() => setTrazo(null)}
        role="application"
        aria-label="Tabla de picar: desliza para cortar el pan en dos mitades iguales"
      >
        <span className={estilos.vapor} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <div
          key={hornada}
          ref={hogaza}
          className={`${estilos.hogaza} ${corte ? estilos.partida : ''}`}
          data-hogaza
        >
          {!partes && <Sprite dibujo={entero} className={estilos.panSprite} />}
          {partes?.map((p, i) => (
            <Sprite
              key={i}
              dibujo={p.dibujo}
              className={`${estilos.panSprite} ${estilos.mitad}`}
              style={{ '--dx': p.dx, '--dy': p.dy } as CSSProperties}
            />
          ))}
          {corte &&
            corte.centros.map((c, i) => (
              <b
                key={i}
                className={`${estilos.porcentaje} ${corte.bien ? estilos.parejo : ''}`}
                style={{ left: `${c.x}%`, top: `${c.y}%` }}
              >
                {corte.etiquetas[i]}%
              </b>
            ))}
          {corte &&
            MIGAS.map((i) => (
              <span
                key={i}
                className={estilos.miga}
                style={
                  {
                    left: `${((corte.a.x + corte.b.x) / 2 / PAN_ANCHO) * 100}%`,
                    top: `${20 + ((i * 37) % 60)}%`,
                    '--mx': `${(i % 2 ? 1 : -1) * (8 + ((i * 13) % 22))}px`,
                    '--my': `${-10 - ((i * 7) % 26)}px`,
                    '--i': i,
                  } as CSSProperties
                }
              />
            ))}
        </div>
        <svg className={estilos.filo} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {trazo && <line x1={trazo.a.x} y1={trazo.a.y} x2={trazo.b.x} y2={trazo.b.y} vectorEffect="non-scaling-stroke" />}
        </svg>
        {trazo && (
          <span className={estilos.cuchillo} style={{ left: `${trazo.b.x}%`, top: `${trazo.b.y}%` }} aria-hidden="true">
            <Sprite dibujo="cuchillo" className={estilos.cuchilloSprite} />
          </span>
        )}
      </div>
      <p className={estilos.ayuda}>Un lado es más gordito: fíjate bien antes de cortar</p>
    </div>
  );
}

/* ───────────────────────── 2 · La bandeja (equilibrarla) ───────────────────────── */

type Servida = { ranura: number; pieza: Pieza };

function Pesas({ peso }: { peso: number }) {
  return (
    <span className={estilos.pesas} aria-label={`Pesa ${peso}`}>
      {Array.from({ length: peso }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

/** Cuánto empuja cada lado: la suma de peso × distancia al puño. */
function empuje(puestas: { ranura: number; peso: number }[]): { izq: number; der: number } {
  return puestas.reduce(
    (s, p) => (p.ranura < 0 ? { ...s, izq: s.izq - p.ranura * p.peso } : { ...s, der: s.der + p.ranura * p.peso }),
    { izq: 0, der: 0 },
  );
}

function LaBandeja({ r, alGanar, decir, sacudir }: PropsTiempo) {
  const [piezas] = useState(() => servirBandeja(r.objetos, r.limite, Math.random));
  const [puestas, setPuestas] = useState<Servida[]>([]);
  /** La ranura que se está probando: la bandeja muestra cómo quedaría antes de soltar la cosa. */
  const [probando, setProbando] = useState<number | null>(null);
  const [fase, setFase] = useState<'jugando' | 'cayendo' | 'listo'>('jugando');
  const [ronda, setRonda] = useState(0);
  const bandeja = useRef<HTMLDivElement>(null);
  const burbuja = useRef<HTMLSpanElement>(null);
  const fisica = useRef({ angulo: 0, vel: 0 });
  const luego = useLuego();

  const siguiente = piezas[puestas.length];
  const pesos = puestas.map((p) => ({ ranura: p.ranura, peso: p.pieza.peso }));
  const conPrueba = probando !== null && siguiente ? [...pesos, { ranura: probando, peso: siguiente.peso }] : pesos;
  const giro = torque(conPrueba);
  const lados = empuje(conPrueba);
  const diferencia = Math.abs(lados.izq - lados.der);
  const pruebaCae = probando !== null && seCae(conPrueba, r.limite);
  const caida = fase === 'cayendo' ? Math.sign(torque(pesos)) || 1 : 0;

  // La bandeja se mece como un resorte hacia donde la empuja el peso (también al probar un lugar).
  useCuadro(() => {
    const f = fisica.current;
    const meta = caida ? caida * 26 : Math.max(-1.3, Math.min(1.3, giro / r.limite)) * 9;
    f.vel = (f.vel + (meta - f.angulo) * 0.06) * 0.86;
    f.angulo += f.vel;
    bandeja.current?.style.setProperty('--giro', `${f.angulo.toFixed(2)}deg`);
    burbuja.current?.style.setProperty('--b', String(Math.max(-1, Math.min(1, -f.angulo / 10)).toFixed(3)));
  });

  function empezarDeNuevo(texto?: string) {
    setPuestas([]);
    setProbando(null);
    setRonda((x) => x + 1);
    setFase('jugando');
    if (texto) decir(texto);
  }

  /** Primer toque: prueba el lugar. Segundo toque en el mismo lugar: suelta la cosa ahí. */
  function tocarRanura(ranura: number) {
    if (fase !== 'jugando' || puestas.some((p) => p.ranura === ranura)) return;
    if (probando !== ranura) {
      setProbando(ranura);
      tocar('click');
      return;
    }
    poner(ranura);
  }

  function poner(ranura: number) {
    const pieza = piezas[puestas.length];
    const nuevas = [...puestas, { ranura, pieza }];
    setPuestas(nuevas);
    setProbando(null);
    tocar('golpe');
    const conPeso = nuevas.map((p) => ({ ranura: p.ranura, peso: p.pieza.peso }));
    if (seCae(conPeso, r.limite)) {
      setFase('cayendo');
      decir('¡Se cae todo!');
      luego(450, () => {
        tocar('error');
        sacudir();
      });
      luego(1800, () => empezarDeNuevo('Mismas cosas. Prueba antes de soltar'));
      return;
    }
    if (nuevas.length === piezas.length) {
      if (torque(conPeso) === 0) {
        setFase('listo');
        decir('¡Derechita!');
        luego(700, alGanar);
      } else {
        setFase('cayendo');
        decir('Quedó chueca y se resbaló');
        luego(450, () => {
          tocar('error');
          sacudir();
        });
        luego(1800, () => empezarDeNuevo('Los dos lados tienen que sumar igual'));
      }
    }
  }

  function quitarUltima() {
    if (fase !== 'jugando' || !puestas.length) return;
    setPuestas(puestas.slice(0, -1));
    setProbando(null);
    tocar('voltear');
  }

  const consejo =
    fase !== 'jugando'
      ? ' '
      : probando === null
        ? 'Toca un lugar para probar cómo quedaría'
        : pruebaCae
          ? '¡Ahí se cae! Prueba otro lugar'
          : puestas.length + 1 === piezas.length && diferencia !== 0
            ? 'Así quedaría chueca: busca otro lugar'
            : 'Toca otra vez el mismo lugar para soltarla';

  return (
    <div
      className={estilos.bandejaEscena}
      data-fase={fase}
      data-pesos={piezas.map((p) => p.peso).join(',')}
      data-limite={r.limite}
      data-puestas={puestas.length}
      data-probando={probando ?? ''}
      data-ronda={ronda}
    >
      <p className={estilos.explica}>
        Cada cosa empuja <b>sus puntitos × el número</b> de su lugar. Deja los dos lados iguales.
      </p>
      <div className={estilos.cola}>
        <span className={estilos.colaTitulo}>{siguiente ? 'Ahora va' : 'Listo'}</span>
        {siguiente && (
          <span key={`${ronda}-${puestas.length}`} className={estilos.ahora}>
            <Sprite dibujo={siguiente.sprite} className={estilos.ahoraSprite} />
            <Pesas peso={siguiente.peso} />
          </span>
        )}
        <span className={estilos.luego}>
          {piezas.slice(puestas.length + 1).map((p, i) => (
            <span key={i} className={estilos.luegoCosa}>
              <Sprite dibujo={p.sprite} className={estilos.luegoSprite} />
              <Pesas peso={p.peso} />
            </span>
          ))}
        </span>
      </div>

      <div className={`${estilos.balanza} ${pruebaCae ? estilos.peligro : diferencia === 0 && conPrueba.length ? estilos.igual : ''}`}>
        <span className={estilos.lado}>
          <small>Izquierda</small>
          <b>{lados.izq}</b>
        </span>
        <span className={estilos.nivel} aria-hidden="true">
          <span ref={burbuja} className={estilos.burbuja} />
        </span>
        <span className={estilos.lado}>
          <small>Derecha</small>
          <b>{lados.der}</b>
        </span>
      </div>
      <p className={estilos.aguante} aria-live="polite">
        Diferencia {diferencia} · aguanta hasta {r.limite}
      </p>

      <div className={estilos.salon}>
        <div ref={bandeja} className={estilos.bandeja}>
          <div className={estilos.charola} />
          {RANURAS.map((ranura) => {
            const puesta = puestas.find((p) => p.ranura === ranura);
            const prueba = probando === ranura && !puesta && siguiente;
            return (
              <button
                key={ranura}
                type="button"
                data-ranura={ranura}
                className={`${estilos.ranura} ${puesta ? estilos.ocupada : ''} ${puesta && caida ? estilos.resbala : ''} ${prueba ? estilos.probada : ''}`}
                style={{ '--r': ranura, '--lado': caida } as CSSProperties}
                onClick={() => tocarRanura(ranura)}
                disabled={fase !== 'jugando' || !!puesta}
                aria-label={
                  puesta
                    ? `Lugar ${Math.abs(ranura)} a la ${ranura < 0 ? 'izquierda' : 'derecha'}: ${puesta.pieza.sprite}`
                    : `${prueba ? 'Soltar' : 'Probar'} en el lugar ${Math.abs(ranura)} a la ${ranura < 0 ? 'izquierda' : 'derecha'}`
                }
              >
                {puesta ? (
                  <span key={`${ronda}-${puesta.pieza.sprite}`} className={estilos.cae}>
                    <Sprite dibujo={puesta.pieza.sprite} className={estilos.cosaSprite} />
                  </span>
                ) : prueba ? (
                  <span className={`${estilos.fantasma} ${pruebaCae ? estilos.fantasmaCae : ''}`}>
                    <Sprite dibujo={siguiente.sprite} className={estilos.cosaSprite} />
                  </span>
                ) : (
                  <i className={estilos.marca} />
                )}
                <small className={estilos.distancia}>{Math.abs(ranura)}</small>
              </button>
            );
          })}
        </div>
        <Sprite dibujo="mano" className={estilos.mano} />
      </div>
      <p className={`${estilos.consejo} ${pruebaCae ? estilos.consejoMal : ''}`}>{consejo}</p>
      <button type="button" className={estilos.quitar} onClick={quitarUltima} disabled={fase !== 'jugando' || !puestas.length}>
        Quitar la última
      </button>
    </div>
  );
}

/* ───────────────────────── 3 · El candelabro (prender todas las velas) ───────────────────────── */

const ANILLO = anilloCandelabro(64, 22);

function ElCandelabro({ r, alGanar, decir }: PropsTiempo) {
  const [velas, setVelas] = useState(() => prepararVelas(r.velas, r.minimo, Math.random));
  const [toques, setToques] = useState(0);
  const [destello, setDestello] = useState<{ i: number; n: number } | null>(null);
  const [humo, setHumo] = useState<Record<number, number>>({});
  const [brisa, setBrisa] = useState(false);
  const [listo, setListo] = useState(false);
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const velasRef = useRef(velas);
  const listoRef = useRef(false);
  useEffect(() => {
    velasRef.current = velas;
    listoRef.current = listo;
  });

  // El anillo gira despacito; las velas de atrás quedan más oscuras.
  useCuadro((t) => {
    const n = r.velas;
    const base = (t / 46000) * Math.PI * 2;
    botones.current.forEach((b, i) => {
      if (!b) return;
      const a = base + (i / n) * Math.PI * 2;
      const s = Math.sin(a);
      b.style.left = `${49.2 + 42 * Math.cos(a)}%`;
      b.style.top = `${41 + 36 * s}%`;
      b.style.zIndex = String(Math.round(50 + s * 40));
      b.style.setProperty('--fondo', s < -0.2 ? '1' : '0');
    });
  });

  // La brisa: la cortina se mueve y, un ratito después, apaga una vela prendida.
  useEffect(() => {
    if (!r.brisa) return;
    const ids: number[] = [];
    const id = window.setInterval(() => {
      if (listoRef.current) return;
      setBrisa(true);
      ids.push(
        window.setTimeout(() => {
          setBrisa(false);
          if (listoRef.current) return;
          const prendidas = velasRef.current.flatMap((v, i) => (v ? [i] : []));
          if (!prendidas.length) return;
          const i = prendidas[Math.floor(Math.random() * prendidas.length)];
          setVelas((vs) => vs.map((v, k) => (k === i ? false : v)));
          setHumo((h) => ({ ...h, [i]: (h[i] ?? 0) + 1 }));
          tocar('petalo');
          decir('¡Uy, la brisa apagó una!');
        }, 1500),
      );
    }, r.brisa);
    return () => {
      window.clearInterval(id);
      ids.forEach((x) => window.clearTimeout(x));
    };
  }, [r.brisa, decir]);

  function tocarUna(i: number) {
    if (listo) return;
    const nuevas = tocarVela(velas, i);
    const n = velas.length;
    [i, (i + 1) % n, (i + n - 1) % n].forEach((k) => {
      if (velas[k] && !nuevas[k]) setHumo((h) => ({ ...h, [k]: (h[k] ?? 0) + 1 }));
    });
    setVelas(nuevas);
    setToques((t) => t + 1);
    setDestello((d) => ({ i, n: (d?.n ?? 0) + 1 }));
    tocar('voltear');
    if (nuevas.every(Boolean)) {
      setListo(true);
      tocar('exito');
      decir('¡Qué ambiente!');
      window.setTimeout(alGanar, 900);
    }
  }

  const prendidas = velas.filter(Boolean).length;
  const vecinas = (i: number) => destello && [destello.i, (destello.i + 1) % velas.length, (destello.i + velas.length - 1) % velas.length].includes(i);

  return (
    <div className={estilos.candelabroEscena} data-velas={velas.map((v) => (v ? 1 : 0)).join('')} data-listo={listo ? 'si' : 'no'}>
      <p className={estilos.cuenta}>
        {prendidas}/{velas.length} prendidas · {toques} toques
      </p>
      <div className={`${estilos.comedor} ${listo ? estilos.calido : ''}`}>
        <span className={estilos.ventana} aria-hidden="true" />
        <span className={`${estilos.cortina} ${brisa ? estilos.sopla : ''}`} aria-hidden="true" />
        <div className={estilos.candelabro}>
          <span className={estilos.tallo} aria-hidden="true" />
          <Sprite dibujo={ANILLO} className={estilos.anillo} />
          {velas.map((v, i) => (
            <button
              key={i}
              ref={(b) => {
                botones.current[i] = b;
              }}
              type="button"
              data-vela={i}
              className={`${estilos.vela} ${v ? estilos.prendida : ''} ${vecinas(i) ? estilos.cambia : ''}`}
              onClick={() => tocarUna(i)}
              disabled={listo}
              aria-label={`Vela ${i + 1}: ${v ? 'prendida' : 'apagada'}`}
            >
              {v && <span className={estilos.halo} aria-hidden="true" />}
              {!v && humo[i] ? <span key={`humo-${humo[i]}`} className={estilos.humo} aria-hidden="true" /> : null}
              <Sprite dibujo={v ? 'vela' : 'vela_apagada'} className={estilos.velaSprite} />
              {vecinas(i) && <span key={`chispa-${destello!.n}`} className={estilos.chispa} aria-hidden="true" />}
            </button>
          ))}
        </div>
      </div>
      <p className={estilos.ayuda}>Cada vela prende o apaga también a sus dos vecinas</p>
    </div>
  );
}

/* ───────────────────────── 4 · La salsa (decorar el plato de un solo trazo) ───────────────────────── */

const PLATO = platoGrande(48);
/** Los dibujos (0 a 100) van sobre el centro del plato, sin tocar el borde. */
const enPlato = (v: number) => 13 + v * 0.74;

function LaSalsa({ r, alGanar, decir, sacudir }: PropsTiempo) {
  const [k, setK] = useState(0);
  const [pintadas, setPintadas] = useState<[number, number][]>([]);
  const [actual, setActual] = useState<number | null>(null);
  const [puntero, setPuntero] = useState<Punto | null>(null);
  const [fase, setFase] = useState<'jugando' | 'corta' | 'lista'>('jugando');
  const lienzo = useRef<SVGSVGElement>(null);
  /** El trazo en curso, al día aunque el dedo vaya más rápido que React. */
  const trazo = useRef<{ actual: number | null; pintadas: [number, number][] }>({ actual: null, pintadas: [] });
  const luego = useLuego();
  const figura = FIGURAS[r.figuras[k]];

  function punto(e: PointerEvent): Punto {
    const c = lienzo.current!.getBoundingClientRect();
    return { x: ((e.clientX - c.left) / c.width) * 100, y: ((e.clientY - c.top) / c.height) * 100 };
  }
  function nodoEn(p: Punto, radio: number): number {
    let mejor = -1;
    let dist = radio;
    figura.nodos.forEach((n, i) => {
      const d = Math.hypot(enPlato(n.x) - p.x, enPlato(n.y) - p.y);
      if (d < dist) {
        dist = d;
        mejor = i;
      }
    });
    return mejor;
  }
  function poner(actualNuevo: number | null, nuevas: [number, number][]) {
    trazo.current = { actual: actualNuevo, pintadas: nuevas };
    setActual(actualNuevo);
    setPintadas(nuevas);
  }

  function empezar(e: PointerEvent<SVGSVGElement>) {
    if (fase !== 'jugando') return;
    const p = punto(e);
    const i = nodoEn(p, 9);
    if (i < 0) {
      decir('Empieza en uno de los puntitos');
      return;
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    poner(i, []);
    setPuntero(p);
    tocar('click');
  }

  function mover(e: PointerEvent) {
    const t = trazo.current;
    if (t.actual === null || fase !== 'jugando') return;
    const p = punto(e);
    setPuntero(p);
    const j = nodoEn(p, 6.5);
    const usadas = new Set(t.pintadas.map(([a, b]) => claveArista(a, b)));
    if (j < 0 || !puedePintar(figura, usadas, t.actual, j)) return;
    const nuevas: [number, number][] = [...t.pintadas, [t.actual, j]];
    tocar('tic');
    if (nuevas.length < figura.aristas.length) {
      poner(j, nuevas);
      return;
    }
    poner(null, nuevas);
    setFase('lista');
    setPuntero(null);
    tocar('exito');
    decir(k + 1 < r.figuras.length ? '¡Qué presentación! Otro plato' : '¡Qué presentación!');
    if (k + 1 >= r.figuras.length) luego(1000, alGanar);
    else
      luego(1600, () => {
        setK(k + 1);
        poner(null, []);
        setFase('jugando');
      });
  }

  function soltar() {
    const t = trazo.current;
    if (t.actual === null || fase !== 'jugando') return;
    trazo.current = { actual: null, pintadas: t.pintadas };
    setActual(null);
    setPuntero(null);
    if (!t.pintadas.length) return;
    setFase('corta');
    tocar('error');
    sacudir();
    decir('Se cortó la salsa. Limpio el plato');
    luego(1100, () => {
      poner(null, []);
      setFase('jugando');
    });
  }

  const linea = (a: number, b: number) => {
    const p = figura.nodos[a];
    const q = figura.nodos[b];
    return { x1: enPlato(p.x), y1: enPlato(p.y), x2: enPlato(q.x), y2: enPlato(q.y) };
  };

  return (
    <div
      className={estilos.salsaEscena}
      data-figura={r.figuras[k]}
      data-fase={fase}
      data-pintadas={pintadas.length}
      data-lineas={figura.aristas.length}
    >
      <p className={estilos.cuenta}>
        {figura.nombre} · {pintadas.length}/{figura.aristas.length} líneas
        {r.figuras.length > 1 && ` · plato ${k + 1} de ${r.figuras.length}`}
      </p>
      <div key={k} className={`${estilos.plato} ${fase === 'lista' ? estilos.platoListo : ''} ${fase === 'corta' ? estilos.limpia : ''}`}>
        <Sprite dibujo={PLATO} className={estilos.platoSprite} />
        <svg
          ref={lienzo}
          className={estilos.lienzo}
          viewBox="0 0 100 100"
          onPointerDown={empezar}
          onPointerMove={mover}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          role="application"
          aria-label={`${figura.nombre}: une los puntos de un solo trazo, sin levantar el dedo ni repetir líneas`}
        >
          {figura.aristas.map(([a, b]) => (
            <line key={claveArista(a, b)} {...linea(a, b)} className={estilos.guiaLinea} />
          ))}
          {pintadas.map(([a, b], i) => (
            <g key={`${claveArista(a, b)}-${i}`} className={estilos.chorro}>
              <line {...linea(a, b)} className={estilos.salsaBorde} pathLength={1} />
              <line {...linea(a, b)} className={estilos.salsaLinea} pathLength={1} />
              <line {...linea(a, b)} className={estilos.salsaBrillo} pathLength={1} />
            </g>
          ))}
          {figura.nodos.map((n, i) => (
            <rect
              key={i}
              data-nodo={i}
              x={enPlato(n.x) - 2.6}
              y={enPlato(n.y) - 2.6}
              width={5.2}
              height={5.2}
              className={`${estilos.nodo} ${actual === i ? estilos.nodoActual : ''}`}
            />
          ))}
          {actual !== null && puntero && (
            <line x1={enPlato(figura.nodos[actual].x)} y1={enPlato(figura.nodos[actual].y)} x2={puntero.x} y2={puntero.y} className={estilos.hilo} />
          )}
        </svg>
        {puntero && (
          <span className={estilos.salsero} style={{ left: `${puntero.x}%`, top: `${puntero.y}%` }} aria-hidden="true">
            <Sprite dibujo="salsero" className={estilos.salseroSprite} />
          </span>
        )}
        {fase === 'lista' && (
          <span className={estilos.destellos} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
        )}
      </div>
      <p className={estilos.ayuda}>Sin levantar el dedo y sin pasar dos veces por la misma línea</p>
    </div>
  );
}

/* ───────────────────────── 5 · La servilleta (adivinar cómo queda al abrirla) ───────────────────────── */

/** Un pedazo de servilleta (región en cuadritos) con su tela a cuadros, alineada a la servilleta entera. */
function estiloTela(reg: Region): CSSProperties {
  return {
    left: `calc(var(--c) * ${reg.x0})`,
    top: `calc(var(--c) * ${reg.y0})`,
    width: `calc(var(--c) * ${reg.x1 - reg.x0})`,
    height: `calc(var(--c) * ${reg.y1 - reg.y0})`,
    backgroundPosition: `calc(var(--c) * ${-reg.x0}) calc(var(--c) * ${-reg.y0})`,
  } as CSSProperties;
}

/** La mitad que se levanta al doblar (la región de antes menos la que queda). */
function solapa(antes: Region, d: Doblez): Region {
  const queda = doblar(antes, d);
  if (d === 'izq') return { ...antes, x1: queda.x0 };
  if (d === 'der') return { ...antes, x0: queda.x1 };
  if (d === 'arr') return { ...antes, y1: queda.y0 };
  return { ...antes, y0: queda.y1 };
}

function Agujeros({ puntos, className }: { puntos: Punto[]; className?: string }) {
  return (
    <>
      {puntos.map((p) => (
        <span
          key={`${p.x},${p.y}`}
          className={`${estilos.agujero} ${className ?? ''}`}
          style={{ left: `calc(var(--c) * ${p.x + 0.5})`, top: `calc(var(--c) * ${p.y + 0.5})` } as CSSProperties}
        />
      ))}
    </>
  );
}

function LaServilleta({ r, alGanar, decir, sacudir }: PropsTiempo) {
  const [ronda, setRonda] = useState(0);
  const [s, setS] = useState(() => prepararServilleta(r.agujeros[0], Math.random));
  /** 0 extendida, 1 primer doblez, 2 segundo doblez, 3 golpe, 4 a elegir. */
  const [paso, setPaso] = useState(0);
  const [vista, setVista] = useState(0);
  const [elegida, setElegida] = useState<number | null>(null);
  const [listo, setListo] = useState(false);
  const luego = useLuego();
  const rs = regiones(s.dobleces);

  // La función: extendida, se dobla dos veces, ¡clic! y se esconde para que elija.
  useEffect(() => {
    const ids = [
      window.setTimeout(() => setPaso(1), 900),
      window.setTimeout(() => {
        setPaso(2);
        tocar('voltear');
      }, 900 + 1100),
      window.setTimeout(() => setPaso(3), 900 + 2200),
      window.setTimeout(() => tocar('golpe'), 900 + 2200 + 450),
      window.setTimeout(() => setPaso(4), 900 + 2200 + 1700),
    ];
    tocar('voltear');
    return () => ids.forEach((x) => window.clearTimeout(x));
  }, [s, vista]);

  function elegir(i: number) {
    if (paso !== 4 || elegida !== null) return;
    setElegida(i);
    if (i === s.correcta) {
      tocar('moneda');
      decir('¡Así mismo quedó!');
      if (ronda + 1 >= r.agujeros.length) {
        setListo(true);
        luego(1100, alGanar);
      } else
        luego(1500, () => {
          setRonda(ronda + 1);
          setS(prepararServilleta(r.agujeros[ronda + 1], Math.random));
          setPaso(0);
          setElegida(null);
        });
    } else {
      tocar('error');
      sacudir();
      decir('No era esa. Mira otra servilleta');
      luego(1500, () => {
        setS(prepararServilleta(r.agujeros[ronda], Math.random));
        setPaso(0);
        setElegida(null);
      });
    }
  }

  function verOtraVez() {
    if (paso !== 4 || elegida !== null) return;
    setPaso(0);
    setVista((v) => v + 1);
  }

  // Qué se ve en cada paso: lo que queda quieto y la solapa que se está doblando.
  const doblando = paso === 1 || paso === 2 ? s.dobleces[paso - 1] : null;
  const quieta = paso === 0 ? rs[0] : paso <= 2 ? rs[paso] : rs[2];
  const capas = paso === 0 ? 1 : paso === 1 ? 1 : paso === 2 ? 2 : 4;
  const golpes = s.golpes;

  return (
    <div
      className={estilos.servilletaEscena}
      data-paso={paso}
      data-ronda={ronda}
      data-dobleces={s.dobleces.join(',')}
      data-golpes={patron(golpes)}
      data-listo={listo ? 'si' : 'no'}
    >
      <p className={estilos.cuenta}>
        {paso < 4 ? 'Mira cómo se dobla' : '¿Cómo queda al abrirla?'}
        {r.agujeros.length > 1 && ` · ${ronda + 1} de ${r.agujeros.length}`}
      </p>
      {paso < 4 ? (
        <div key={`${ronda}-${vista}-${s.dobleces.join('')}`} className={estilos.mantel}>
          <div className={estilos.tela} style={{ '--c': 'var(--celda)' } as CSSProperties}>
            <span className={`${estilos.pedazo} ${capas > 1 ? estilos.doblada : ''}`} style={{ ...estiloTela(quieta), '--capas': capas } as CSSProperties} />
            {doblando && (
              <span className={estilos.solapa} data-doblez={doblando} style={estiloTela(solapa(rs[paso - 1], doblando))}>
                <i className={estilos.cara} />
                <i className={estilos.reves} />
              </span>
            )}
            {paso === 3 && (
              <>
                <Agujeros puntos={golpes} className={estilos.recienHecho} />
                {golpes.map((g) => (
                  <span
                    key={`${g.x},${g.y}`}
                    className={estilos.golpe}
                    style={{ left: `calc(var(--c) * ${g.x + 0.5})`, top: `calc(var(--c) * ${g.y + 0.5})` } as CSSProperties}
                    aria-hidden="true"
                  />
                ))}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className={estilos.opciones} role="group" aria-label="Servilletas abiertas">
          {s.opciones.map((o, i) => (
            <button
              key={`${ronda}-${o}`}
              type="button"
              data-opcion={i}
              data-patron={o}
              className={`${estilos.opcion} ${elegida === i ? (i === s.correcta ? estilos.acierto : estilos.fallo) : ''}`}
              style={{ '--i': i } as CSSProperties}
              onClick={() => elegir(i)}
              disabled={elegida !== null}
              aria-label={`Opción ${i + 1}`}
            >
              <span className={estilos.tela} style={{ '--c': 'var(--celda-mini)' } as CSSProperties}>
                <span className={estilos.pedazo} style={estiloTela({ x0: 0, x1: LADO, y0: 0, y1: LADO })} />
                <Agujeros puntos={leerPatron(o)} />
              </span>
            </button>
          ))}
        </div>
      )}
      {paso === 4 && elegida === null ? (
        <button type="button" className={estilos.otraVez} onClick={verOtraVez}>
          Ver otra vez
        </button>
      ) : (
        <p className={estilos.ayuda}>Cada golpe atraviesa todas las capas</p>
      )}
    </div>
  );
}
