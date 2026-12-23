import { createPortal } from 'react-dom';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Dialogo } from '../../componentes/Dialogo/Dialogo';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { useSinMusica } from '../../hooks/useMusica';
import { Aviso, pendiente, rutaMedia, useEnvio } from '../comun';
import { Constelacion } from './Constelacion';
import { Diorama } from './Diorama';
import { Recuerdos } from './Recuerdos';
import estilos from './Carta.module.css';

/**
 * enunciado: título de la carta (titulo: nombre antiguo). lineas: una página por línea.
 * firma: texto o foto (media/...). vinetas: el sprite de cada página (por defecto uno por página).
 * regalo: lo agrega el servidor con el premio del día.
 */
export type ConfigCarta = {
  enunciado?: string;
  titulo?: string;
  lineas: string[];
  firma?: string;
  regalo?: string;
  vinetas?: string[];
};

const ES_IMAGEN = /\.(webp|png|jpe?g|gif|svg)$/i;
const VINETAS = ['sobre', 'carta', 'llave', 'mapa', 'luna', 'regalo', 'arbolito', 'corazon'];

function Firma({ firma }: { firma: string }) {
  if (pendiente(firma)) return <p className={`${estilos.firma} ${estilos.todo}`}>TODO: tu firma ({firma})</p>;
  if (ES_IMAGEN.test(firma)) return <img className={estilos.firmaFoto} src={rutaMedia(firma)} alt="Firma" />;
  return <p className={estilos.firma}>{firma}</p>;
}

/** Nieve que cae y estrellas que titilan detrás de la carta (decorado). */
function Ambiente() {
  const copos = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        x: (i * 37 + 11) % 100,
        t: i % 3 === 0 ? 6 : 4,
        dur: 7 + ((i * 5) % 8),
        ret: -((i * 13) % 14),
        mece: 10 + ((i * 7) % 24),
      })),
    [],
  );
  return (
    <div className={estilos.ambiente} aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <i key={i} className={estilos.estrella} style={{ left: `${(i * 29 + 7) % 96}%`, top: `${(i * 17) % 38}%`, '--i': i } as CSSProperties} />
      ))}
      {copos.map((c, i) => (
        <b
          key={i}
          className={estilos.copo}
          style={{ left: `${c.x}%`, width: c.t, height: c.t, animationDuration: `${c.dur}s`, animationDelay: `${c.ret}s`, '--mece': `${c.mece}px` } as CSSProperties}
        />
      ))}
      <span className={estilos.colinas} />
    </div>
  );
}

type Etapa = 'sobre' | 'leyendo' | 'recuerdos' | 'regalo';
type Props = PropsJuego<ConfigCarta> & { yaLeida?: boolean };

/**
 * Carta del día 25: llega un sobre sellado, se lee una página por párrafo (con su escena animada y
 * una constelación que se completa),
 * luego la presentación de recuerdos con Cicada y, al final, el regalo principal.
 */
export default function Carta({ config, enviarPuntaje, yaLeida }: Props) {
  const lineas = config.lineas?.length ? config.lineas : ['TODO: escribe la carta'];
  const total = lineas.length;
  const titulo = config.enunciado ?? config.titulo;

  const [etapa, setEtapa] = useState<Etapa>(yaLeida ? 'regalo' : 'sobre');
  const [sobre, setSobre] = useState<'cerrado' | 'abriendo'>('cerrado');
  const [pagina, setPagina] = useState(0);
  /** Páginas que ya se dejaron atrás: se muestran completas; las demás se escriben solas la primera vez. */
  const [pasadas, setPasadas] = useState<number[]>(() => (yaLeida ? lineas.map((_, i) => i) : []));
  const [escribiendo, setEscribiendo] = useState(!yaLeida);
  const [sentido, setSentido] = useState<'sig' | 'ant'>('sig');
  const { enviando, aviso, enviar } = useEnvio();
  // Sin música de fondo en toda la carta: sobre, lectura, recopilatorio y regalo.
  useSinMusica('carta');

  function abrirSobre() {
    tocar('abrir');
    setSobre('abriendo');
    window.setTimeout(() => setEtapa('leyendo'), 1500);
  }

  function ir(a: number, dir: 'sig' | 'ant') {
    tocar('voltear');
    setSentido(dir);
    setPasadas((h) => (h.includes(pagina) ? h : [...h, pagina]));
    setPagina(a);
    setEscribiendo(!pasadas.includes(a));
  }

  function seguir() {
    if (pagina < total - 1) ir(pagina + 1, 'sig');
    else {
      tocar('abrir');
      setPasadas(lineas.map((_, i) => i));
      setEtapa('recuerdos');
    }
  }

  function leerOtraVez() {
    setPasadas(lineas.map((_, i) => i));
    setPagina(0);
    setSentido('sig');
    setEscribiendo(false);
    setEtapa('leyendo');
  }

  /** Pasa de hoja con el dedo o con las flechas; nunca salta a los recuerdos sin querer. */
  function hojear(dir: 'sig' | 'ant') {
    const a = dir === 'sig' ? pagina + 1 : pagina - 1;
    if (etapa !== 'leyendo' || escribiendo || a < 0 || a >= total) return;
    ir(a, dir);
  }

  const toque = useRef<{ x: number; y: number } | null>(null);
  function soltarDedo(e: PointerEvent) {
    const desde = toque.current;
    toque.current = null;
    if (!desde) return;
    const dx = e.clientX - desde.x;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - desde.y)) hojear(dx < 0 ? 'sig' : 'ant');
  }

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && etapa === 'leyendo') salir();
      else if (e.key === 'ArrowRight') hojear('sig');
      else if (e.key === 'ArrowLeft') hojear('ant');
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  /** Cierra la lectura a pantalla completa sin perder la página. */
  function salir() {
    setSobre('cerrado');
    setEtapa(yaLeida ? 'regalo' : 'sobre');
  }

  // La lectura ocupa toda la pantalla: detrás no se desplaza nada.
  useEffect(() => {
    if (etapa !== 'leyendo') return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = antes;
    };
  }, [etapa]);

  // Ajusta el tamaño de letra para que la página entera quepa en la hoja.
  const caja = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = caja.current;
    if (etapa !== 'leyendo' || !el) return;
    const ajustar = () => {
      let letra = window.innerWidth >= 900 ? 27 : 21;
      el.style.fontSize = `${letra}px`;
      while (letra > 12 && el.scrollHeight > el.clientHeight) el.style.fontSize = `${(letra -= 0.5)}px`;
    };
    ajustar();
    const o = new ResizeObserver(ajustar);
    o.observe(el);
    void document.fonts?.ready.then(ajustar);
    return () => o.disconnect();
  }, [etapa, pagina]);

  const viva = !pasadas.includes(pagina);
  const ultima = pagina === total - 1;
  const vineta = config.vinetas?.[pagina] ?? VINETAS[pagina % VINETAS.length];

  return (
    <div className={estilos.escena} data-etapa={etapa}>
      <Ambiente />

      {etapa === 'sobre' && (
        <div className={`${estilos.escenaSobre} ${sobre === 'abriendo' ? estilos.abriendo : ''}`}>
          <div className={estilos.sobre}>
            <span className={estilos.hojaSale} aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span className={estilos.cuerpo} aria-hidden="true" />
            <span className={estilos.solapa} aria-hidden="true" />
            <span className={estilos.lazo} aria-hidden="true" />
            <span className={estilos.estampilla} aria-hidden="true">
              <Sprite dibujo="girasol" escala={2} />
            </span>
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className={estilos.chispa} style={{ '--i': i } as CSSProperties} aria-hidden="true" />
            ))}
            <button type="button" className={estilos.sello} onClick={abrirSobre} disabled={sobre !== 'cerrado'} aria-label="Abrir la carta">
              <Sprite dibujo="corazon" />
            </button>
          </div>
          <p className={estilos.paraTi}>{titulo ?? 'Para ti'}</p>
          <p className={estilos.tocaSello}>Toca el sello para abrirla</p>
        </div>
      )}

      {/* La lectura va en un portal: a pantalla completa, sin desplazamiento. */}
      {etapa === 'leyendo' &&
        createPortal(
          <div className={estilos.lectura}>
            <Ambiente />

            <header className={estilos.barra}>
              <button type="button" className={estilos.cerrar} onClick={salir} aria-label="Cerrar la carta">
                <span aria-hidden="true" />
              </button>
              {titulo && <h2 className={estilos.titulo}>{titulo}</h2>}
              <div className={estilos.avance}>
                <Constelacion pagina={pagina} total={total} />
              </div>
            </header>

            <Diorama pagina={pagina} />

            <div className={estilos.mesa} onPointerDown={(e) => (toque.current = { x: e.clientX, y: e.clientY })} onPointerUp={soltarDedo}>
              <article key={pagina} className={estilos.hoja} data-sentido={sentido} data-pagina={pagina}>
                <span className={estilos.cinta} aria-hidden="true" />
                <span className={estilos.esquinas} aria-hidden="true" />
                <header className={estilos.cabeza}>
                  <span className={estilos.marco} aria-hidden="true">
                    <Sprite dibujo={vineta} className={estilos.vineta} />
                  </span>
                  <span className={estilos.num}>
                    Página {pagina + 1} de {total}
                  </span>
                </header>

                <div ref={caja} className={estilos.cuerpoHoja}>
                  {viva ? (
                    <Dialogo
                      key={pagina}
                      texto={lineas[pagina]}
                      variante="papel"
                      velocidad={24}
                      className={`${estilos.actual} ${pagina === 0 ? estilos.saludo : ''}`}
                      onTerminar={() => setEscribiendo(false)}
                    />
                  ) : (
                    <p className={`${estilos.linea} ${pagina === 0 ? estilos.saludo : ''} ${lineas[pagina].startsWith('TODO') ? estilos.todo : ''}`}>
                      {lineas[pagina]}
                    </p>
                  )}
                </div>

                {/* El pie ocupa su lugar desde el principio para que la letra no cambie al firmar. */}
                {ultima && (
                  <div key={escribiendo ? 'espera' : 'lista'} className={estilos.pie} style={{ visibility: escribiendo ? 'hidden' : undefined }}>
                    {config.firma && <Firma firma={config.firma} />}
                    <span className={estilos.lacre} aria-hidden="true">
                      <b>G</b>
                    </span>
                  </div>
                )}
              </article>
            </div>

            <div className={estilos.navegar}>
              <BotonPixel variante="noche" disabled={pagina === 0 || escribiendo} onClick={() => ir(pagina - 1, 'ant')} sonido={false}>
                Atrás
              </BotonPixel>
              <BotonPixel variante={ultima ? 'fresa' : 'secundario'} disabled={escribiendo} onClick={seguir} sonido={false}>
                {ultima ? 'Abrir mi regalo' : 'Seguir'}
              </BotonPixel>
            </div>
          </div>,
          document.body,
        )}

      {/* Portal: la escena usa isolation y atraparía el z-index; así nada de la página (el vale) queda por encima. */}
      {etapa === 'recuerdos' && createPortal(<Recuerdos onTerminar={() => setEtapa('regalo')} />, document.body)}

      {etapa === 'regalo' && (
        <div className={estilos.regalo}>
          <p className={`${estilos.anuncio} ${config.regalo?.startsWith('TODO') ? estilos.todo : ''}`}>{config.regalo ?? 'TODO: anuncia el regalo principal'}</p>
          <div className={estilos.acciones}>
            {!yaLeida && (
              <BotonPixel tamano="grande" disabled={enviando} onClick={() => enviar(() => enviarPuntaje(1))} sonido="premio">
                Recibir
              </BotonPixel>
            )}
            <BotonPixel variante="secundario" tamano="chico" onClick={() => setEtapa('recuerdos')}>
              Ver los recuerdos
            </BotonPixel>
            <BotonPixel variante="secundario" tamano="chico" onClick={leerOtraVez}>
              Leer la carta otra vez
            </BotonPixel>
            <Aviso texto={aviso} />
          </div>
        </div>
      )}
    </div>
  );
}
