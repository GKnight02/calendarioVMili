import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { FILAS_CAPA } from '../../sprites/dibujos/cocina';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { por } from '../ambientes';
import { Aviso, useEnvio, useJuego } from '../comun';
import estilos from './Hamburguesa.module.css';

/** pisos: cuántas capas lleva la hamburguesa (pan de abajo y pan de arriba incluidos). */
/** rapidas: cuántas de las últimas capas van en ronda rápida (la grúa se acelera). */
type Config = { enunciado: string; pisos?: number; rapidas?: number };

const MEDIO = ['capa_carne', 'capa_queso', 'capa_tomate', 'capa_lechuga'];
const NOMBRES: Record<string, string> = {
  capa_pan_base: 'Pan',
  capa_carne: 'Carne',
  capa_queso: 'Queso',
  capa_tomate: 'Tomate',
  capa_lechuga: 'Lechuga',
  capa_pan_tope: 'Pan',
};

type Capa = { tipo: string; x: number; perfecta: boolean; desvio: number };
type Partida = 'espera' | 'jugando' | 'perdido' | 'fin';
type Fase = 'mueve' | 'cae' | 'espera';

/** Una capa ocupa FILAS_CAPA filas de sprite y comparte una fila de borde con la de abajo. */
const alto = (tipo: string, z: number) => (FILAS_CAPA[tipo] - 1) * z;

/**
 * Una grúa balancea cada ingrediente. Tócalo para soltarlo justo encima de la pila:
 * si cae centrado es perfecto, si se desvía mucho se va de lado y cuesta una vida.
 */
export default function Hamburguesa({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const pisos = Math.max(5, Math.min(config.pisos ?? 8, 12));
  const orden = Array.from({ length: pisos }, (_, i) =>
    i === 0 ? 'capa_pan_base' : i === pisos - 1 ? 'capa_pan_tope' : MEDIO[(i - 1) % MEDIO.length],
  );
  const rapidas = Math.max(0, Math.min(config.rapidas ?? 0, pisos - 3));
  const velocidad = por(dificultad, [2.1, 2.5, 3.0]);
  const recorrido = por(dificultad, [0.8, 0.9, 0.95]);
  const tolerancia = por(dificultad, [0.2, 0.15, 0.11]);
  const aceptado = por(dificultad, [0.7, 0.6, 0.5]);
  const vidasMax = por(dificultad, [4, 3, 3]);
  const z = useRef(typeof window !== 'undefined' && window.innerWidth >= 560 ? 5 : 4).current;

  const escenario = useRef<HTMLDivElement>(null);
  const movil = useRef<HTMLDivElement>(null);
  const cuerda = useRef<HTMLSpanElement>(null);
  const torre = useRef<Capa[]>([]);
  const geo = useRef({ W: 360, H: 420, pw: 16 * z, suelo: 30, yMov: 0, baja: 0 });
  const m = useRef({ fase: 'espera' as Fase, x: 0, y: 0, vy: 0, t: 0, cx: 0, amp: 0, vel: 0, lastX: 0, dir: 1 });
  const juego = useRef({ vidas: vidasMax, perfectas: 0 });
  const temporizadores = useRef<number[]>([]);
  const mensajeId = useRef<number | undefined>(undefined);

  const [partida, setPartida] = useState<Partida>('espera');
  const [capas, setCapas] = useState<Capa[]>([]);
  const [actual, setActual] = useState(0);
  const [baja, setBaja] = useState(0);
  const [vidas, setVidas] = useState(vidasMax);
  const [perfectas, setPerfectas] = useState(0);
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
    mensajeId.current = window.setTimeout(() => setMensaje((a) => ({ ...a, texto: '' })), 1400);
  }, []);

  function empezar() {
    torre.current = [];
    juego.current = { vidas: vidasMax, perfectas: 0 };
    setCapas([]);
    setActual(0);
    setBaja(0);
    setVidas(vidasMax);
    setPerfectas(0);
    setMensaje({ texto: '', n: 0 });
    setPartida('jugando');
  }

  // El bucle de la grúa: balancea la pieza, la deja caer y revisa dónde aterriza.
  useEffect(() => {
    if (partida !== 'jugando') return;
    const el = escenario.current;
    if (!el) return;
    const g = geo.current;
    g.W = el.clientWidth;
    g.H = el.clientHeight;
    g.yMov = g.H - 28 - 12 * z;
    g.baja = 0;
    let marco = 0;
    let ultimo = performance.now();
    let vivo = true;

    const fase = (f: Fase) => {
      m.current.fase = f;
      el.dataset.fase = f;
    };

    const generar = () => {
      if (!vivo) return;
      const idx = torre.current.length;
      const tipo = orden[idx];
      const tope = torre.current[idx - 1];
      const lastX = tope ? tope.x : g.W / 2;
      const s = m.current;
      s.lastX = lastX;
      s.cx = (lastX + g.W / 2) / 2;
      s.amp = recorrido * (g.W / 2 - g.pw / 2);
      const rapida = idx >= pisos - rapidas;
      s.vel = velocidad * (1 + 0.05 * idx) * (rapida ? 1.7 : 1);
      if (rapida && idx === pisos - rapidas) decir('¡Ronda rápida!');
      s.t = idx % 2 === 0 ? -Math.PI / 2 : Math.PI / 2;
      s.x = s.cx + s.amp * Math.sin(s.t);
      setActual(idx);
      if (cuerda.current) cuerda.current.style.height = `${g.H - (g.yMov + FILAS_CAPA[tipo] * z)}px`;
      fase('mueve');
    };

    const aterrizar = () => {
      const s = m.current;
      const tipo = orden[torre.current.length];
      const dx = s.x - s.lastX;
      const perfecta = Math.abs(dx) <= tolerancia * g.pw;
      if (Math.abs(dx) > aceptado * g.pw) {
        // Se desvió demasiado: sigue de largo y se cae de la mesa.
        s.vy = Math.max(s.vy, 200);
        s.dir = dx < 0 ? -1 : 1;
        el.dataset.fase = 'falla';
        return false;
      }
      const x = perfecta ? s.lastX : s.x;
      const capa: Capa = { tipo, x, perfecta, desvio: Math.abs(dx) / g.pw };
      torre.current = [...torre.current, capa];
      setCapas(torre.current);
      if (perfecta) {
        juego.current.perfectas += 1;
        setPerfectas(juego.current.perfectas);
        tocar('combo');
        decir('¡Perfecto!');
      } else {
        tocar('click');
      }
      if (torre.current.length >= pisos) {
        fase('espera');
        setPartida('fin');
        tocar('premio');
        luego(1000, () => void enviar(() => enviarPuntaje(pisos)));
        return true;
      }
      const sobre = g.suelo + 2 * z + torre.current.reduce((n, c) => n + alto(c.tipo, z), 0);
      g.baja = Math.max(0, Math.round((sobre - g.H * 0.42) / z) * z);
      setBaja(g.baja);
      fase('espera');
      luego(520, generar);
      return true;
    };

    // Altura (borde de abajo de la pieza) a la que toca la pila, contando lo que bajó la cámara.
    const alturaPila = () => g.suelo + 2 * z + torre.current.reduce((n, c) => n + alto(c.tipo, z), 0) - g.baja;

    const paso = (ahora: number) => {
      if (!vivo) return;
      const dt = Math.min(0.05, (ahora - ultimo) / 1000);
      ultimo = ahora;
      const s = m.current;
      const mov = movil.current;
      if (s.fase === 'mueve') {
        s.t += dt * s.vel;
        s.x = s.cx + s.amp * Math.sin(s.t);
        el.dataset.dx = String(Math.round(s.x - s.lastX));
      } else if (s.fase === 'cae') {
        s.vy += 2400 * dt;
        s.y -= s.vy * dt;
        const objetivo = alturaPila();
        if (el.dataset.fase === 'falla') s.x += s.dir * 170 * dt;
        if (el.dataset.fase !== 'falla' && s.y <= objetivo) {
          s.y = objetivo;
          if (aterrizar()) {
            if (mov) mov.style.visibility = 'hidden';
          }
        } else if (s.y < -16 * z) {
          // Cayó de la mesa.
          if (mov) mov.style.visibility = 'hidden';
          fase('espera');
          juego.current.vidas -= 1;
          setVidas(juego.current.vidas);
          setSacudir((n) => n + 1);
          tocar('error');
          if (juego.current.vidas <= 0) setPartida('perdido');
          else {
            decir('Se cayó. Otra vez.');
            luego(700, generar);
          }
        }
      }
      if (mov) {
        const mostrar = s.fase === 'mueve' || s.fase === 'cae';
        if (mostrar) {
          mov.style.visibility = 'visible';
          mov.style.transform = `translate(${s.x - g.pw / 2}px, ${-(s.fase === 'mueve' ? g.yMov : s.y)}px)`;
        }
      }
      if (cuerda.current) {
        cuerda.current.style.display = s.fase === 'mueve' ? 'block' : 'none';
        cuerda.current.style.transform = `translateX(${s.x - 2}px)`;
      }
      marco = requestAnimationFrame(paso);
    };

    generar();
    marco = requestAnimationFrame(paso);
    return () => {
      vivo = false;
      cancelAnimationFrame(marco);
    };
    // El bucle se arma una sola vez por partida; lo demás vive en refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partida === 'jugando']);

  const soltar = useCallback(() => {
    const s = m.current;
    if (s.fase !== 'mueve' || partida !== 'jugando') return;
    s.fase = 'cae';
    s.y = geo.current.yMov;
    s.vy = 0;
    if (escenario.current) escenario.current.dataset.fase = 'cae';
    tocar('salto');
  }, [partida]);

  useEffect(() => {
    if (partida !== 'jugando') return;
    const tecla = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      e.preventDefault();
      soltar();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [partida, soltar]);

  const g = geo.current;
  const sobreSuelo = (k: number) => g.suelo + 2 * z + capas.slice(0, k).reduce((n, c) => n + alto(c.tipo, z), 0);
  const siguiente = orden[Math.min(actual, pisos - 1)];
  const guia =
    partida === 'fin'
      ? '¡Hamburguesa lista!'
      : mensaje.texto || (capas.length === 0 ? 'Toca para soltar cuando esté centrado' : `Ahora: ${NOMBRES[siguiente]}`);

  return (
    <Cabina
      tema="hamburgueseria"
      nombre="Burger"
      icono="hamburguesa"
      dia={dia}
      como="La grúa balancea cada ingrediente. Tócalo para soltarlo justo sobre la pila. Si lo sueltas muy de lado se cae de la mesa y pierdes una vida."
      onEmpezar={empezar}
      enunciado={config.enunciado}
      sacudida={sacudir}
      hud={
        <>
          <Dato etiqueta="Capas" valor={`${capas.length}/${pisos}`} />
          <Barra valor={capas.length} total={pisos} etiqueta="Capas de la hamburguesa" />
          <Dato etiqueta="Vidas" valor={vidas} icono="corazon" alerta={vidas <= 1} />
        </>
      }
    >
      <div className={estilos.pedido} aria-label="Pedido" role="list">
        {orden.map((tipo, i) => (
          <span
            key={i}
            role="listitem"
            className={`${estilos.mini} ${i < capas.length ? estilos.puesta : i === capas.length ? estilos.toca : ''}`}
            style={{ '--filas': FILAS_CAPA[tipo] } as CSSProperties}
            title={NOMBRES[tipo]}
          >
            <Sprite dibujo={tipo} className={estilos.miniSprite} />
          </span>
        ))}
      </div>

      <div
        ref={escenario}
        className={estilos.escenario}
        style={{ '--z': z } as CSSProperties}
        data-fase="espera"
        data-dx="0"
        data-partida={partida}
        onPointerDown={soltar}
      >
        <div className={estilos.ventana} aria-hidden="true" />
        <div className={estilos.menu} aria-hidden="true">
          <Sprite dibujo="hamburguesa" className={estilos.menuSprite} />
          <span />
          <span />
        </div>
        <div className={estilos.riel} aria-hidden="true">
          <span className={estilos.carro} />
        </div>
        <span ref={cuerda} className={estilos.cuerda} aria-hidden="true" />
        <div ref={movil} className={estilos.movil} aria-hidden="true">
          <Sprite dibujo={orden[Math.min(actual, pisos - 1)]} className={estilos.pieza} />
        </div>

        <div className={estilos.mundo} style={{ transform: `translateY(${baja}px)` }}>
          <div className={estilos.mesa} style={{ height: g.suelo }} />
          <Sprite dibujo="plato" className={estilos.plato} style={{ bottom: g.suelo - 1 }} />
          {capas.map((c, k) => (
            <Sprite
              key={k}
              dibujo={c.tipo}
              className={`${estilos.capa} ${c.perfecta ? estilos.perfecta : ''} ${c.desvio > 0.3 ? estilos.tambalea : ''}`}
              style={{ left: c.x - g.pw / 2, bottom: sobreSuelo(k) } as CSSProperties}
            />
          ))}
        </div>

        {mensaje.texto && (
          <p key={mensaje.n} className={estilos.cartel} role="status">
            {mensaje.texto}
          </p>
        )}

        {partida === 'perdido' && (
          <div className={estilos.perdida} onPointerDown={(e) => e.stopPropagation()}>
            <Sprite dibujo="hamburguesa" className={estilos.cuadro} />
            <p>¡Se desarmó la hamburguesa!</p>
            <button type="button" className={estilos.otra} onClick={empezar}>
              Otra vez
            </button>
          </div>
        )}
      </div>

      <p className={estilos.guia} role="status" aria-live="polite">
        {guia}
        {perfectas > 0 && partida === 'jugando' && <b className={estilos.racha}> · {perfectas} perfectas</b>}
      </p>
      <button type="button" className={estilos.soltar} onClick={soltar} disabled={partida !== 'jugando'}>
        Soltar
      </button>
      <Aviso texto={avisoRed} onReintentar={reintentar} />
    </Cabina>
  );
}
