import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { BotonPixel } from '../../../componentes/BotonPixel/BotonPixel';
import { AUDIO, DESFASE_LETRA_MS, FOTOS, FOTOS_DESDE_MS, LETRA_ESPANOL, LETRA_ORIGINAL } from './fotos';
import { indiceFoto, unirLetra, type LineaLetra } from './letra';
import { detectarLigero, pasoFondo, REFRESCO_MS, tocaRefrescar } from './ligero';
import { ADELANTO_PIZARRA_MS, Cierre } from './Cierre';
import { Fondo } from './Fondo';
import { Pizarra, Visor } from './Pizarra';
import { Versos } from './Versos';
import { Presentacion } from './Presentacion';
import { usePantallaCompleta } from './pantallaCompleta';
import { Tarjeta } from './Tarjeta';
import estilos from './Recuerdos.module.css';

const FIN_POR_DEFECTO_MS = 154_000;

type Fase = 'inicio' | 'reproduciendo' | 'cierre' | 'pizarra';

function useLetra() {
  const [estado, setEstado] = useState<{ lineas: LineaLetra[]; listo: boolean }>({ lineas: [], listo: false });
  useEffect(() => {
    let cancelado = false;
    Promise.all([fetch(LETRA_ORIGINAL).then((r) => (r.ok ? r.text() : '')), fetch(LETRA_ESPANOL).then((r) => (r.ok ? r.text() : ''))])
      .then(([lrc, es]) => {
        // El servidor de desarrollo responde index.html si el archivo no existe: se ignora.
        const { lineas, avisos } = unirLetra(/^\s*</.test(lrc) ? '' : lrc, /^\s*</.test(es) ? '' : es);
        avisos.forEach((a) => console.warn(a));
        if (!cancelado) setEstado({ lineas, listo: true });
      })
      .catch(() => !cancelado && setEstado({ lineas: [], listo: true }));
    return () => {
      cancelado = true;
    };
  }, []);
  return estado;
}

/** Verdadero mientras la pestaña está oculta (por ejemplo, al cambiar de app en el celular). */
function usePestanaOculta() {
  const [oculta, setOculta] = useState(() => typeof document !== 'undefined' && document.hidden);
  useEffect(() => {
    const cambio = () => setOculta(document.hidden);
    document.addEventListener('visibilitychange', cambio);
    return () => document.removeEventListener('visibilitychange', cambio);
  }, []);
  return oculta;
}

/**
 * Regalo del día 25: suena Cicada, las fotos se alejan hacia el fondo con la letra sincronizada
 * y al terminar la letra caen en una pizarra. `onTerminar` pasa a recibir el regalo.
 */
export function Recuerdos({ onTerminar }: { onTerminar: () => void }) {
  // Pantalla completa: la página de atrás no debe hacer scroll ni mostrar su barra.
  useEffect(() => {
    const antes = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = antes;
    };
  }, []);
  const audio = useRef<HTMLAudioElement>(null);
  const letra = useLetra();
  /** Celulares y equipos modestos: mismas escenas, menos efectos caros y letra con menos refrescos. */
  const [ligero] = useState(detectarLigero);
  // En celular se apaga la página de atrás: está tapada por completo pero sus animaciones seguían corriendo.
  useEffect(() => {
    if (!ligero) return;
    document.documentElement.setAttribute('data-recuerdos', '');
    return () => document.documentElement.removeAttribute('data-recuerdos');
  }, [ligero]);
  const oculta = usePestanaOculta();
  /** En celular la barra del navegador tapa parte de la escena: se pide pantalla completa antes de reproducir. */
  const pantalla = usePantallaCompleta();
  const [fase, setFase] = useState<Fase>('inicio');
  const [ms, setMs] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [sinAudio, setSinAudio] = useState(false);
  const [cancionTermino, setCancionTermino] = useState(false);
  const [abierta, setAbierta] = useState<number | null>(null);
  const camara = useRef<HTMLDivElement>(null);

  /** El puntero inclina la escena y desplaza las colinas (paralaje); sin estado, directo al CSS. */
  function moverCamara(e: PointerEvent) {
    const el = camara.current;
    if (!el || ligero) return;
    el.style.setProperty('--px', String((e.clientX / window.innerWidth - 0.5) * 2));
    el.style.setProperty('--py', String((e.clientY / window.innerHeight - 0.5) * 2));
  }

  const finMs = useMemo(() => (letra.lineas.length ? letra.lineas[letra.lineas.length - 1].ms : FIN_POR_DEFECTO_MS), [letra.lineas]);
  // Qué foto toca (-1 = aún ninguna): Presentacion solo se vuelve a pintar cuando cambia, no en cada refresco.
  const fotoActual = ms >= FOTOS_DESDE_MS ? indiceFoto(ms - FOTOS_DESDE_MS, FOTOS.length, finMs - FOTOS_DESDE_MS) : -1;

  useEffect(() => {
    if (fase !== 'reproduciendo') return;
    let raf = 0;
    let reloj = 0;
    let ultimo = -Infinity;
    const cada = ligero ? REFRESCO_MS.ligero : REFRESCO_MS.completo;
    // En celular no hay bucle por cuadro: solo por existir, obliga a recalcular todas las animaciones 60 veces
    // por segundo. Un reloj cada 100 ms mantiene la letra y las fotos al mismo ritmo de siempre.
    const siguiente = () => {
      if (ligero) reloj = window.setTimeout(cuadro, REFRESCO_MS.ligero);
      else raf = requestAnimationFrame(cuadro);
    };
    const cuadro = () => {
      const a = audio.current;
      if (a) {
        const t = a.currentTime * 1000 - DESFASE_LETRA_MS;
        if (ligero || tocaRefrescar(t, ultimo, cada)) {
          ultimo = t;
          setMs(t);
        }
        if (t >= finMs) {
          // Tras el último verso queda una pausa: se aprovecha para el cierre antes de la pizarra.
          setFase('cierre');
          return;
        }
      }
      siguiente();
    };
    siguiente();
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(reloj);
    };
  }, [fase, finMs, ligero]);

  useEffect(() => {
    const a = audio.current;
    return () => a?.pause();
  }, []);

  const irAPizarra = useCallback(() => {
    audio.current?.pause();
    setFase('pizarra');
  }, []);

  /** Si la canción acaba antes de lo previsto, se pasa al cierre; el cierre espera su final. */
  function alAcabarCancion() {
    setCancionTermino(true);
    setFase((f) => (f === 'reproduciendo' ? 'cierre' : f));
  }

  /** En el cierre, la pizarra se adelanta al final de la canción sin cortarla. */
  function alAvanzarCancion() {
    const a = audio.current;
    if (fase === 'cierre' && a && (a.duration - a.currentTime) * 1000 <= ADELANTO_PIZARRA_MS) setFase('pizarra');
  }

  function empezar() {
    FOTOS.forEach((f) => {
      if (f.src) new Image().src = f.src;
    });
    const a = audio.current;
    setSinAudio(false);
    setCancionTermino(false);
    setPausa(false);
    setAbierta(null);
    setMs(0);
    if (a) {
      a.currentTime = 0;
      a.play().catch(() => setSinAudio(true));
    }
    setFase('reproduciendo');
  }

  function alternarPausa() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) a.play().then(() => setPausa(false)).catch(() => setSinAudio(true));
    else {
      a.pause();
      setPausa(true);
    }
  }

  return (
    <div className={estilos.recuerdos} data-ligero={ligero ? '' : undefined} data-pausa={pausa || oculta ? '' : undefined}>
      <audio ref={audio} src={AUDIO} preload="auto" onError={() => setSinAudio(true)} onEnded={alAcabarCancion} onTimeUpdate={alAvanzarCancion} />

      {fase === 'inicio' && (
        <div className={estilos.inicio}>
          <h2>Una pequeña recopilación que hice para ti</h2>
          {pantalla.falta ? (
            <>
              <p>Ponlo en pantalla completa para que se vea entero</p>
              <BotonPixel tamano="grande" onClick={pantalla.pedir}>
                Pantalla completa
              </BotonPixel>
            </>
          ) : (
            <BotonPixel tamano="grande" onClick={empezar} disabled={!letra.listo} sonido="arranque">
              {letra.listo ? 'Reproducir' : 'Cargando'}
            </BotonPixel>
          )}
          <BotonPixel variante="noche" tamano="chico" onClick={onTerminar}>
            Saltar
          </BotonPixel>
        </div>
      )}

      {(fase === 'reproduciendo' || fase === 'cierre') && (
        <>
          <div className={estilos.camara} ref={camara} onPointerMove={moverCamara}>
            <Fondo paso={pasoFondo(ms / finMs, ligero)} ligero={ligero} />
            <Presentacion actual={fotoActual} />
          </div>
          <Versos lineas={letra.lineas} ms={ms} />
          <Tarjeta ms={ms} />
          {sinAudio && <p className={estilos.aviso}>TODO: falta public/cicada/cicada.mp3</p>}
          {fase === 'cierre' && <Cierre cancionTermino={cancionTermino} sinAudio={sinAudio} onTerminar={irAPizarra} />}
          <div className={estilos.controles}>
            {fase === 'reproduciendo' && (
              <BotonPixel variante="noche" tamano="chico" onClick={alternarPausa} sonido={false}>
                {pausa ? 'Seguir' : 'Pausa'}
              </BotonPixel>
            )}
            <BotonPixel variante="noche" tamano="chico" onClick={irAPizarra} sonido={false}>
              Ir a la pizarra
            </BotonPixel>
            {/* Entrar o salir de pantalla completa a mitad de la canción, sin cortarla. */}
            {pantalla.disponible && (
              <BotonPixel variante="noche" tamano="chico" onClick={pantalla.alternar} sonido={false}>
                {pantalla.activa ? 'Salir de pantalla completa' : 'Pantalla completa'}
              </BotonPixel>
            )}
          </div>
        </>
      )}

      {fase === 'pizarra' && (
        <Pizarra
          onAbrir={setAbierta}
          onRepetir={pantalla.falta ? () => setFase('inicio') : empezar}
          onTerminar={onTerminar}
          pantalla={pantalla.disponible ? { activa: pantalla.activa, alternar: pantalla.alternar } : undefined}
        />
      )}
      {abierta !== null && <Visor indice={abierta} onCerrar={() => setAbierta(null)} onCambiar={setAbierta} />}
    </div>
  );
}
