import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { Aviso, useEnvio, useJuego } from '../comun';
import {
  DORADO,
  FRENO,
  GARRA_INICIO,
  GARRA_MAX,
  GARRA_MIN,
  NOMBRES,
  POZO,
  agarre,
  baseDe,
  enVista,
  entrega,
  envolver,
  faltanDe,
  nuevoTipo,
  pedidoDe,
  reglas,
  tiposIniciales,
  velocidad,
  type Agarre,
  type Tipo,
} from './peluchera';
import estilos from './Peluchera.module.css';

/** pedido (de 3 a 12 peluches, 8 por defecto) e intentos son opcionales: por defecto salen de la dificultad (ver peluchera.ts). */
type Config = { enunciado: string; pedido?: number; intentos?: number };

type Partida = 'espera' | 'jugando' | 'perdido' | 'fin';
type Fase = 'mueve' | 'baja' | 'cierra' | 'sube' | 'lleva' | 'resbala' | 'suelta' | 'vuelve' | 'quieto';
type Estado = 'banda' | 'ausente' | 'llevado' | 'cae';
type Ranura = { base: number; tipo: Tipo; est: Estado; x: number; lift: number; vy: number; aterriza: boolean };

/** Medidas de la vitrina en píxeles (la cinta del suelo y el riel de arriba) y tiempos de cada tramo (ms). */
const SUELO = 56;
const RIEL = 18;
const CABEZA = 16;
const T_BAJA = 720;
const T_CIERRA = 360;
const T_SUBE = 720;
const T_VUELVE = 650;
/** Velocidad de la garra con el dedo o las flechas, y cuánto la persigue su posición real (unidades por segundo). */
const V_MANDO = 58;
const V_GARRA = 100;
const V_CARGA = 50;

const entre = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const suave = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/**
 * La peluchera: una cinta lleva los peluches hacia la salida, acelerando y frenando. Mueve la garra, bájala
 * y llévate los peluches del pedido hasta la salida. Si apenas lo rozas se resbala: aprieta a tiempo. Hay pocos
 * intentos, pero el osito dorado regala más.
 */
export default function Peluchera({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const r = reglas(dificultad, config);
  const pedido = pedidoDe(r);

  const escenario = useRef<HTMLDivElement>(null);
  const garra = useRef<HTMLDivElement>(null);
  const cable = useRef<HTMLSpanElement>(null);
  const cabeza = useRef<HTMLDivElement>(null);
  const banda = useRef<HTMLDivElement>(null);
  const celdas = useRef<(HTMLDivElement | null)[]>([]);
  const temporizadores = useRef<number[]>([]);
  const mensajeId = useRef<number | undefined>(undefined);

  const nuevaSim = () => {
    const tipos = tiposIniciales(r, Math.random);
    return {
      fase: 'mueve' as Fase,
      tf: 0,
      ms: 0,
      off: 0,
      x: GARRA_INICIO,
      obj: GARRA_INICIO,
      x0: GARRA_INICIO,
      y: 0,
      abre: 1,
      ag: null as Agarre | null,
      ranuras: tipos.map((tipo, i): Ranura => ({ base: baseDe(i), tipo, est: 'banda', x: baseDe(i), lift: 0, vy: 0, aterriza: false })),
      entregados: [] as Tipo[],
      intentos: r.intentos,
      slip: { abierta: false, hasta: 0, hecha: false },
      teclas: { izq: false, der: false },
      geo: { W: 360, H: 380, z: 3 },
    };
  };
  const sim = useRef(nuevaSim());

  const [partida, setPartida] = useState<Partida>('espera');
  const [tipos, setTipos] = useState<Tipo[]>(() => sim.current.ranuras.map((q) => q.tipo));
  const [entregados, setEntregados] = useState<Tipo[]>([]);
  const [intentos, setIntentos] = useState(r.intentos);
  const [resbala, setResbala] = useState(false);
  const [z, setZ] = useState(3);
  const [mensaje, setMensaje] = useState({ texto: '', n: 0 });
  const [sacudir, setSacudir] = useState(0);
  const { aviso: avisoRed, enviar, reintentar } = useEnvio();

  const luego = useCallback((ms: number, f: () => void) => {
    temporizadores.current.push(window.setTimeout(f, ms));
  }, []);
  useEffect(() => {
    const t = temporizadores.current;
    return () => {
      t.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(mensajeId.current);
    };
  }, []);

  const decir = useCallback((texto: string) => {
    setMensaje((a) => ({ texto, n: a.n + 1 }));
    window.clearTimeout(mensajeId.current);
    mensajeId.current = window.setTimeout(() => setMensaje((a) => ({ ...a, texto: '' })), 1500);
  }, []);

  function empezar() {
    sim.current = nuevaSim();
    setTipos(sim.current.ranuras.map((q) => q.tipo));
    setEntregados([]);
    setIntentos(r.intentos);
    setResbala(false);
    setMensaje({ texto: '', n: 0 });
    setPartida('jugando');
  }

  // El bucle de la vitrina: la cinta, la garra y cada peluche, cuadro a cuadro.
  useEffect(() => {
    if (partida !== 'jugando') return;
    const el = escenario.current;
    if (!el) return;
    const s = sim.current;
    const g = s.geo;

    const medir = () => {
      g.W = el.clientWidth;
      g.H = el.clientHeight;
      g.z = g.W >= 420 ? 4 : 3;
      setZ(g.z);
    };
    medir();
    window.addEventListener('resize', medir);

    let marco = 0;
    let ultimo = performance.now();
    let vivo = true;
    let dibujado = '';

    const px = (u: number) => (u / 100) * g.W;
    const alto = () => 16 * g.z;
    /** Cuánto baja la garra hasta quedar a la altura de los peluches. */
    const recorrido = () => g.H - SUELO - alto() - RIEL - CABEZA + 6;
    const faltan = () => faltanDe(pedido, s.entregados);

    const ir = (f: Fase) => {
      s.fase = f;
      s.tf = 0;
      el.dataset.fase = f;
    };

    /** Terminó un intento: o se ganó, o se acabaron los intentos, o se sigue. */
    const listo = () => {
      if (s.entregados.length >= pedido.length) {
        ir('quieto');
        setPartida('fin');
        tocar('premio');
        luego(1100, () => void enviar(() => enviarPuntaje(pedido.length)));
      } else if (s.intentos <= 0) {
        ir('quieto');
        setPartida('perdido');
        tocar('error');
      } else {
        s.obj = s.x;
        ir('mueve');
      }
    };

    const alCerrar = () => {
      const cerca = s.ranuras
        .map((q, id) => ({ id, x: q.x, q }))
        .filter((c) => c.q.est === 'banda' && enVista(c.x));
      s.ag = agarre(s.x, cerca, r);
      s.slip = { abierta: false, hasta: 0, hecha: false };
      if (s.ag) {
        s.ranuras[s.ag.id].est = 'llevado';
        tocar('moneda');
        decir(s.ag.firme ? '¡Lo tienes!' : 'Lo agarró apenas…');
      } else {
        tocar('paso');
        decir('Puro aire…');
      }
    };

    const entregar = (id: number) => {
      const q = s.ranuras[id];
      q.est = 'ausente';
      const que = entrega(q.tipo, faltan());
      if (que === 'pedido') {
        s.entregados = [...s.entregados, q.tipo];
        setEntregados(s.entregados);
        tocar('exito');
        decir(`¡${NOMBRES[q.tipo]}!`);
      } else if (que === 'dorado') {
        s.intentos += r.extra;
        setIntentos(s.intentos);
        tocar('bonus');
        decir(`¡Dorado! +${r.extra} intentos`);
      } else {
        tocar('error');
        setSacudir((n) => n + 1);
        decir((pedido as string[]).includes(q.tipo) ? 'Ese ya lo tenías' : 'Ese no era');
      }
      s.x0 = s.x;
      if (s.entregados.length >= pedido.length) listo();
      else ir('vuelve');
    };

    /** La posición de un peluche en pantalla (px) y a qué altura sobre la cinta flota. */
    const dibujar = (ahora: number) => {
      const L = s.y * recorrido();
      if (garra.current) garra.current.style.transform = `translateX(${px(s.x)}px)`;
      if (cable.current) cable.current.style.height = `${Math.round(L)}px`;
      if (cabeza.current) {
        cabeza.current.style.transform = `translateY(${Math.round(L)}px)`;
        cabeza.current.style.setProperty('--abre', s.abre.toFixed(2));
      }
      if (banda.current) banda.current.style.backgroundPositionX = `${Math.round(px(s.off))}px`;
      const ancho = alto();
      s.ranuras.forEach((q, i) => {
        const nodo = celdas.current[i];
        if (!nodo) return;
        const visible = q.est === 'llevado' || q.est === 'cae' || (q.est === 'banda' && enVista(q.x));
        nodo.style.display = visible ? 'block' : 'none';
        if (!visible) return;
        let alzada = q.lift;
        let giro = 0;
        if (q.est === 'banda') alzada = Math.round(Math.sin(ahora / 260 + i * 1.3) * 1.5);
        if (q.est === 'llevado') {
          q.x = s.x;
          alzada = recorrido() * (1 - s.y);
          const flojo = s.ag && !s.ag.firme;
          giro = flojo ? Math.sin(ahora / 70) * (s.slip.abierta ? 14 : 5) : Math.sin(ahora / 240) * 1.5;
        }
        nodo.style.transform = `translate(${px(q.x) - ancho / 2}px, ${-alzada}px) rotate(${giro.toFixed(1)}deg)`;
      });
    };

    const paso = (ahora: number) => {
      if (!vivo) return;
      const dt = Math.min(0.05, (ahora - ultimo) / 1000);
      ultimo = ahora;
      s.ms += dt * 1000;
      s.tf += dt * 1000;

      // La cinta: casi se detiene mientras baja la garra y acelera y frena como una ola.
      const freno = s.fase === 'baja' || s.fase === 'cierra' ? FRENO : 1;
      s.off += velocidad(r, s.ms, s.entregados.length) * freno * dt;
      s.ranuras.forEach((q) => {
        if (q.est === 'banda' || q.est === 'ausente') q.x = envolver(q.base + s.off);
        if (q.est === 'ausente' && !enVista(q.x)) {
          // Una ranura vacía vuelve a llenarse cuando pasa por fuera de la vitrina.
          q.tipo = nuevoTipo(faltan(), s.ranuras.filter((o) => o.est !== 'ausente').map((o) => o.tipo), Math.random);
          q.est = 'banda';
          setTipos(s.ranuras.map((o) => o.tipo));
        }
      });

      switch (s.fase) {
        case 'mueve': {
          const dir = (s.teclas.der ? 1 : 0) - (s.teclas.izq ? 1 : 0);
          s.obj = entre(s.obj + dir * V_MANDO * dt, GARRA_MIN, GARRA_MAX);
          s.x += entre(s.obj - s.x, -V_GARRA * dt, V_GARRA * dt);
          s.abre = Math.min(1, s.abre + dt * 4);
          break;
        }
        case 'baja':
          s.y = suave(Math.min(1, s.tf / T_BAJA));
          if (s.tf >= T_BAJA) {
            ir('cierra');
            alCerrar();
          }
          break;
        case 'cierra': {
          const meta = s.ag ? 0.3 : 0;
          s.abre = 1 + (meta - 1) * suave(Math.min(1, s.tf / T_CIERRA));
          if (s.tf >= T_CIERRA) ir('sube');
          break;
        }
        case 'sube':
          s.y = 1 - suave(Math.min(1, s.tf / T_SUBE));
          if (s.tf >= T_SUBE) {
            s.y = 0;
            s.x0 = s.x;
            if (s.ag) ir('lleva');
            else listo();
          }
          break;
        case 'lleva': {
          const q = s.ranuras[s.ag!.id];
          const dur = Math.max(900, (Math.abs(s.x0 - POZO) / V_CARGA) * 1000);
          const p = Math.min(1, s.tf / dur);
          s.x = s.x0 + (POZO - s.x0) * suave(p);
          if (!s.ag!.firme) {
            if (!s.slip.abierta && !s.slip.hecha && p >= 0.4) {
              s.slip = { abierta: true, hasta: s.ms + r.ventana, hecha: true };
              setResbala(true);
              decir('¡Se resbala! ¡Aprieta!');
              tocar('golpe');
            }
            if (s.slip.abierta) {
              // Mientras se resbala, la garra se queda temblando en su sitio.
              s.tf -= dt * 1000;
              if (s.ms >= s.slip.hasta) {
                s.slip.abierta = false;
                setResbala(false);
                q.est = 'cae';
                q.vy = 0;
                q.lift = recorrido();
                q.aterriza = true;
                s.abre = 1;
                tocar('error');
                decir('¡Se cayó!');
                ir('resbala');
                break;
              }
            }
          }
          if (p >= 1) {
            q.est = 'cae';
            q.vy = 0;
            q.lift = recorrido();
            q.aterriza = false;
            ir('suelta');
          }
          break;
        }
        case 'resbala':
          s.abre = Math.min(1, s.abre + dt * 4);
          break;
        case 'suelta':
          s.abre = Math.min(1, s.abre + dt * 4);
          break;
        case 'vuelve': {
          const p = Math.min(1, s.tf / T_VUELVE);
          s.x = s.x0 + (GARRA_INICIO - s.x0) * suave(p);
          s.abre = Math.min(1, s.abre + dt * 4);
          if (p >= 1) listo();
          break;
        }
      }

      // Lo que cae: al pozo (entrega) o de vuelta a la cinta (se resbaló).
      s.ranuras.forEach((q, id) => {
        if (q.est !== 'cae') return;
        q.vy += 1900 * dt;
        q.lift -= q.vy * dt;
        if (q.aterriza && q.lift <= 0) {
          q.lift = 0;
          q.est = 'banda';
          q.base = envolver(q.x - s.off);
          q.aterriza = false;
          s.x0 = s.x;
          ir('vuelve');
        } else if (!q.aterriza && q.lift <= -alto() * 0.85) {
          entregar(id);
        }
      });

      dibujar(ahora);
      // Para que las pruebas del navegador (y el panel) vean la vitrina.
      const estado = s.ranuras.map((q, i) => `${i}:${q.tipo}:${q.est === 'banda' ? q.x.toFixed(1) : q.est}`).join(';');
      if (estado !== dibujado) {
        dibujado = estado;
        el.dataset.peluches = estado;
      }
      el.dataset.garra = s.x.toFixed(1);
      el.dataset.faltan = faltan().join(',');
      el.dataset.resbala = s.slip.abierta ? 'si' : 'no';
      el.dataset.intentos = String(s.intentos);
      marco = requestAnimationFrame(paso);
    };

    el.dataset.fase = s.fase;
    marco = requestAnimationFrame(paso);
    return () => {
      vivo = false;
      cancelAnimationFrame(marco);
      window.removeEventListener('resize', medir);
    };
    // El bucle se arma una sola vez por partida; lo demás vive en refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partida === 'jugando']);

  const bajar = useCallback(() => {
    const s = sim.current;
    if (s.fase !== 'mueve' || partida !== 'jugando' || s.intentos <= 0) return;
    s.intentos -= 1;
    setIntentos(s.intentos);
    s.ag = null;
    s.y = 0;
    s.tf = 0;
    s.fase = 'baja';
    if (escenario.current) escenario.current.dataset.fase = 'baja';
    tocar('salto');
  }, [partida]);

  const apretar = useCallback(() => {
    const s = sim.current;
    if (!s.slip.abierta || !s.ag) return;
    s.slip.abierta = false;
    s.ag.firme = true;
    setResbala(false);
    tocar('combo');
    decir('¡Bien apretado!');
  }, [decir]);

  const mandar = useCallback((lado: 'izq' | 'der', activo: boolean) => {
    sim.current.teclas[lado] = activo;
  }, []);

  useEffect(() => {
    if (partida !== 'jugando') return;
    const baja = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft') mandar('izq', true);
      else if (e.code === 'ArrowRight') mandar('der', true);
      else if (e.code === 'Space' || e.code === 'Enter') {
        if (e.repeat) return;
        if (sim.current.slip.abierta) apretar();
        else bajar();
      } else return;
      e.preventDefault();
    };
    const sube = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft') mandar('izq', false);
      else if (e.code === 'ArrowRight') mandar('der', false);
    };
    window.addEventListener('keydown', baja);
    window.addEventListener('keyup', sube);
    return () => {
      window.removeEventListener('keydown', baja);
      window.removeEventListener('keyup', sube);
      sim.current.teclas = { izq: false, der: false };
    };
  }, [partida, bajar, apretar, mandar]);

  /** Tocar o arrastrar la vitrina lleva la garra hasta ahí; si se está resbalando, aprieta. */
  const alPuntero = (e: PointerEvent<HTMLDivElement>) => {
    const s = sim.current;
    if (e.type === 'pointerdown' && s.slip.abierta) return apretar();
    if (s.fase !== 'mueve' || (e.type === 'pointermove' && !e.buttons)) return;
    const caja = e.currentTarget.getBoundingClientRect();
    s.obj = entre(((e.clientX - caja.left) / caja.width) * 100, GARRA_MIN, GARRA_MAX);
  };

  const sinPedir = [...new Set(faltanDe(pedido, entregados))];
  /** Cuántos de cada tipo ya se sacaron: tacha los primeros del pedido de ese tipo. */
  const cuenta: Record<string, number> = {};
  entregados.forEach((t) => (cuenta[t] = (cuenta[t] ?? 0) + 1));
  const guia =
    partida === 'fin'
      ? '¡Pedido completo!'
      : mensaje.texto ||
        (entregados.length === 0 && intentos === r.intentos
          ? 'Mueve la garra y baja sobre el peluche del pedido'
          : `Ahora busca: ${sinPedir.map((t) => NOMBRES[t].toLowerCase()).join(', ')}`);

  return (
    <Cabina
      tema="peluchera"
      nombre="Peluche"
      icono="osito"
      dia={dia}
      como="Mueve la garra, bájala y lleva los peluches del pedido hasta la salida. Si apenas lo rozas se resbala: aprieta a tiempo. El osito dorado regala intentos."
      onEmpezar={empezar}
      enunciado={config.enunciado}
      sacudida={sacudir}
      hud={
        <>
          <Dato etiqueta="Peluches" valor={`${entregados.length}/${pedido.length}`} icono="osito" />
          <Barra valor={entregados.length} total={pedido.length} etiqueta="Peluches del pedido" />
          <Dato etiqueta="Intentos" valor={intentos} icono="estrella" alerta={intentos <= 2} />
        </>
      }
    >
      <div className={estilos.pedido} aria-label="Pedido" role="list">
        {pedido.map((t, i) => {
          const orden = pedido.slice(0, i).filter((o) => o === t).length;
          const listo = orden < (cuenta[t] ?? 0);
          return (
            <span key={i} role="listitem" className={`${estilos.chip} ${listo ? estilos.listo : ''}`} title={NOMBRES[t]}>
              <Sprite dibujo={t} className={estilos.chipSprite} />
              <b>{NOMBRES[t]}</b>
            </span>
          );
        })}
        <span className={estilos.extra} title="Si lo sacas, regala intentos" role="listitem">
          <Sprite dibujo={DORADO} className={estilos.chipSprite} />
          <b>Osito dorado: +{r.extra} intentos</b>
        </span>
      </div>

      <div
        ref={escenario}
        className={estilos.escenario}
        style={{ '--z': z, '--suelo': `${SUELO}px`, '--riel': `${RIEL}px`, '--cabeza': `${CABEZA}px` } as CSSProperties}
        data-fase="mueve"
        data-peluchera=""
        data-partida={partida}
        onPointerDown={alPuntero}
        onPointerMove={alPuntero}
      >
        <div className={estilos.fondo} aria-hidden="true">
          <span className={estilos.luces} />
          <span className={estilos.estante} />
        </div>
        <div className={estilos.riel} aria-hidden="true" />
        <div ref={banda} className={estilos.banda} aria-hidden="true" />

        <div className={estilos.peluches} aria-hidden="true">
          {tipos.map((t, i) => (
            <div
              key={i}
              ref={(n) => {
                celdas.current[i] = n;
              }}
              className={`${estilos.peluche} ${t === DORADO ? estilos.dorado : ''}`}
              data-i={i}
              data-tipo={t}
            >
              <Sprite dibujo={t} className={estilos.sprite} />
            </div>
          ))}
        </div>

        <div className={estilos.pozo} aria-hidden="true">
          <span className={estilos.boca}>Salida</span>
        </div>

        <div ref={garra} className={estilos.garra} aria-hidden="true">
          <span ref={cable} className={estilos.cable} />
          <div ref={cabeza} className={estilos.cabeza}>
            <span className={`${estilos.dedo} ${estilos.izq}`} />
            <span className={`${estilos.dedo} ${estilos.der}`} />
          </div>
        </div>

        <span className={estilos.cristal} aria-hidden="true" />

        {mensaje.texto && (
          <p key={mensaje.n} className={estilos.cartel} role="status">
            {mensaje.texto}
          </p>
        )}

        {partida === 'perdido' && (
          <div className={estilos.perdida} onPointerDown={(e) => e.stopPropagation()}>
            <Sprite dibujo="osito" className={estilos.cuadro} />
            <p>Se acabaron los intentos</p>
            <button type="button" className={estilos.otra} onClick={empezar}>
              Otra vez
            </button>
          </div>
        )}
      </div>

      <p className={estilos.guia} role="status" aria-live="polite">
        {guia}
      </p>

      <div className={estilos.mandos}>
        <button
          type="button"
          className={`${estilos.flecha} ${estilos.aIzq}`}
          aria-label="Mover la garra a la izquierda"
          onPointerDown={() => mandar('izq', true)}
          onPointerUp={() => mandar('izq', false)}
          onPointerLeave={() => mandar('izq', false)}
          onPointerCancel={() => mandar('izq', false)}
          onContextMenu={(e) => e.preventDefault()}
          disabled={partida !== 'jugando'}
        />
        <button type="button" className={estilos.bajar} onClick={bajar} disabled={partida !== 'jugando'}>
          Bajar
        </button>
        <button
          type="button"
          className={`${estilos.flecha} ${estilos.aDer}`}
          aria-label="Mover la garra a la derecha"
          onPointerDown={() => mandar('der', true)}
          onPointerUp={() => mandar('der', false)}
          onPointerLeave={() => mandar('der', false)}
          onPointerCancel={() => mandar('der', false)}
          onContextMenu={(e) => e.preventDefault()}
          disabled={partida !== 'jugando'}
        />
      </div>
      <button type="button" className={`${estilos.apretar} ${resbala ? estilos.alerta : ''}`} onClick={apretar} disabled={!resbala}>
        Apretar
      </button>
      <Aviso texto={avisoRed} onReintentar={reintentar} />
    </Cabina>
  );
}
