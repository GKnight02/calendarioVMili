import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { por } from '../ambientes';
import { Aviso, useEnvio, useJuego } from '../comun';
import estilos from './Ramo.module.css';

/** ramos: cuántos pedidos de ramo hay que entregar (cada uno lleva una flor más que el anterior). */
type Config = { enunciado: string; ramos?: number };

const FLORES = [
  { sprite: 'rosa', uno: 'rosa', varias: 'rosas' },
  { sprite: 'tulipan', uno: 'tulipán', varias: 'tulipanes' },
  { sprite: 'girasol', uno: 'girasol', varias: 'girasoles' },
  { sprite: 'margarita', uno: 'margarita', varias: 'margaritas' },
] as const;

const MACETAS = 9;

type Fase = 'vacia' | 'brote' | 'abierta' | 'marchita';
type Maceta = { fase: Fase; flor: number; t: number; espera: number; abeja: boolean; ciclo: number };
type Partida = 'espera' | 'jugando' | 'perdido' | 'fin';
type Pedido = { total: number[]; falta: number[] };

const BROTE = 0.9;
const MARCHITA = 0.7;
const aleatorio = (a: number, b: number) => a + Math.random() * (b - a);
const nuevaMaceta = (espera: number): Maceta => ({ fase: 'vacia', flor: 0, t: 0, espera, abeja: false, ciclo: 0 });

/** Pedido del ramo n (1, 2, 3...): n + 2 flores repartidas en 2 o 3 tipos. */
function pedirRamo(n: number): Pedido {
  const cuantas = Math.min(n + 2, 7);
  const tipos = [0, 1, 2, 3].sort(() => Math.random() - 0.5).slice(0, n === 1 ? 2 : 3);
  const total = [0, 0, 0, 0];
  tipos.forEach((t) => (total[t] = 1));
  for (let i = tipos.length; i < cuantas; i++) total[tipos[Math.floor(Math.random() * tipos.length)]] += 1;
  return { total, falta: [...total] };
}

function nombrePedido(p: Pedido) {
  return p.total
    .map((n, i) => (n > 0 ? `${n} ${n === 1 ? FLORES[i].uno : FLORES[i].varias}` : ''))
    .filter(Boolean)
    .join(', ');
}

/**
 * La florería recibe pedidos de ramos. En la huerta nacen flores (brote, flor abierta, marchita)
 * y hay que cortar solo las del pedido. Una equivocada o una abeja cuesta una vida.
 */
export default function Ramo({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const ramos = Math.max(2, Math.min(config.ramos ?? 4, 6));
  const vida = por(dificultad, [4.4, 3.5, 2.8]);
  const pAbeja = por(dificultad, [0.12, 0.22, 0.32]);
  const vidasMax = por(dificultad, [4, 3, 3]);

  const huerta = useRef<Maceta[]>(Array.from({ length: MACETAS }, (_, i) => nuevaMaceta(0.3 + i * 0.35)));
  const juego = useRef({ vidas: vidasMax, ramo: 1, pedido: pedirRamo(1), pausa: false });
  const [macetas, setMacetas] = useState<Maceta[]>(() => huerta.current.map((m) => ({ ...m })));
  const [pedido, setPedido] = useState<Pedido>(() => juego.current.pedido);
  const [cortadas, setCortadas] = useState<number[]>([]);
  const [partida, setPartida] = useState<Partida>('espera');
  const [vidas, setVidas] = useState(vidasMax);
  const [entregados, setEntregados] = useState(0);
  const [mensaje, setMensaje] = useState('');
  const [sacudir, setSacudir] = useState(0);
  const [entrega, setEntrega] = useState(0);
  const { aviso: avisoRed, enviar, reintentar } = useEnvio();
  const temporizadores = useRef<number[]>([]);
  const mensajeId = useRef<number | undefined>(undefined);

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

  const foto = useCallback(() => setMacetas(huerta.current.map((m) => ({ ...m }))), []);

  const decir = useCallback((texto: string) => {
    setMensaje(texto);
    window.clearTimeout(mensajeId.current);
    mensajeId.current = window.setTimeout(() => setMensaje(''), 1500);
  }, []);

  const perder = useCallback(
    (aviso: string) => {
      if (juego.current.vidas <= 0) return;
      juego.current.vidas -= 1;
      setVidas(juego.current.vidas);
      setSacudir((n) => n + 1);
      tocar('error');
      if (juego.current.vidas <= 0) {
        setPartida('perdido');
        setMensaje('');
      } else decir(aviso);
    },
    [decir],
  );

  function empezar() {
    huerta.current = Array.from({ length: MACETAS }, (_, i) => nuevaMaceta(0.3 + i * 0.35));
    const primero = pedirRamo(1);
    juego.current = { vidas: vidasMax, ramo: 1, pedido: primero, pausa: false };
    setPedido(primero);
    setCortadas([]);
    setVidas(vidasMax);
    setEntregados(0);
    setMensaje('');
    foto();
    setPartida('jugando');
  }

  /** Qué flor sembrar: casi siempre una de las que faltan, para que el pedido sea posible. */
  function elegirFlor(): number {
    const faltan = juego.current.pedido.falta.flatMap((n, i) => (n > 0 ? [i] : []));
    if (faltan.length && Math.random() < 0.65) return faltan[Math.floor(Math.random() * faltan.length)];
    return Math.floor(Math.random() * FLORES.length);
  }

  // El reloj de la huerta: brotan, abren y se marchitan las flores.
  useEffect(() => {
    if (partida !== 'jugando') return;
    let ultimo = performance.now();
    const id = window.setInterval(() => {
      const ahora = performance.now();
      const dt = Math.min(0.25, (ahora - ultimo) / 1000);
      ultimo = ahora;
      for (const m of huerta.current) {
        if (m.fase === 'vacia') {
          m.espera -= dt;
          if (m.espera <= 0) {
            m.fase = 'brote';
            m.flor = elegirFlor();
            m.t = 0;
            m.abeja = false;
            m.ciclo += 1;
          }
        } else if (m.fase === 'brote') {
          m.t += dt;
          if (m.t >= BROTE) {
            m.fase = 'abierta';
            m.t = 0;
            m.abeja = Math.random() < pAbeja;
          }
        } else if (m.fase === 'abierta') {
          m.t += dt;
          if (m.t >= vida) {
            m.fase = 'marchita';
            m.t = 0;
            m.abeja = false;
          }
        } else {
          m.t += dt;
          if (m.t >= MARCHITA) Object.assign(m, nuevaMaceta(aleatorio(0.4, 1.4)), { ciclo: m.ciclo });
        }
      }
      foto();
    }, 50);
    return () => window.clearInterval(id);
    // elegirFlor lee solo refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partida, vida, pAbeja, foto]);

  function cortar(i: number) {
    if (partida !== 'jugando' || juego.current.pausa) return;
    const m = huerta.current[i];
    if (m.fase !== 'abierta') return;
    const reposo = () => Object.assign(m, nuevaMaceta(aleatorio(0.6, 1.4)), { ciclo: m.ciclo });

    if (m.abeja) {
      reposo();
      foto();
      perder('¡Ay, había una abeja!');
      return;
    }
    const pide = juego.current.pedido;
    const flor = m.flor;
    reposo();
    foto();
    if (pide.falta[flor] <= 0) {
      perder(`Ese ramo no lleva ${FLORES[flor].varias}`);
      return;
    }

    pide.falta[flor] -= 1;
    setPedido({ total: pide.total, falta: [...pide.falta] });
    setCortadas((c) => [...c, flor]);
    tocar('petalo');
    if (pide.falta.some((n) => n > 0)) {
      decir('¡Bien cortada!');
      return;
    }

    // Ramo completo.
    juego.current.pausa = true;
    const hechos = juego.current.ramo;
    setEntregados(hechos);
    setEntrega((n) => n + 1);
    if (hechos >= ramos) {
      setPartida('fin');
      setMensaje('');
      tocar('premio');
      luego(1100, () => void enviar(() => enviarPuntaje(ramos)));
      return;
    }
    tocar('nivel');
    decir('¡Ramo listo!');
    luego(1500, () => {
      juego.current.ramo = hechos + 1;
      juego.current.pedido = pedirRamo(hechos + 1);
      juego.current.pausa = false;
      setPedido(juego.current.pedido);
      setCortadas([]);
    });
  }

  const guia =
    partida === 'fin'
      ? '¡Todos los ramos entregados!'
      : mensaje || `Ramo ${Math.min(entregados + 1, ramos)}: ${nombrePedido(pedido)}`;
  const lleva = cortadas.length;

  return (
    <Cabina
      tema="jardin"
      nombre="Florería"
      icono="tulipan"
      dia={dia}
      como="Llegan pedidos de ramos. Corta solo las flores que piden cuando estén abiertas, antes de que se marchiten. Cuidado con las abejas y con las flores que no son del pedido."
      onEmpezar={empezar}
      enunciado={config.enunciado}
      sacudida={sacudir}
      hud={
        <>
          <Dato etiqueta="Ramos" valor={`${entregados}/${ramos}`} />
          <Barra valor={entregados} total={ramos} etiqueta="Ramos entregados" />
          <Dato etiqueta="Vidas" valor={vidas} icono="corazon" alerta={vidas <= 1} />
        </>
      }
    >
      <div className={estilos.floreria} data-partida={partida} data-ramo={Math.min(entregados + 1, ramos)}>
        <div className={estilos.toldo} aria-hidden="true" />

        <div className={estilos.atencion}>
          <span className={estilos.florista} aria-hidden="true">
            <Sprite dibujo="buho" className={estilos.buho} />
          </span>
          <p className={estilos.globo} role="status" aria-live="polite">
            {guia}
          </p>
        </div>

        <div className={estilos.mostrador}>
          <div className={estilos.pedido} aria-label="Pedido del ramo">
            <b className={estilos.titularPedido}>Pedido</b>
            {pedido.total.map((n, i) =>
              n > 0 ? (
                <span key={i} className={`${estilos.linea} ${pedido.falta[i] === 0 ? estilos.completa : ''}`} data-flor={i} data-falta={pedido.falta[i]}>
                  <Sprite dibujo={FLORES[i].sprite} className={estilos.icono} />
                  <span>
                    {n - pedido.falta[i]}/{n}
                  </span>
                </span>
              ) : null,
            )}
          </div>

          <div className={estilos.jarron} key={entrega} data-lleno={partida === 'fin' || (lleva > 0 && pedido.falta.every((n) => n === 0))} aria-hidden="true">
            <div className={estilos.flores}>
              {cortadas.map((f, k) => (
                <Sprite
                  key={k}
                  dibujo={FLORES[f].sprite}
                  className={estilos.enRamo}
                  style={{ '--k': k, '--n': Math.max(cortadas.length, 3) } as CSSProperties}
                />
              ))}
            </div>
            <span className={estilos.vasija} />
          </div>
        </div>

        <div className={estilos.huerta} role="group" aria-label="Huerta">
          {macetas.map((m, i) => {
            const util = m.fase === 'abierta' && !m.abeja && pedido.falta[m.flor] > 0;
            const apuro = m.fase === 'abierta' && m.t > vida - 1;
            const nombre = FLORES[m.flor].uno;
            const accion =
              m.fase === 'vacia'
                ? 'Maceta vacía'
                : m.fase === 'brote'
                  ? 'Brote'
                  : m.fase === 'marchita'
                    ? 'Marchita'
                    : m.abeja
                      ? `${nombre} con abeja`
                      : `${nombre}: cortar`;
            return (
              <button
                key={i}
                type="button"
                className={`${estilos.maceta} ${m.fase === 'abierta' ? estilos.abierta : ''} ${util ? estilos.util : ''} ${apuro ? estilos.apuro : ''}`}
                data-maceta={i}
                data-fase={m.fase}
                data-flor={m.fase === 'abierta' ? m.flor : undefined}
                data-util={m.fase === 'abierta' ? (util ? 'si' : 'no') : undefined}
                style={{ '--i': i } as CSSProperties}
                onClick={() => cortar(i)}
                disabled={partida !== 'jugando'}
                aria-label={`Maceta ${i + 1}: ${accion}`}
              >
                <span className={estilos.planta} aria-hidden="true">
                  {m.fase === 'brote' && <span key={m.ciclo} className={estilos.brote} style={{ '--b': Math.min(1, m.t / BROTE) } as CSSProperties} />}
                  {(m.fase === 'abierta' || m.fase === 'marchita') && (
                    <Sprite
                      key={m.ciclo}
                      dibujo={FLORES[m.flor].sprite}
                      className={`${estilos.flor} ${m.fase === 'marchita' ? estilos.mustia : ''}`}
                    />
                  )}
                  {m.abeja && (
                    <span className={estilos.abeja}>
                      <i />
                    </span>
                  )}
                </span>
                <span className={estilos.tierra} aria-hidden="true" />
                <span className={estilos.tiempo} aria-hidden="true">
                  <span style={{ width: m.fase === 'abierta' ? `${Math.max(0, 100 - (m.t / vida) * 100)}%` : '0%' }} />
                </span>
              </button>
            );
          })}
        </div>

        {partida === 'perdido' && (
          <div className={estilos.marchito}>
            <Sprite dibujo="tulipan" className={estilos.cuadro} />
            <p>¡Se marchitó el pedido!</p>
            <button type="button" className={estilos.otra} onClick={empezar}>
              Otra vez
            </button>
          </div>
        )}
      </div>
      <Aviso texto={avisoRed} onReintentar={reintentar} />
    </Cabina>
  );
}
