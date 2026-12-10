import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { tocar, type NombreSonido } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { Aviso, useEnvio, useJuego } from '../comun';
import {
  NOMBRES_PARTE,
  PADS,
  PARTES,
  centroZona,
  colocarPuntos,
  crearSecuencia,
  distancia,
  enZona,
  errorLatido,
  esconder,
  iluminada,
  numeroLatido,
  posicionLuna,
  rachaBrindis,
  rachaLuna,
  reglas,
  type Punto,
  type Reglas,
} from './cielo';
import estilos from './Cielo.module.css';

type Config = { enunciado: string };

/** Lo que recibe cada parte: las reglas, cómo avisar que se ganó y cómo hablarle a la jugadora. */
type PropsParte = {
  r: Reglas;
  alGanar: () => void;
  decir: (texto: string) => void;
  sacudir: () => void;
};

/** Pausa entre ganar una parte y pasar a la siguiente, y antes de mandar el puntaje. */
const T_ESTRELLA = 1300;

/** Un reloj que corre solo mientras la parte está en pantalla; devuelve cuántos ms van desde que arrancó. */
function useCuadro(f: (t: number) => void): () => number {
  const ultima = useRef(f);
  const inicio = useRef(0);
  useEffect(() => {
    ultima.current = f;
  });
  useEffect(() => {
    let id = 0;
    inicio.current = performance.now();
    const bucle = (ahora: number) => {
      ultima.current(ahora - inicio.current);
      id = requestAnimationFrame(bucle);
    };
    id = requestAnimationFrame(bucle);
    return () => cancelAnimationFrame(id);
  }, []);
  return useCallback(() => performance.now() - inicio.current, []);
}

/** setTimeout que se limpia solo al salir de la parte. */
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
 * Cielo de cinco estrellas: cinco retos cortos y distintos. Cada uno que se supera enciende una estrella
 * del cielo; con las cinco encendidas se arma un corazón. Un fallo solo repite esa parte, nunca el juego.
 */
export default function Cielo({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const r = reglas(dificultad);

  const [parte, setParte] = useState(0);
  const [encendidas, setEncendidas] = useState(0);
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
    mensajeId.current = window.setTimeout(() => setMensaje((a) => ({ ...a, texto: '' })), 1400);
  }, []);
  const sacudir = useCallback(() => setSacudida((n) => n + 1), []);

  const alGanar = useCallback(() => {
    const n = parte + 1;
    setEncendidas(n);
    if (n >= PARTES) {
      tocar('premio');
      decir('¡Cielo completo!');
      luego(T_ESTRELLA, () => {
        setFin(true);
        luego(900, () => void enviar(() => enviarPuntaje(PARTES)));
      });
      return;
    }
    tocar('bonus');
    decir('¡Una estrella más!');
    luego(T_ESTRELLA, () => setParte(n));
  }, [parte, decir, luego, enviar, enviarPuntaje]);

  const props: PropsParte = { r, alGanar, decir, sacudir };
  const ganando = encendidas > parte; // la estrella ya se encendió y esperamos para cambiar de parte

  return (
    <Cabina
      tema="radio"
      nombre="Cielo"
      icono="estrella"
      dia={dia}
      como="Hay cinco estrellas apagadas. Supera cinco retos cortos para encenderlas, una por una, y arma el corazón del cielo. Si fallas, solo repites esa parte."
      enunciado={config.enunciado}
      sacudida={sacudida}
      hud={
        <>
          <Dato etiqueta="Parte" valor={`${Math.min(parte + 1, PARTES)}/${PARTES}`} icono="estrella" />
          <Barra valor={encendidas} total={PARTES} etiqueta="Estrellas encendidas" />
        </>
      }
    >
      <div className={estilos.sala} data-parte={parte} data-encendidas={encendidas} data-fin={fin ? 'si' : 'no'}>
        <ol className={estilos.firmamento} aria-label="Estrellas">
          {Array.from({ length: PARTES }, (_, i) => (
            <li
              key={i}
              className={`${estilos.astro} ${i < encendidas ? estilos.encendida : ''} ${i === parte && !ganando ? estilos.actual : ''}`}
              aria-label={`${NOMBRES_PARTE[i]}: ${i < encendidas ? 'encendida' : 'apagada'}`}
            >
              <Sprite dibujo="estrella" className={estilos.astroSprite} />
            </li>
          ))}
        </ol>
        <p className={estilos.titulo}>{NOMBRES_PARTE[Math.min(parte, PARTES - 1)]}</p>

        <div className={estilos.escena} aria-busy={ganando}>
          {parte === 0 && <Luces key={0} {...props} />}
          {parte === 1 && <Luna key={1} {...props} />}
          {parte === 2 && <Puntos key={2} {...props} />}
          {parte === 3 && <Linterna key={3} {...props} />}
          {parte === 4 && <Brindis key={4} {...props} />}
          {ganando && !fin && (
            <div className={estilos.encendido} aria-hidden="true">
              <Sprite dibujo="estrella" className={estilos.encendidoEstrella} />
            </div>
          )}
          {fin && (
            <div className={estilos.corazon}>
              <Sprite dibujo="corazon" className={estilos.corazonSprite} />
              <p>Cielo completo</p>
            </div>
          )}
        </div>

        <p className={estilos.guia} role="status" aria-live="polite">
          {mensaje.texto || (fin ? 'Las cinco brillan' : 'Tú puedes')}
        </p>
      </div>
      <Aviso texto={aviso} onReintentar={reintentar} />
    </Cabina>
  );
}

/* ───────────────────────── 1 · Luces que cantan (repetir la secuencia) ───────────────────────── */

const COLORES_PAD = ['var(--fresa)', 'var(--girasol)', 'var(--azul-claro)', 'var(--hoja)'];
const RITMO_LUCES = 620;

function Luces({ r, alGanar, decir, sacudir }: PropsParte) {
  const [secuencia] = useState(() => crearSecuencia(r.largo, Math.random));
  const [fase, setFase] = useState<'mostrando' | 'turno' | 'error' | 'listo'>('mostrando');
  const [paso, setPaso] = useState(0);
  const [luz, setLuz] = useState<number | null>(null);
  const [vuelta, setVuelta] = useState(0);
  const luego = useLuego();

  // Muestra la secuencia: cada luz se prende un rato con su nota.
  useEffect(() => {
    if (fase !== 'mostrando') return;
    const ids: number[] = [];
    const t0 = 900;
    secuencia.forEach((n, i) => {
      ids.push(
        window.setTimeout(() => {
          setLuz(n);
          tocar(`sabor${n}` as NombreSonido);
        }, t0 + i * RITMO_LUCES),
      );
      ids.push(window.setTimeout(() => setLuz(null), t0 + i * RITMO_LUCES + RITMO_LUCES * 0.65));
    });
    ids.push(
      window.setTimeout(() => {
        setPaso(0);
        setFase('turno');
        decir('Tu turno');
      }, t0 + secuencia.length * RITMO_LUCES),
    );
    return () => ids.forEach((x) => window.clearTimeout(x));
  }, [fase, vuelta, secuencia, decir]);

  function pulsar(n: number) {
    if (fase !== 'turno') return;
    setLuz(n);
    luego(220, () => setLuz(null));
    tocar(`sabor${n}` as NombreSonido);
    if (secuencia[paso] !== n) {
      setFase('error');
      tocar('error');
      sacudir();
      decir('Esa no era. Mira otra vez');
      luego(1100, () => {
        setVuelta((v) => v + 1);
        setFase('mostrando');
      });
      return;
    }
    const sig = paso + 1;
    setPaso(sig);
    if (sig === secuencia.length) {
      setFase('listo');
      alGanar();
    }
  }

  return (
    <div className={estilos.luces} data-fase={fase} data-secuencia={secuencia.join(',')} data-paso={paso}>
      <p className={estilos.cuentaLuces}>
        {fase === 'mostrando' ? 'Mira con atención' : `${paso}/${secuencia.length}`}
      </p>
      <div className={estilos.pads} role="group" aria-label="Luces">
        {Array.from({ length: PADS }, (_, n) => (
          <button
            key={n}
            type="button"
            data-pad={n}
            className={`${estilos.pad} ${luz === n ? estilos.prendido : ''}`}
            style={{ '--color': COLORES_PAD[n] } as CSSProperties}
            onPointerDown={() => pulsar(n)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                pulsar(n);
              }
            }}
            disabled={fase === 'listo'}
            aria-label={`Luz ${n + 1}`}
          >
            <Sprite dibujo="estrella" className={estilos.padSprite} />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────── 2 · Luna en el punto (detener en la zona) ───────────────────────── */

function Luna({ r, alGanar, decir, sacudir }: PropsParte) {
  const total = r.zonas.length;
  const [aciertos, setAciertos] = useState(0);
  const [listo, setListo] = useState(false);
  const [zona, setZona] = useState(() => centroZona(r.zonas[0], Math.random));
  const ancho = r.zonas[Math.min(aciertos, total - 1)];
  const luna = useRef<HTMLSpanElement>(null);
  const pista = useRef<HTMLDivElement>(null);

  const ahora = useCuadro((t) => {
    const p = posicionLuna(t, r.ciclos);
    luna.current?.style.setProperty('--p', String(p));
    if (pista.current) {
      pista.current.dataset.pos = p.toFixed(3);
      pista.current.dataset.enzona = enZona(p, zona, ancho) ? 'si' : 'no';
    }
  });

  function detener() {
    if (listo) return;
    const ok = enZona(posicionLuna(ahora(), r.ciclos), zona, ancho);
    const n = rachaLuna(aciertos, ok);
    setAciertos(n);
    if (ok) {
      tocar('moneda');
      if (n >= total) {
        setListo(true);
        alGanar();
        return;
      }
      decir('¡En el punto!');
    } else {
      tocar('error');
      sacudir();
      decir('Se pasó. Otra vez');
    }
    setZona(centroZona(r.zonas[Math.min(n, total - 1)], Math.random));
  }

  return (
    <div className={estilos.lunaEscena}>
      <div className={estilos.pips} aria-label={`Aciertos: ${aciertos} de ${total}`}>
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i < aciertos ? estilos.pipLleno : ''} />
        ))}
      </div>
      <div
        ref={pista}
        className={estilos.pista}
        data-centro={zona.toFixed(3)}
        data-ancho={ancho}
        data-aciertos={aciertos}
        data-enzona="no"
      >
        <div className={estilos.carril}>
          <span className={estilos.zona} style={{ left: `${(zona - ancho / 2) * 100}%`, width: `${ancho * 100}%` }} />
          <span ref={luna} className={estilos.luna}>
            <Sprite dibujo="luna" className={estilos.lunaSprite} />
          </span>
        </div>
      </div>
      <button type="button" className={estilos.detener} data-detener onPointerDown={detener} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), detener())} disabled={listo}>
        Detener
      </button>
    </div>
  );
}

/* ───────────────────────── 3 · Une los puntos (en orden y con reloj) ───────────────────────── */

function Puntos({ r, alGanar, decir, sacudir }: PropsParte) {
  const [ronda, setRonda] = useState(0);
  const [puntos, setPuntos] = useState<Punto[]>(() => colocarPuntos(r.puntos, Math.random));
  const [sig, setSig] = useState(0);
  const [fase, setFase] = useState<'jugando' | 'perdido' | 'listo'>('jugando');
  const [restante, setRestante] = useState(r.segundos);
  const fin = useRef(performance.now() + r.segundos * 1000);
  const luego = useLuego();

  useEffect(() => {
    if (fase !== 'jugando') return;
    const id = window.setInterval(() => {
      const falta = Math.max(0, (fin.current - performance.now()) / 1000);
      setRestante(falta);
      if (falta <= 0) {
        window.clearInterval(id);
        setFase('perdido');
        tocar('error');
        sacudir();
        decir('Se acabó el tiempo. Otra vez');
        luego(1300, () => {
          setPuntos(colocarPuntos(r.puntos, Math.random));
          setSig(0);
          setRestante(r.segundos);
          fin.current = performance.now() + r.segundos * 1000;
          setRonda((n) => n + 1);
          setFase('jugando');
        });
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [fase, ronda, r.puntos, r.segundos, decir, sacudir, luego]);

  function tocarPunto(i: number) {
    if (fase !== 'jugando' || i < sig) return;
    if (i !== sig) {
      // se equivocó de número: cuesta un poco de tiempo
      fin.current -= 1500;
      tocar('error');
      sacudir();
      decir(`Primero el ${sig + 1}`);
      return;
    }
    tocar('moneda');
    const n = sig + 1;
    setSig(n);
    if (n === puntos.length) {
      setFase('listo');
      alGanar();
    }
  }

  const unidos = puntos.slice(0, sig).map((p) => `${(p.x * 100).toFixed(1)},${(p.y * 100).toFixed(1)}`).join(' ');

  return (
    <div className={estilos.puntosEscena} data-fase={fase} data-siguiente={sig}>
      <Barra valor={Math.ceil(restante)} total={r.segundos} etiqueta="Tiempo" />
      <div className={estilos.cielo}>
        <svg className={estilos.lineas} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={unidos} fill="none" vectorEffect="non-scaling-stroke" />
        </svg>
        {puntos.map((p, i) => (
          <button
            key={`${ronda}-${i}`}
            type="button"
            data-orden={i}
            className={`${estilos.punto} ${i < sig ? estilos.unido : ''} ${i === sig ? estilos.siguiente : ''}`}
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
            onPointerDown={() => tocarPunto(i)}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), tocarPunto(i))}
            aria-label={`Estrella ${i + 1}`}
          >
            <Sprite dibujo="estrella" className={estilos.puntoSprite} />
            <b>{i + 1}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────── 4 · Linterna (buscar estrellas en la oscuridad) ───────────────────────── */

function Linterna({ r, alGanar, decir }: PropsParte) {
  const [estrellas] = useState<Punto[]>(() => esconder(r.escondidas, 0.26, Math.random));
  const [halladas, setHalladas] = useState<number[]>([]);
  const [luz, setLuz] = useState<Punto>({ x: 0.5, y: 0.5 });
  const [ancho, setAncho] = useState(300);
  const campo = useRef<HTMLDivElement>(null);
  const luzAntes = useRef<Punto>(luz);

  useEffect(() => {
    const medir = () => setAncho(campo.current?.clientWidth ?? 300);
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);

  function punto(e: PointerEvent): Punto {
    const c = campo.current!.getBoundingClientRect();
    return { x: (e.clientX - c.left) / c.width, y: (e.clientY - c.top) / c.height };
  }

  /** La luz sigue al dedo o al mouse. Es cuadrada en el cielo (4:5), así que la altura pesa menos. */
  function mover(e: PointerEvent) {
    const p = punto(e);
    luzAntes.current = p;
    setLuz(p);
  }

  function tocarCielo(e: PointerEvent) {
    const p = punto(e);
    // Solo se agarra una estrella que ya estaba iluminada antes de este toque.
    const previa = luzAntes.current;
    const i = estrellas.findIndex((s, k) => !halladas.includes(k) && distancia(p, s) <= 0.1 && iluminada(previa, s, r.radio));
    luzAntes.current = p;
    setLuz(p);
    if (i < 0) {
      tocar('click');
      return;
    }
    const nuevas = [...halladas, i];
    setHalladas(nuevas);
    tocar('moneda');
    if (nuevas.length === estrellas.length) {
      alGanar();
    } else {
      decir(`¡Una! Faltan ${estrellas.length - nuevas.length}`);
    }
  }

  const cerca =
    halladas.length < estrellas.length &&
    estrellas.some((s, k) => !halladas.includes(k) && !iluminada(luz, s, r.radio) && distancia(luz, s) <= r.radio * 2.1);
  const radioPx = Math.round(r.radio * ancho);
  const lista = halladas.length === estrellas.length;

  return (
    <div className={estilos.linternaEscena} data-hallo={halladas.length}>
      <p className={estilos.cuentaLuces}>
        {halladas.length}/{estrellas.length} estrellas
      </p>
      <div
        ref={campo}
        className={`${estilos.cielo} ${estilos.oscuro} ${cerca ? estilos.cerca : ''}`}
        style={{ '--lx': `${luz.x * 100}%`, '--ly': `${luz.y * 100}%`, '--r': `${radioPx}px`, '--r2': `${Math.round(radioPx * 0.6)}px` } as CSSProperties}
        data-estrellas={estrellas.map((s) => `${s.x.toFixed(3)},${s.y.toFixed(3)}`).join(';')}
        onPointerMove={mover}
        onPointerDown={tocarCielo}
        role="application"
        aria-label="Cielo oscuro: mueve la luz y toca las estrellas que aparezcan"
      >
        {estrellas.map((s, k) => {
          const hallada = halladas.includes(k);
          const visible = hallada || iluminada(luz, s, r.radio);
          return (
            <span
              key={k}
              data-escondida={k}
              className={`${estilos.escondida} ${visible ? estilos.visible : ''} ${hallada ? estilos.hallada : ''}`}
              style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}
            >
              <Sprite dibujo="estrella" className={estilos.puntoSprite} />
            </span>
          );
        })}
        <span className={estilos.penumbra} aria-hidden="true" />
      </div>
      {lista && <span className="solo-lector">Las encontraste todas</span>}
    </div>
  );
}

/* ───────────────────────── 5 · El brindis (tocar al ritmo del latido) ───────────────────────── */

function Brindis({ r, alGanar, decir, sacudir }: PropsParte) {
  const [racha, setRacha] = useState(0);
  const [listo, setListo] = useState(false);
  const corazon = useRef<HTMLDivElement>(null);
  const aro = useRef<HTMLSpanElement>(null);
  const zona = useRef<HTMLDivElement>(null);
  /** Los dos primeros latidos son de práctica; los que cuentan empiezan en el tercero. */
  const PRIMERO = 2;
  const estado = useRef({ revisado: PRIMERO - 1, acertado: -1 });
  const rachaRef = useRef(0);

  const sumar = useCallback(
    (acierto: boolean) => {
      const n = rachaBrindis(rachaRef.current, acierto);
      rachaRef.current = n;
      setRacha(n);
      if (acierto) {
        tocar('moneda');
        if (n >= r.racha) {
          setListo(true);
          alGanar();
          return;
        }
        decir(n === 1 ? '¡Bien!' : `¡${n} seguidos!`);
      } else {
        tocar('error');
        sacudir();
        decir('Fuera de ritmo');
      }
    },
    [r.racha, alGanar, decir, sacudir],
  );

  const ahora = useCuadro((t) => {
    const fase = (((t % r.periodo) + r.periodo) % r.periodo) / r.periodo;
    // El aro se encoge hacia el corazón y coincide con él justo en el latido.
    aro.current?.style.setProperty('--aro', String(2.4 - 1.4 * fase));
    // El corazón late un instante después de cada latido.
    corazon.current?.style.setProperty('--late', fase < 0.14 ? '1.18' : '1');
    if (zona.current) {
      zona.current.dataset.error = String(Math.round(errorLatido(t, r.periodo)));
      zona.current.dataset.latido = String(numeroLatido(t, r.periodo));
    }
    if (listo) return;
    // Un latido que pasó sin toque rompe la racha.
    const e = estado.current;
    const ultimo = Math.floor((t - r.tolerancia) / r.periodo);
    if (ultimo > e.revisado) {
      for (let n = e.revisado + 1; n <= ultimo; n++) {
        if (n >= PRIMERO && e.acertado !== n) sumar(false);
      }
      e.revisado = ultimo;
    }
  });

  function tocarLatido() {
    if (listo) return;
    const t = ahora();
    const n = numeroLatido(t, r.periodo);
    if (n < PRIMERO) return;
    const e = estado.current;
    if (errorLatido(t, r.periodo) <= r.tolerancia) {
      if (e.acertado === n) return; // el mismo latido no cuenta dos veces
      e.acertado = n;
      sumar(true);
    } else {
      sumar(false);
    }
  }

  return (
    <div className={estilos.brindisEscena}>
      <div className={estilos.pips} aria-label={`Latidos seguidos: ${racha} de ${r.racha}`}>
        {Array.from({ length: r.racha }, (_, i) => (
          <span key={i} className={i < racha ? estilos.pipLleno : ''} />
        ))}
      </div>
      <div ref={zona} className={estilos.latidoZona} data-error="0" data-latido="0" data-racha={racha}>
        <span ref={aro} className={estilos.aro} aria-hidden="true" />
        <div ref={corazon} className={estilos.latido}>
          <Sprite dibujo="corazon" className={estilos.latidoSprite} />
        </div>
      </div>
      <button type="button" className={estilos.detener} data-latir onPointerDown={tocarLatido} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), tocarLatido())} disabled={listo}>
        Brindar
      </button>
    </div>
  );
}
