import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { api, ErrorApi, mensajeDeError, type Modo } from '../api/cliente';
import { BotonPixel, EnlacePixel } from '../componentes/BotonPixel/BotonPixel';
import { Confeti } from '../componentes/Confeti/Confeti';
import { Dialogo } from '../componentes/Dialogo/Dialogo';
import { Caballero } from '../componentes/Caballero/Caballero';
import { Cargando, ErrorPixel } from '../componentes/Estados/Estados';
import { NivelSuperado } from '../componentes/NivelSuperado/NivelSuperado';
import { TarjetaVale } from '../componentes/TarjetaVale/TarjetaVale';
import { JUEGOS } from '../juegos/registro';
import { dificultadDe } from '../juegos/ambientes';
import { ContextoJuego } from '../juegos/comun';
import { MediaPremio } from '../componentes/MediaPremio/MediaPremio';
import { tocar } from '../hooks/useSonido';
import type { DiaDetalle, OpcionesPuntaje, Resultado, Vale } from '../tipos';
import { Final } from './Final';
import comun from './vistas.module.css';
import estilos from './Dia.module.css';

type Props = {
  n: number;
  modo: Modo;
  onVolver: () => void;
  onVales: () => void;
  onCompletado: () => void;
  onSinSesion: () => void;
};

/** Carga el juego del día y maneja pistas, intentos y el vale ganado. */
export function Dia({ n, modo, onVolver, onVales, onCompletado, onSinSesion }: Props) {
  const [detalle, setDetalle] = useState<DiaDetalle | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [pistas, setPistas] = useState<string[]>([]);
  const [ayuda, setAyuda] = useState<string | undefined>();
  const [vale, setVale] = useState<Vale | null>(null);
  const [nuevo, setNuevo] = useState(false);
  const [jugarOtraVez, setJugarOtraVez] = useState(false);
  const [partida, setPartida] = useState(0);
  /** sprite del premio mientras se muestra "nivel superado" */
  const [celebrando, setCelebrando] = useState<string | null>(null);
  const fallos = useRef(0);
  const temporizador = useRef(0);

  useEffect(() => () => window.clearTimeout(temporizador.current), []);
  const avisos = useRef({ onCompletado, onSinSesion });
  avisos.current = { onCompletado, onSinSesion };

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const d = await api.dia(n, modo);
      setDetalle(d);
      setPistas(d.pistas);
      setAyuda(d.ayuda);
      setVale(d.vale);
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 401) avisos.current.onSinSesion();
      else setError(e);
    }
  }, [n, modo]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const manejar = useCallback((r: Resultado, esperar = 0) => {
    if (r.pistas?.length) setPistas(r.pistas);
    if (r.ayuda) setAyuda(r.ayuda);
    if (!r.correcto) {
      fallos.current++;
      return;
    }
    if (r.vale) {
      const ganado = r.vale;
      if (!r.prueba && !r.yaCompletado) avisos.current.onCompletado();
      window.clearTimeout(temporizador.current);
      // El juego puede pedir unos segundos antes (la ruleta termina de girar).
      temporizador.current = window.setTimeout(() => {
        // Primero la pantalla de "nivel superado"; después, el vale.
        setCelebrando(ganado.premio_sprite);
        tocar('nivel');
        temporizador.current = window.setTimeout(() => {
          tocar('premio');
          setCelebrando(null);
          setVale(ganado);
          setNuevo(!r.yaCompletado);
          setJugarOtraVez(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }, 2600);
      }, esperar);
    }
  }, []);

  const intentar = useCallback(
    async (accion: () => Promise<Resultado>, esperar?: number): Promise<Resultado> => {
      try {
        const r = await accion();
        manejar(r, esperar);
        return r;
      } catch (e) {
        if (e instanceof ErrorApi && e.estado === 401) avisos.current.onSinSesion();
        return { correcto: false, intentos: 0, pistas: [], vale: null, error: mensajeDeError(e) };
      }
    },
    [manejar],
  );

  const enviarRespuesta = useCallback(
    (r: string) => intentar(() => api.responder(n, r, modo, fallos.current)),
    [intentar, n, modo],
  );
  const enviarPuntaje = useCallback(
    (p: number, opciones?: OpcionesPuntaje) => intentar(() => api.puntaje(n, p, modo, fallos.current), opciones?.esperar),
    [intentar, n, modo],
  );
  const probarLetra = useCallback(async (l: string, palabra?: number) => (await api.letra(n, l, modo, palabra)).posiciones, [n, modo]);

  const prueba = modo !== 'ella';
  const demo = modo === 'demo';
  const encabezado = (
    <header className={comun.encabezado}>
      <BotonPixel variante="noche" tamano="chico" onClick={onVolver} className={comun.volver}>
        ◀ {demo ? 'Sala' : prueba ? 'Panel' : 'Volver'}
      </BotonPixel>
      <div className={comun.bloque}>
        <p className={estilos.numero}>
          {demo ? 'Juego' : 'Día'} {n} {prueba && <span className={comun.insignia}>{demo ? 'Demo' : 'Vista previa'}</span>}
        </p>
        {detalle && <h1 className={estilos.titulo}>{detalle.titulo}</h1>}
      </div>
    </header>
  );

  if (error) {
    const aunNo = error instanceof ErrorApi && error.codigo === 'aun_no';
    if (aunNo && modo === 'ella') {
      return (
        <main className={`${comun.pagina} ${comun.angosta}`}>
          {encabezado}
          <section className={estilos.trampa} role="alert">
            <Caballero guion="niega" escala={6} />
            <h2 className={estilos.trampaTitulo}>¡No hagas trampa!</h2>
            <p>Este día todavía no abre. Ven cuando le toque, que vale la pena esperar.</p>
            <BotonPixel onClick={onVolver}>Volver al calendario</BotonPixel>
          </section>
        </main>
      );
    }
    return (
      <main className={`${comun.pagina} ${comun.angosta}`}>
        {encabezado}
        <ErrorPixel mensaje={mensajeDeError(error)} onReintentar={aunNo ? undefined : cargar} />
      </main>
    );
  }

  if (!detalle) {
    return (
      <main className={`${comun.pagina} ${comun.angosta}`}>
        {encabezado}
        <Cargando texto="Abriendo la cajita" />
      </main>
    );
  }

  if (detalle.tipo === 'carta') {
    return (
      <main className={`${comun.pagina}`}>
        {encabezado}
        <Final
          config={detalle.config as never}
          dia={n}
          vale={vale}
          nuevo={nuevo}
          yaLeida={detalle.completado && !nuevo}
          enviarPuntaje={enviarPuntaje}
          enviarRespuesta={enviarRespuesta}
          probarLetra={probarLetra}
          onVales={prueba ? undefined : onVales}
        />
        {nuevo && <Confeti cantidad={60} />}
      </main>
    );
  }

  const Juego = JUEGOS[detalle.tipo];
  const mostrarPremio = vale && !jugarOtraVez;
  const contexto = {
    dificultad: dificultadDe(detalle.config, n),
    ambiente: typeof detalle.config.ambiente === 'string' ? detalle.config.ambiente : null,
  };

  return (
    <main className={`${comun.pagina} ${comun.angosta}`}>
      {encabezado}

      {mostrarPremio ? (
        <section className={`${comun.pila} aparecer`}>
          {nuevo && <Confeti />}
          <Dialogo
            texto={nuevo ? 'Lo lograste. Esto es para ti:' : 'Este ya lo ganaste. Aquí está tu vale:'}
            personaje="caballero_feliz"
          />
          {vale.media_premio && <MediaPremio src={vale.media_premio} />}
          <TarjetaVale vale={vale} nueva={nuevo} />
          <div className={comun.acciones}>
            {!prueba && (
              <BotonPixel icono="vale" onClick={onVales}>
                Ver mis vales
              </BotonPixel>
            )}
            <BotonPixel variante="secundario" onClick={onVolver}>
              {demo ? 'Volver a la sala' : prueba ? 'Volver al panel' : 'Al calendario'}
            </BotonPixel>
            <BotonPixel
              variante="noche"
              onClick={() => {
                setJugarOtraVez(true);
                setNuevo(false);
                setPartida((p) => p + 1);
              }}
            >
              Jugar otra vez
            </BotonPixel>
          </div>
        </section>
      ) : (
        <section className={comun.pila}>
          {celebrando && <NivelSuperado dia={n} premio={celebrando} />}
          <div className={estilos.juego}>
            {Juego ? (
              <ContextoJuego.Provider value={contexto}>
                <Suspense fallback={<Cargando />}>
                <Juego
                  key={partida}
                  config={detalle.config}
                  dia={n}
                  enviarRespuesta={enviarRespuesta}
                  enviarPuntaje={enviarPuntaje}
                  probarLetra={probarLetra}
                  pista={pistas[pistas.length - 1]}
                />
                </Suspense>
              </ContextoJuego.Provider>
            ) : (
              <p className={estilos.sinJuego}>TODO: el tipo de juego “{detalle.tipo}” no existe en juegos/registro.ts</p>
            )}
          </div>

          {pistas.length > 0 && (
            <div className={estilos.pistas}>
              <Dialogo
                key={pistas.length}
                texto={pistas[pistas.length - 1]}
                personaje="buho"
                nombre={pistas.length > 1 ? `Pista ${pistas.length}` : 'Una pista'}
              />
              {pistas.length > 1 && (
                <ul className={estilos.anteriores}>
                  {pistas.slice(0, -1).map((p, i) => (
                    <li key={i}>
                      Pista {i + 1}: {p}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {ayuda && (
            <div className={estilos.ayuda}>
              <p>¿Te trabaste? No pasa nada.</p>
              <EnlacePixel href={ayuda} target="_blank" rel="noreferrer" variante="hoja" icono="corazon">
                Pedirme una ayudita
              </EnlacePixel>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
