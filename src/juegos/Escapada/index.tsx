import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, useEnvio, useJuego } from '../comun';
import { ANCHO_TABLA, armarNivel, estadoInicial, paso, reglas, type Estado, type Perro } from './escapada';
import estilos from './Escapada.module.css';

/**
 * antojos: sprites que se juntan por el pasillo (por defecto chocolate, palomitas y pizza).
 * largo: cuánto mide el pasillo en u (por defecto 720). Es de habilidad: al abrir la refri
 * se envía el número de antojos, y puntaje_min es ese número.
 */
type Config = { enunciado: string; antojos?: string[]; largo?: number };

const ANTOJOS = ['chocolate', 'palomitas', 'pizza'];
const NOMBRE_PERRO: Record<Perro, string> = { dormido: 'Dormido', inquieto: 'Se mueve', despierto: '¡Despierto!' };
const GUARDIAN: Record<Perro, { titulo: string; consejo: string }> = {
  dormido: { titulo: 'Dormido', consejo: 'Avanza ahora, de puntitas.' },
  inquieto: { titulo: 'Se está despertando', consejo: 'Mueve la oreja... ¡quédate quieta!' },
  despierto: { titulo: '¡Despierto!', consejo: 'Te está mirando. No te muevas.' },
};
const sinMovimiento = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function Escapada({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const antojos = config.antojos?.length ? config.antojos : ANTOJOS;
  const largo = Math.min(1200, Math.max(300, config.largo ?? 720));
  const r = useMemo(() => reglas(dificultad), [dificultad]);
  const nivel = useMemo(() => armarNivel(largo, antojos, 18), [largo, antojos]);
  const [jugando, setJugando] = useState(false);
  const [perro, setPerro] = useState<Perro>('dormido');
  const [recogidos, setRecogidos] = useState(0);
  const [sustos, setSustos] = useState(0);
  const [susto, setSusto] = useState(false);
  const [llego, setLlego] = useState(false);
  const [caminando, setCaminando] = useState(false);
  const [paso2, setPaso2] = useState(false);
  const [apretado, setApretado] = useState(false);
  const { aviso, enviar, reintentar } = useEnvio();
  const { efectos, lanzarEn } = useEfectos();
  const escena = useRef<HTMLDivElement>(null);
  const mundo = useRef<HTMLDivElement>(null);
  const caballero = useRef<HTMLDivElement>(null);
  const marcaCaballero = useRef<HTMLSpanElement>(null);
  const tablas = useRef<(HTMLSpanElement | null)[]>([]);
  const antojosRef = useRef<(HTMLDivElement | null)[]>([]);
  const zona = useRef<HTMLDivElement>(null);
  const estado = useRef<Estado>(estadoInicial(nivel, r));
  const avanzando = useRef(false);
  const enviado = useRef(false);

  const soltar = useCallback(() => {
    avanzando.current = false;
    setApretado(false);
  }, []);
  const apretar = useCallback(() => {
    if (estado.current.llego) return;
    avanzando.current = true;
    setApretado(true);
  }, []);

  // Teclado: mantener espacio o flecha derecha.
  useEffect(() => {
    if (!jugando) return;
    const abajo = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'd') {
        e.preventDefault();
        apretar();
      }
    };
    const arriba = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'd') soltar();
    };
    const fuera = () => soltar();
    window.addEventListener('keydown', abajo);
    window.addEventListener('keyup', arriba);
    window.addEventListener('blur', fuera);
    document.addEventListener('visibilitychange', fuera);
    return () => {
      window.removeEventListener('keydown', abajo);
      window.removeEventListener('keyup', arriba);
      window.removeEventListener('blur', fuera);
      document.removeEventListener('visibilitychange', fuera);
    };
  }, [jugando, apretar, soltar]);

  // Pasitos: dos poses que se alternan mientras camina.
  useEffect(() => {
    if (!caminando) return;
    const t = window.setInterval(() => setPaso2((p) => !p), 170);
    return () => window.clearInterval(t);
  }, [caminando]);

  // Bucle: simula, mueve al caballero y la cámara.
  useEffect(() => {
    if (!jugando) return;
    const quieto = sinMovimiento();
    let id = 0;
    let ultimo = performance.now();
    let cam = 0;
    let andaba = false;
    const cuadro = (ahora: number) => {
      const dt = Math.min(0.05, (ahora - ultimo) / 1000);
      ultimo = ahora;
      const { estado: s, eventos } = paso(estado.current, nivel, r, dt, avanzando.current);
      const antes = estado.current;
      estado.current = s;
      for (const ev of eventos) {
        if (ev === 'perro') {
          setPerro(s.perro);
          if (s.perro === 'inquieto') tocar('tic');
          if (s.perro === 'despierto') tocar('cuenta');
        } else if (ev === 'crujido') {
          tocar('raspar');
          const i = nivel.crujidos.findIndex((c) => antes.x < c && s.x >= c);
          const t = tablas.current[i];
          if (t) {
            t.classList.remove(estilos.cruje);
            void t.offsetWidth;
            t.classList.add(estilos.cruje);
          }
        } else if (ev === 'recogido') {
          tocar('moneda');
          setRecogidos(s.recogidos);
          lanzarEn(antojosRef.current[s.recogidos - 1] ?? null, zona.current, { texto: '+1', cantidad: 10, color: 'var(--girasol)' });
        } else if (ev === 'atrapada') {
          tocar('error');
          setSusto(true);
          setSustos(s.sustos);
          avanzando.current = false;
          setApretado(false);
        } else if (ev === 'vuelve') {
          setSusto(false);
          caballero.current?.classList.add(estilos.regresa);
          window.setTimeout(() => caballero.current?.classList.remove(estilos.regresa), 650);
        } else if (ev === 'llego') {
          setLlego(true);
          avanzando.current = false;
          setApretado(false);
          tocar('abrir');
        }
      }
      const anda = avanzando.current && s.x !== antes.x;
      if (anda !== andaba) {
        andaba = anda;
        setCaminando(anda);
      }
      // Posiciones (en u → px)
      const esc = escena.current;
      if (esc && mundo.current && caballero.current) {
        const u = esc.clientHeight / 90;
        const vista = esc.clientWidth / u;
        const meta = Math.max(0, Math.min(nivel.largo - vista, s.x - vista * 0.38));
        cam = quieto ? meta : cam + (meta - cam) * Math.min(1, dt * 5);
        mundo.current.style.transform = `translateX(${-Math.round(cam * u)}px)`;
        esc.style.setProperty('--cam', cam.toFixed(1));
        caballero.current.style.left = `${Math.round((s.x - 16) * u)}px`;
        if (marcaCaballero.current) marcaCaballero.current.style.left = `${(s.x / nivel.largo) * 100}%`;
      }
      id = requestAnimationFrame(cuadro);
    };
    id = requestAnimationFrame(cuadro);
    return () => cancelAnimationFrame(id);
  }, [jugando, nivel, r, lanzarEn]);

  useEffect(() => {
    if (!llego || enviado.current) return;
    enviado.current = true;
    const t = window.setTimeout(() => {
      tocar('exito');
      void enviar(() => enviarPuntaje(nivel.antojos.length)).then((res) => {
        if (!res || res.error) enviado.current = false;
      });
    }, 1700);
    return () => window.clearTimeout(t);
  }, [llego, enviar, enviarPuntaje, nivel.antojos.length]);

  const pose = llego
    ? 'caballero_feliz'
    : susto
      ? 'caballero_reverencia'
      : caminando
        ? paso2
          ? 'caballero_b'
          : 'caballero_c'
        : perro === 'dormido'
          ? 'caballero_a'
          : 'caballero_parpadeo';
  const nervioso = !caminando && !susto && !llego && perro !== 'dormido';
  const ventanas = Math.max(3, Math.round(largo / 190));

  return (
    <Cabina
      tema="medianoche"
      nombre="Escapada a la cocina"
      icono="luna"
      dia={dia}
      onEmpezar={() => setJugando(true)}
      como={`Mantén apretado para que el caballero camine de puntitas y suelta para quedarte quieta. Si el perrito abre los ojos mientras te mueves, te descubre y vuelves al último antojo. Cuando mueve la oreja, está por despertar. Las tablas oscuras crujen.`}
      enunciado={config.enunciado}
      sacudida={sustos}
      hud={
        <>
          <Dato etiqueta="Antojos" valor={`${recogidos}/${nivel.antojos.length}`} />
          <Dato etiqueta="Perrito" valor={NOMBRE_PERRO[perro]} alerta={perro === 'despierto'} />
          <Dato etiqueta="Sustos" valor={sustos} />
        </>
      }
    >
      <div ref={zona} className={estilos.zona}>
        {/* El guardián: el perrito en grande, siempre a la vista, con su semáforo. */}
        <div className={`${estilos.guardian} ${estilos[`guardian_${llego ? 'dormido' : perro}`]}`} aria-live="polite">
          <div className={estilos.retrato} aria-hidden="true">
            <span className={estilos.cojinRetrato} />
            <Sprite dibujo={`perro_${llego ? 'dormido' : perro}`} className={estilos.perroRetrato} key={perro} />
            <span className={estilos.burbujaRetrato} key={`b-${perro}`}>
              {perro === 'dormido' || llego ? (
                <>
                  <i>z</i>
                  <i>z</i>
                  <i>z</i>
                </>
              ) : perro === 'inquieto' ? (
                '?'
              ) : (
                '!'
              )}
            </span>
          </div>
          <div className={estilos.textoGuardian}>
            <small>El guardián</small>
            <strong key={perro}>{llego ? 'Sigue dormido' : GUARDIAN[perro].titulo}</strong>
            <span>{llego ? 'Shhh... misión cumplida.' : GUARDIAN[perro].consejo}</span>
          </div>
          <div className={estilos.semaforo} aria-hidden="true">
            <span className={`${estilos.luz} ${estilos.luzRoja} ${perro === 'despierto' && !llego ? estilos.prendida : ''}`} />
            <span className={`${estilos.luz} ${estilos.luzAmarilla} ${perro === 'inquieto' && !llego ? estilos.prendida : ''}`} />
            <span className={`${estilos.luz} ${estilos.luzVerde} ${perro === 'dormido' || llego ? estilos.prendida : ''}`} />
          </div>
        </div>

        <div
          ref={escena}
          className={`${estilos.escena} ${susto ? estilos.luces : ''} ${perro === 'despierto' && !llego ? estilos.peligro : ''}`}
          data-perro={perro}
          data-estado={llego ? 'llego' : susto ? 'susto' : caminando ? 'camina' : 'quieta'}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            apretar();
          }}
          onPointerUp={soltar}
          onPointerCancel={soltar}
          onLostPointerCapture={soltar}
          onContextMenu={(e) => e.preventDefault()}
          role="img"
          aria-label="Pasillo de noche: mantén apretado para avanzar"
        >
          <div ref={mundo} className={estilos.mundo} style={{ '--largo': largo } as CSSProperties}>
            <div className={estilos.pared} />
            {Array.from({ length: ventanas }, (_, i) => {
              const x = 60 + ((largo - 200) / ventanas) * i;
              return (
                <div key={i} className={estilos.ventana} style={{ '--x': x } as CSSProperties}>
                  <span className={estilos.cielo} />
                  {i === 1 && <Sprite dibujo="luna" className={estilos.luna} />}
                  <span className={estilos.marcoVentana} />
                  <span className={estilos.haz} />
                </div>
              );
            })}
            {/* adornos del pasillo */}
            <div className={estilos.reloj} style={{ '--x': 150 } as CSSProperties} aria-hidden="true">
              00<span className={estilos.dosPuntos}>:</span>00
            </div>
            {['corazon', 'estrella', 'girasol'].map((s, i) => (
              <div key={s} className={estilos.cuadro} style={{ '--x': 250 + i * 170, '--i': i } as CSSProperties}>
                <Sprite dibujo={s} />
              </div>
            ))}
            <div className={estilos.mueble} style={{ '--x': nivel.antojos[1]?.x ?? 300 } as CSSProperties}>
              <Sprite dibujo="girasoles" className={estilos.florero} />
            </div>
            <div className={estilos.piso} />
            {nivel.crujidos.map((c, i) => (
              <span
                key={c}
                ref={(el) => {
                  tablas.current[i] = el;
                }}
                className={estilos.tabla}
                style={{ '--x': c, '--ancho': ANCHO_TABLA } as CSSProperties}
              />
            ))}
            {nivel.antojos.map((a, i) => (
              <div
                key={i}
                ref={(el) => {
                  antojosRef.current[i] = el;
                }}
                className={`${estilos.antojo} ${i < recogidos ? estilos.recogido : ''}`}
                style={{ '--x': a.x, '--i': i } as CSSProperties}
              >
                <span className={estilos.halo} />
                <Sprite dibujo={a.sprite} />
              </div>
            ))}
            <div className={`${estilos.perro} ${estilos[perro]}`} style={{ '--x': nivel.perro } as CSSProperties}>
              <span className={estilos.vista} aria-hidden="true" />
              <span className={estilos.cojin} aria-hidden="true" />
              <Sprite dibujo={`perro_${perro}`} />
              <span className={estilos.burbuja} key={perro} aria-hidden="true">
                {perro === 'dormido' ? (
                  <>
                    <i>z</i>
                    <i>z</i>
                    <i>z</i>
                  </>
                ) : perro === 'inquieto' ? (
                  '?'
                ) : (
                  '!'
                )}
              </span>
            </div>
            <div className={`${estilos.refri} ${llego ? estilos.abierta : ''}`} style={{ '--x': nivel.refri } as CSSProperties}>
              {llego && <span className={estilos.luzRefri} />}
              <Sprite dibujo={llego ? 'refri_abierta' : 'refri'} />
              {llego && <Sprite dibujo="helado" className={estilos.helado} />}
            </div>
            <div ref={caballero} className={`${estilos.caballero} ${caminando ? estilos.anda : ''} ${susto ? estilos.asustado : ''}`}>
              <Sprite dibujo={pose} />
              {nervioso && <Sprite dibujo="gota" className={estilos.sudor} />}
            </div>
          </div>

          {susto && <p className={estilos.guau}>¡Guau!</p>}
          {llego && <p className={estilos.cartel}>¡Antojos a salvo!</p>}
          {!jugando || apretado || caminando || susto || llego ? null : <p className={estilos.ayuda}>Mantén apretado</p>}
          <div className={estilos.mapa} aria-hidden="true">
            {nivel.antojos.map((a, i) => (
              <span key={i} className={`${estilos.marcaAntojo} ${i < recogidos ? estilos.marcaLista : ''}`} style={{ left: `${(a.x / largo) * 100}%` }} />
            ))}
            <span className={estilos.marcaRefri} />
            <span ref={marcaCaballero} className={estilos.marcaCaballero} />
          </div>
        </div>

        <div className={estilos.controles}>
          <button
            type="button"
            className={`${estilos.botonAvanzar} ${apretado ? estilos.presionado : ''}`}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture?.(e.pointerId);
              apretar();
            }}
            onPointerUp={soltar}
            onPointerCancel={soltar}
            onLostPointerCapture={soltar}
            onContextMenu={(e) => e.preventDefault()}
            disabled={llego}
            aria-label="Mantén para avanzar"
          >
            <span className={estilos.flecha} aria-hidden="true" />
            {apretado ? 'De puntitas...' : 'Mantén para avanzar'}
          </button>
          <p className={estilos.nota}>Suelta el botón para quedarte quieta.</p>
        </div>
        <CapaEfectos efectos={efectos} />
      </div>
      <Aviso texto={aviso} onReintentar={reintentar} />
    </Cabina>
  );
}
