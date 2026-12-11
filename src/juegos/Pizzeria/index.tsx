import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { por } from '../ambientes';
import { Aviso, useEnvio, useJuego } from '../comun';
import {
  INGREDIENTES,
  N,
  NOMBRES_INGREDIENTE,
  PEDIDO_BASE,
  cubierto,
  dibujarPizza,
  estadoInicial,
  pintarSalsa,
  puntoEn,
  rebanadaDe,
  type EstadoPizza,
  type Ingrediente,
} from './pizza';
import estilos from './Pizzeria.module.css';

/** pedido: qué ingrediente va en cada una de las 8 rebanadas (opcional). */
type Config = { enunciado: string; pedido?: string[] };

type Fase = 'masa' | 'salsa' | 'ingredientes' | 'horno' | 'fin';
const FASES: { id: Fase; nombre: string }[] = [
  { id: 'masa', nombre: 'Masa' },
  { id: 'salsa', nombre: 'Salsa' },
  { id: 'ingredientes', nombre: 'Relleno' },
  { id: 'horno', nombre: 'Horno' },
];

const MINIMO_SALSA = 0.9;

function pedidoDe(config: Config): Ingrediente[] {
  const p = config.pedido;
  if (Array.isArray(p) && p.length === PEDIDO_BASE.length && p.every((x) => (INGREDIENTES as readonly string[]).includes(x))) return p as Ingrediente[];
  return PEDIDO_BASE;
}

/**
 * La pizzería: cuatro pasos para armar una pizza con tus manos.
 * 1) amasar la bolita hasta estirarla, 2) untar la salsa pintando con el dedo,
 * 3) poner cada ingrediente en su rebanada como pide la comanda, 4) sacarla del horno en su punto.
 */
export default function Pizzeria({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const pedido = useMemo(() => pedidoDe(config), [config]);
  const golpes = por(dificultad, [10, 12, 14]);
  const vidasMax = por(dificultad, [5, 4, 3]);
  /** Segundos que tarda en quemarse y qué tan ancha es la ventana de "en su punto". */
  const tiempoHorno = por(dificultad, [7, 6, 5]);
  const ancho = por(dificultad, [0.3, 0.22, 0.16]);
  const ini = 0.5;
  const fin = ini + ancho;

  const pizza = useRef<EstadoPizza>(estadoInicial());
  const [, repintar] = useState(0);
  const pintando = useRef(false);
  const cuadro = useRef(0);
  const [fase, setFase] = useState<Fase>('masa');
  const [amasados, setAmasados] = useState(0);
  const [cobertura, setCobertura] = useState(0);
  const [elegido, setElegido] = useState<Ingrediente | null>(null);
  const [vidas, setVidas] = useState(vidasMax);
  const [mensaje, setMensaje] = useState('');
  const [sacudir, setSacudir] = useState(0);
  const [aplastar, setAplastar] = useState(0);
  const [horneando, setHorneando] = useState(false);
  const [resultadoHorno, setResultadoHorno] = useState<'' | 'crudo' | 'quemado'>('');
  const { aviso: avisoRed, enviar, reintentar } = useEnvio();
  const temporizadores = useRef<number[]>([]);
  const mensajeId = useRef<number | undefined>(undefined);
  const lienzo = useRef<HTMLDivElement>(null);
  const reloj = useRef<HTMLDivElement>(null);
  const horno = useRef({ inicio: 0, activo: false, intentos: 0 });

  const luego = useCallback((ms: number, f: () => void) => {
    temporizadores.current.push(window.setTimeout(f, ms));
  }, []);
  useEffect(() => {
    const t = temporizadores.current;
    return () => {
      t.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(mensajeId.current);
      window.cancelAnimationFrame(cuadro.current);
    };
  }, []);

  const pedirRepintado = useCallback(() => {
    if (cuadro.current) return;
    cuadro.current = window.requestAnimationFrame(() => {
      cuadro.current = 0;
      repintar((n) => n + 1);
    });
  }, []);

  const decir = useCallback((texto: string, ms = 1800) => {
    setMensaje(texto);
    window.clearTimeout(mensajeId.current);
    if (ms) mensajeId.current = window.setTimeout(() => setMensaje(''), ms);
  }, []);

  /* ---------- 1. Amasar ---------- */
  function amasar() {
    if (fase !== 'masa') return;
    const n = amasados + 1;
    setAmasados(n);
    setAplastar((a) => a + 1);
    pizza.current.masa = Math.min(1, n / golpes);
    tocar('click');
    pedirRepintado();
    if (n >= golpes) {
      tocar('moneda');
      decir('¡Masa lista! Ahora la salsa', 2200);
      luego(900, () => setFase('salsa'));
    } else decir(n === 1 ? '¡Dale con ganas!' : '', 1200);
  }

  /* ---------- 2. Salsa: se pinta con el dedo ---------- */
  function punto(e: PointerEvent): { x: number; y: number } | null {
    const caja = lienzo.current?.getBoundingClientRect();
    if (!caja || !caja.width) return null;
    return { x: ((e.clientX - caja.left) / caja.width) * N - 0.5, y: ((e.clientY - caja.top) / caja.height) * N - 0.5 };
  }

  function untar(e: PointerEvent) {
    const p = punto(e);
    if (!p || fase !== 'salsa') return;
    if (pintarSalsa(pizza.current.salsa, p.x, p.y) > 0) {
      const c = cubierto(pizza.current.salsa);
      setCobertura(c);
      pedirRepintado();
      if (c >= MINIMO_SALSA) {
        pintando.current = false;
        pizza.current.queso = true;
        tocar('moneda');
        decir('¡Y mucho queso!', 2200);
        luego(1000, () => {
          pizza.current.cortes = true;
          setFase('ingredientes');
          decir('Mira la comanda y pon cada ingrediente', 2600);
          pedirRepintado();
        });
      }
    }
  }

  /* ---------- 3. Ingredientes ---------- */
  const vidasRef = useRef(vidasMax);
  const perder = useCallback(
    (aviso: string) => {
      tocar('error');
      setSacudir((n) => n + 1);
      vidasRef.current -= 1;
      if (vidasRef.current <= 0) {
        vidasRef.current = vidasMax;
        pizza.current.rebanadas = pizza.current.rebanadas.map(() => null);
        decir('Se cayó todo. Empecemos otra vez con los ingredientes', 2600);
        pedirRepintado();
      } else decir(aviso);
      setVidas(vidasRef.current);
    },
    [decir, pedirRepintado, vidasMax],
  );

  function poner(e: PointerEvent) {
    if (fase !== 'ingredientes') return;
    const p = punto(e);
    if (!p) return;
    const i = rebanadaDe(p.x + 0.5, p.y + 0.5);
    if (pizza.current.rebanadas[i]) return;
    if (!elegido) {
      decir('Primero elige un ingrediente de la bandeja');
      return;
    }
    if (pedido[i] !== elegido) {
      perder(`Ahí no va ${NOMBRES_INGREDIENTE[elegido].toLowerCase()}`);
      return;
    }
    pizza.current.rebanadas[i] = elegido;
    tocar('paso');
    pedirRepintado();
    if (pizza.current.rebanadas.every(Boolean)) {
      tocar('moneda');
      decir('¡Comanda completa! Al horno', 2200);
      luego(1100, () => {
        setFase('horno');
        setElegido(null);
      });
    }
  }

  /* ---------- 4. Horno ---------- */
  function encender() {
    if (horno.current.activo) return;
    pizza.current.punto = 'crudo';
    setResultadoHorno('');
    horno.current = { inicio: performance.now(), activo: true, intentos: horno.current.intentos };
    setHorneando(true);
    tocar('arranque');
    pedirRepintado();
  }

  useEffect(() => {
    if (!horneando) return;
    let id = 0;
    const paso = () => {
      const pos = Math.min(1, (performance.now() - horno.current.inicio) / (tiempoHorno * 1000));
      reloj.current?.setAttribute('data-pos', pos.toFixed(3));
      reloj.current?.style.setProperty('--pos', String(pos));
      const punto = puntoEn(pos, ini, fin);
      if (pizza.current.punto !== punto) {
        pizza.current.punto = punto;
        repintar((n) => n + 1);
      }
      if (pos >= 1) {
        horno.current.activo = false;
        setHorneando(false);
        setResultadoHorno('quemado');
        setSacudir((n) => n + 1);
        tocar('error');
        decir('¡Se quemó! Otra vez, más atento', 2600);
        return;
      }
      id = window.requestAnimationFrame(paso);
    };
    id = window.requestAnimationFrame(paso);
    return () => window.cancelAnimationFrame(id);
  }, [horneando, tiempoHorno, ini, fin, decir]);

  function sacar() {
    if (!horno.current.activo) return;
    const pos = Math.min(1, (performance.now() - horno.current.inicio) / (tiempoHorno * 1000));
    horno.current.activo = false;
    setHorneando(false);
    if (pos < ini) {
      pizza.current.punto = 'crudo';
      setResultadoHorno('crudo');
      setSacudir((n) => n + 1);
      tocar('error');
      decir('Aún está cruda. ¡Espera el punto dorado!', 2600);
      pedirRepintado();
      return;
    }
    if (pos > fin) {
      pizza.current.punto = 'quemado';
      setResultadoHorno('quemado');
      setSacudir((n) => n + 1);
      tocar('error');
      decir('Se pasó un poquito. Otra vez', 2600);
      pedirRepintado();
      return;
    }
    pizza.current.punto = 'listo';
    setFase('fin');
    tocar('premio');
    decir('¡Pizza en su punto!', 0);
    pedirRepintado();
    luego(1100, () => void enviar(() => enviarPuntaje(1)));
  }

  const matriz = dibujarPizza(pizza.current);
  const faltan = pizza.current.rebanadas.filter((r) => !r).length;
  const guia =
    mensaje ||
    (fase === 'masa'
      ? 'Amasa la bolita hasta estirarla'
      : fase === 'salsa'
        ? 'Pinta la salsa con el dedo, sin dejar huecos'
        : fase === 'ingredientes'
          ? elegido
            ? `Toca la rebanada donde va ${NOMBRES_INGREDIENTE[elegido].toLowerCase()}`
            : 'Elige un ingrediente y toca su rebanada'
          : fase === 'horno'
            ? horneando
              ? '¡Sácala cuando esté doradita!'
              : 'Enciende el horno cuando quieras'
            : '¡Pizza lista!');

  const comanda = useMemo(() => {
    const e = estadoInicial();
    e.masa = 1;
    e.salsa.fill(1);
    e.queso = true;
    e.cortes = true;
    e.punto = 'listo';
    e.rebanadas = [...pedido];
    return dibujarPizza(e);
  }, [pedido]);

  return (
    <Cabina
      tema="cocina"
      nombre="Pizzería"
      icono="pizza"
      dia={dia}
      como="Amasa, unta la salsa, pon cada ingrediente en su rebanada y saca la pizza del horno en su punto."
      enunciado={config.enunciado}
      sacudida={sacudir}
      hud={
        <>
          <Dato etiqueta="Paso" valor={`${fase === 'fin' ? 4 : FASES.findIndex((f) => f.id === fase) + 1}/4`} />
          {fase === 'ingredientes' ? <Dato etiqueta="Vidas" valor={vidas} icono="corazon" alerta={vidas <= 1} /> : null}
          {fase === 'ingredientes' ? <Barra valor={8 - faltan} total={8} etiqueta="Rebanadas puestas" /> : null}
          {fase === 'salsa' ? <Barra valor={Math.round(Math.min(1, cobertura / MINIMO_SALSA) * 10)} total={10} etiqueta="Salsa" /> : null}
          {fase === 'masa' ? <Barra valor={amasados} total={golpes} etiqueta="Masa" /> : null}
        </>
      }
    >
      <div className={estilos.pizzeria} data-fase={fase}>
        <ol className={estilos.pasos} aria-label="Pasos">
          {FASES.map((f, i) => {
            const actual = FASES.findIndex((x) => x.id === fase);
            const hecho = fase === 'fin' || i < actual;
            return (
              <li key={f.id} className={`${estilos.paso} ${f.id === fase ? estilos.activo : ''} ${hecho ? estilos.hecho : ''}`}>
                <span>{hecho ? '✓' : i + 1}</span>
                {f.nombre}
              </li>
            );
          })}
        </ol>

        <div className={estilos.atencion}>
          <span className={estilos.cocinero} aria-hidden="true">
            <Sprite dibujo="gorro" className={estilos.gorro} />
            <Sprite dibujo="buho" className={estilos.buho} />
          </span>
          <p className={estilos.globo} role="status" aria-live="polite">
            {guia}
          </p>
        </div>

        <div className={estilos.mesa}>
          {fase === 'ingredientes' && (
            <div className={estilos.comanda} aria-label="Comanda: así debe quedar">
              <Sprite dibujo={comanda} escala={3} className={estilos.mini} />
              <span>
                <b>Comanda</b>
                Así debe quedar: un ingrediente en cada rebanada
              </span>
            </div>
          )}

          <div
            ref={lienzo}
            className={`${estilos.tabla} ${horneando ? estilos.calor : ''} ${resultadoHorno ? estilos[resultadoHorno] : ''}`}
            data-pizza={fase}
            onPointerDown={(e) => {
              if (fase === 'masa') return amasar();
              if (fase === 'salsa') {
                pintando.current = true;
                (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
                untar(e);
              } else if (fase === 'ingredientes') poner(e);
            }}
            onPointerMove={(e) => {
              if (pintando.current && (e.buttons & 1 || e.pointerType === 'touch')) untar(e);
            }}
            onPointerUp={() => (pintando.current = false)}
            onPointerCancel={() => (pintando.current = false)}
          >
            <Sprite key={fase === 'masa' ? aplastar : 'pizza'} dibujo={matriz} titulo="Tu pizza" className={`${estilos.pizza} ${fase === 'masa' ? estilos.masa : ''} ${fase === 'fin' ? estilos.lista : ''}`} />
            {fase === 'masa' && <span className={estilos.harina} aria-hidden="true" />}
          </div>

          {fase === 'masa' && (
            <button type="button" className={estilos.accion} onClick={amasar} data-amasar>
              Amasar
            </button>
          )}

          {fase === 'ingredientes' && (
            <div className={estilos.bandeja} role="radiogroup" aria-label="Ingredientes">
              {INGREDIENTES.map((ing) => (
                <button
                  key={ing}
                  type="button"
                  role="radio"
                  aria-checked={elegido === ing}
                  data-ing={ing}
                  className={`${estilos.ingrediente} ${elegido === ing ? estilos.elegido : ''}`}
                  onClick={() => {
                    tocar('click');
                    setElegido(ing);
                  }}
                >
                  <Sprite dibujo={`ing_${ing}`} className={estilos.icono} />
                  <span>{NOMBRES_INGREDIENTE[ing]}</span>
                </button>
              ))}
            </div>
          )}

          {fase === 'horno' && (
            <div className={estilos.horno}>
              <div
                ref={reloj}
                className={estilos.reloj}
                data-pos="0"
                data-ini={ini}
                data-fin={fin}
                style={{ '--ini': ini, '--ancho': ancho, '--pos': 0 } as CSSProperties}
                aria-hidden="true"
              >
                <span className={estilos.crudoZona} />
                <span className={estilos.zona} />
                <span className={estilos.aguja} />
              </div>
              {horneando ? (
                <button type="button" className={`${estilos.accion} ${estilos.sacar}`} onClick={sacar} data-sacar>
                  ¡Sacar!
                </button>
              ) : (
                <button type="button" className={estilos.accion} onClick={encender} data-encender>
                  {resultadoHorno ? 'Otra vez' : 'Encender horno'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      <Aviso texto={avisoRed} onReintentar={reintentar} />
    </Cabina>
  );
}
