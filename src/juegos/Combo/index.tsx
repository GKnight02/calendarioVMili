import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { Aviso, useEnvio, useJuego } from '../comun';
import { faltan, mejorJugada } from './bot';
import {
  LADO,
  PIEZAS,
  columna,
  crear,
  cumplido,
  esJugada,
  fila,
  intercambio,
  jugadas,
  reglas,
  resolver,
  revolver,
  vecinas,
  type Celda,
} from './tablero';
import estilos from './Combo.module.css';

/** movimientos y pedidos son opcionales: por defecto salen de la dificultad (ver tablero.ts). */
type Config = { enunciado: string; movimientos?: number; pedidos?: Record<string, number> };

type Partida = 'jugando' | 'ocupado' | 'perdido' | 'fin';

const COMBOS = ['¡Combo!', '¡Doble combo!', '¡Triple combo!', '¡Increíble!'];
/** Cuánto tarda cada tramo de una jugada (ms): el cambio, el estallido y la caída. */
const T_CAMBIO = 160;
const T_ESTALLIDO = 220;
const T_CAIDA = 300;
/** Si pasa este tiempo sin jugar, se ilumina una jugada buena. */
const T_PISTA = 7000;

/**
 * Combo de cine: en la dulcería hay que preparar el pedido de la función. Se intercambian dos piezas
 * vecinas para juntar 3 o más iguales; las que estallan cuentan para el pedido. Una línea de 4 deja una
 * estrella que limpia su fila y su columna. Hay pocos movimientos, así que cada uno cuenta.
 */
export default function Combo({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const r = reglas(dificultad, config);

  const id = useRef({ n: 0 });
  const [celdas, setCeldas] = useState<Celda[]>(() => crear(id.current, r.tipos, Math.random));
  const [partida, setPartida] = useState<Partida>('jugando');
  const [movs, setMovs] = useState(r.movimientos);
  const [llevamos, setLlevamos] = useState<number[]>(() => PIEZAS.map(() => 0));
  const [elegida, setElegida] = useState<number | null>(null);
  const [estallan, setEstallan] = useState<number[]>([]);
  const [nacen, setNacen] = useState<number[]>([]);
  const [pista, setPista] = useState<[number, number] | null>(null);
  const [mensaje, setMensaje] = useState({ texto: '', n: 0 });
  const [sacudir, setSacudir] = useState(0);
  const { aviso: avisoRed, enviar, reintentar } = useEnvio();

  const temporizadores = useRef<number[]>([]);
  const mensajeId = useRef<number | undefined>(undefined);
  const toque = useRef<{ i: number; x: number; y: number } | null>(null);
  const deslizo = useRef(false);

  const luego = useCallback((ms: number, f: () => void) => {
    temporizadores.current.push(window.setTimeout(f, ms));
  }, []);
  useEffect(() => {
    const t = temporizadores.current;
    return () => {
      t.forEach((x) => window.clearTimeout(x));
      window.clearTimeout(mensajeId.current);
    };
  }, []);

  const decir = useCallback((texto: string) => {
    setMensaje((a) => ({ texto, n: a.n + 1 }));
    window.clearTimeout(mensajeId.current);
    mensajeId.current = window.setTimeout(() => setMensaje((a) => ({ ...a, texto: '' })), 1300);
  }, []);

  function empezar() {
    temporizadores.current.forEach((x) => window.clearTimeout(x));
    temporizadores.current = [];
    setCeldas(crear(id.current, r.tipos, Math.random));
    setMovs(r.movimientos);
    setLlevamos(PIEZAS.map(() => 0));
    setElegida(null);
    setEstallan([]);
    setNacen([]);
    setPista(null);
    setMensaje({ texto: '', n: 0 });
    setPartida('jugando');
  }

  // Si pasa un rato sin jugar, se ilumina una jugada que sirva para el pedido.
  useEffect(() => {
    setPista(null);
    if (partida !== 'jugando') return;
    const t = window.setTimeout(() => setPista(mejorJugada(celdas, faltan(r.pedidos, llevamos), r.tipos)), T_PISTA);
    return () => window.clearTimeout(t);
    // el pedido no cambia durante la partida
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partida, celdas, llevamos]);

  /** Juega los estallidos de la jugada uno tras otro: marca, quita, deja caer y repite. */
  function correr(tablero: Celda[], foco: number[], quedan: number) {
    const res = resolver(tablero, foco, id.current, r.tipos, Math.random);
    const total = [...llevamos];
    let t = 0;
    res.pasos.forEach((p, k) => {
      luego(t, () => {
        setCeldas(p.marcado);
        setEstallan(p.quitadas);
        setNacen(p.creadas);
        setLlevamos((l) => l.map((n, i) => n + p.cuentas[i]));
        if (p.estrella) {
          tocar('bonus');
          decir('¡Estrella!');
        } else if (k > 0) {
          tocar('combo');
          decir(COMBOS[Math.min(k - 1, COMBOS.length - 1)]);
        } else {
          tocar('moneda');
          if (p.creadas.length) decir('¡Nació una estrella!');
        }
      });
      // Las cascadas se aceleran: cada paso tras el primero dura un poco menos.
      const ritmo = k === 0 ? 1 : 0.8;
      const estallido = T_ESTALLIDO * ritmo;
      luego(t + estallido, () => {
        setEstallan([]);
        setNacen([]);
        setCeldas(p.despues);
      });
      t += estallido + T_CAIDA * ritmo;
      p.cuentas.forEach((n, i) => (total[i] += n));
    });

    luego(t, () => {
      if (cumplido(r.pedidos, total)) {
        setPartida('fin');
        tocar('premio');
        decir('¡Pedido listo!');
        luego(1000, () => void enviar(() => enviarPuntaje(1)));
        return;
      }
      if (quedan <= 0) {
        setPartida('perdido');
        tocar('error');
        return;
      }
      if (!jugadas(res.celdas).length) {
        decir('Sin jugadas: ¡barajando!');
        tocar('voltear');
        setCeldas(revolver(res.celdas, id.current, r.tipos, Math.random));
        luego(500, () => setPartida('jugando'));
        return;
      }
      setPartida('jugando');
    });
  }

  function intentar(a: number, b: number) {
    if (partida !== 'jugando') return;
    setElegida(null);
    if (!esJugada(celdas, a, b)) {
      // No arma nada: las piezas se cambian y vuelven, y no cuesta movimiento.
      tocar('error');
      setPartida('ocupado');
      setCeldas(intercambio(celdas, a, b));
      const original = celdas;
      luego(T_CAMBIO, () => setCeldas(original));
      luego(T_CAMBIO * 2, () => {
        setPartida('jugando');
        decir('Ahí no arma nada');
      });
      return;
    }
    tocar('paso');
    const quedan = movs - 1;
    setMovs(quedan);
    setPartida('ocupado');
    const cambiado = intercambio(celdas, a, b);
    setCeldas(cambiado);
    luego(T_CAMBIO, () => correr(cambiado, [a, b], quedan));
  }

  function tocarCelda(i: number) {
    if (partida !== 'jugando') return;
    if (deslizo.current) {
      deslizo.current = false;
      return;
    }
    if (elegida === null) {
      tocar('click');
      setElegida(i);
    } else if (elegida === i) {
      setElegida(null);
    } else if (vecinas(elegida, i)) {
      intentar(elegida, i);
    } else {
      tocar('click');
      setElegida(i);
    }
  }

  // Deslizar el dedo desde una pieza la cambia con su vecina en esa dirección.
  function alBajar(e: PointerEvent, i: number) {
    toque.current = { i, x: e.clientX, y: e.clientY };
    deslizo.current = false;
  }
  function alMover(e: PointerEvent) {
    const t = toque.current;
    if (!t || partida !== 'jugando') return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
    toque.current = null;
    deslizo.current = true;
    const horizontal = Math.abs(dx) > Math.abs(dy);
    const x = columna(t.i) + (horizontal ? Math.sign(dx) : 0);
    const y = fila(t.i) + (horizontal ? 0 : Math.sign(dy));
    if (x < 0 || y < 0 || x >= LADO || y >= LADO) return;
    intentar(t.i, y * LADO + x);
  }

  const hechos = r.pedidos.reduce((s, p) => s + Math.min(llevamos[p.tipo], p.cantidad), 0);
  const total = r.pedidos.reduce((s, p) => s + p.cantidad, 0);
  const guia =
    partida === 'fin'
      ? '¡Pedido listo!'
      : mensaje.texto ||
        (partida === 'perdido' ? 'Se acabó la función' : elegida === null ? 'Toca una pieza y luego una vecina' : 'Ahora toca la vecina con la que la cambias');

  return (
    <Cabina
      tema="cine"
      nombre="Dulcería"
      icono="palomitas"
      dia={dia}
      como="La dulcería tiene un pedido. Cambia dos piezas vecinas para juntar 3 o más iguales y llenar el pedido antes de quedarte sin movimientos. Con 4 en línea nace una estrella que limpia toda su fila y su columna."
      onEmpezar={empezar}
      enunciado={config.enunciado}
      sacudida={sacudir}
      hud={
        <>
          <Dato etiqueta="Movimientos" valor={movs} alerta={movs <= 3 && partida !== 'fin'} />
          <Barra valor={hechos} total={total} etiqueta="Pedido completado" />
        </>
      }
    >
      <div className={estilos.sala}>
        <div className={estilos.marquesina} role="list" aria-label="Pedido">
          <b className={estilos.titular}>Pedido</b>
          {r.pedidos.map((p) => {
            const ya = Math.min(llevamos[p.tipo], p.cantidad);
            const listo = ya >= p.cantidad;
            return (
              <span key={p.tipo} role="listitem" className={`${estilos.ficha} ${listo ? estilos.lista : ''}`} title={PIEZAS[p.tipo].plural}>
                <Sprite dibujo={PIEZAS[p.tipo].sprite} className={estilos.fichaSprite} />
                <b key={ya} className={estilos.cuenta}>
                  {ya}/{p.cantidad}
                </b>
                {listo && <Sprite dibujo="estrella" className={estilos.visto} />}
              </span>
            );
          })}
        </div>

        <div
          className={estilos.tablero}
          data-partida={partida}
          data-tablero={celdas.map((c) => c.t + (c.s ? 10 : 0)).join(',')}
          data-faltan={faltan(r.pedidos, llevamos).join(',')}
          data-movs={movs}
        >
          {celdas.map((c, i) => {
            const sel = elegida === i;
            const sugerida = pista !== null && (pista[0] === i || pista[1] === i);
            return (
              <div
                key={c.id}
                className={estilos.celda}
                style={{ '--x': columna(i), '--y': fila(i), '--caida': c.caida } as CSSProperties}
              >
                <button
                  type="button"
                  data-i={i}
                  data-t={c.t}
                  className={[
                    estilos.pieza,
                    c.caida > 0 ? estilos.entra : '',
                    c.s ? estilos.especial : '',
                    sel ? estilos.elegida : '',
                    sugerida ? estilos.pista : '',
                    estallan.includes(i) ? estilos.estalla : '',
                    nacen.includes(i) ? estilos.nace : '',
                  ].join(' ')}
                  onClick={() => tocarCelda(i)}
                  onPointerDown={(e) => alBajar(e, i)}
                  onPointerMove={alMover}
                  onPointerUp={() => (toque.current = null)}
                  onPointerCancel={() => (toque.current = null)}
                  disabled={partida === 'fin' || partida === 'perdido'}
                  aria-label={`Fila ${fila(i) + 1}, columna ${columna(i) + 1}: ${PIEZAS[c.t].plural}${c.s ? ' con estrella' : ''}`}
                  aria-pressed={sel}
                >
                  <Sprite dibujo={PIEZAS[c.t].sprite} className={estilos.sprite} />
                  {c.s && <Sprite dibujo="estrella" className={estilos.insignia} />}
                </button>
              </div>
            );
          })}

          {mensaje.texto && partida !== 'perdido' && (
            <p key={mensaje.n} className={estilos.cartel} role="status">
              {mensaje.texto}
            </p>
          )}

          {partida === 'perdido' && (
            <div className={estilos.perdida}>
              <Sprite dibujo="palomitas" className={estilos.cuadro} />
              <p>¡Se acabó la función!</p>
              <small>Faltó un poquito. Otra vez, tú puedes.</small>
              <button
                type="button"
                className={estilos.otra}
                onClick={() => {
                  setSacudir((n) => n + 1);
                  empezar();
                }}
              >
                Otra vez
              </button>
            </div>
          )}
        </div>

        <p className={estilos.guia} role="status" aria-live="polite">
          {guia}
        </p>
      </div>
      <Aviso texto={avisoRed} onReintentar={reintentar} />
    </Cabina>
  );
}
