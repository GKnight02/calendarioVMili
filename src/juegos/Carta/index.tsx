import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Caballero } from '../../componentes/Caballero/Caballero';
import { Dialogo } from '../../componentes/Dialogo/Dialogo';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Aviso, pendiente, rutaMedia, useEnvio } from '../comun';
import { Identidad, Revelacion } from './Revelacion';
import estilos from './Carta.module.css';

/**
 * enunciado: título de la carta (titulo: nombre antiguo). lineas: una página por línea.
 * firma: texto o foto (media/...). vinetas: el sprite de cada página (por defecto uno por página).
 * revelacion: lo que pasa al final, cuando se sabe quién es el caballero G (lineas, nombre y apodo).
 * regalo: lo agrega el servidor con el premio del día.
 */
export type ConfigCarta = {
  enunciado?: string;
  titulo?: string;
  lineas: string[];
  firma?: string;
  regalo?: string;
  vinetas?: string[];
  revelacion?: { lineas?: string[]; nombre?: string; apodo?: string };
};

const ES_IMAGEN = /\.(webp|png|jpe?g|gif|svg)$/i;
const VINETAS = ['sobre', 'carta', 'llave', 'mapa', 'luna', 'regalo', 'arbolito', 'corazon'];
const NOMBRE = 'Gerardo A. V.';
const APODO = 'tu caballero G';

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

type Etapa = 'sobre' | 'leyendo' | 'revela' | 'regalo';
type Props = PropsJuego<ConfigCarta> & { yaLeida?: boolean };

/**
 * Carta del día 25: llega un sobre sellado, se lee una página por párrafo (con su viñeta y nieve de fondo),
 * y al final un telón se abre para revelar quién es el caballero G. Después, el regalo principal.
 */
export default function Carta({ config, enviarPuntaje, yaLeida }: Props) {
  const lineas = config.lineas?.length ? config.lineas : ['TODO: escribe la carta'];
  const total = lineas.length;
  const titulo = config.enunciado ?? config.titulo;
  const nombre = config.revelacion?.nombre ?? NOMBRE;
  const apodo = config.revelacion?.apodo ?? APODO;
  const textosRevela = config.revelacion?.lineas ?? [];

  const [etapa, setEtapa] = useState<Etapa>(yaLeida ? 'regalo' : 'sobre');
  const [sobre, setSobre] = useState<'cerrado' | 'abriendo'>('cerrado');
  const [pagina, setPagina] = useState(0);
  /** Páginas que ya se dejaron atrás: se muestran completas; las demás se escriben solas la primera vez. */
  const [pasadas, setPasadas] = useState<number[]>(() => (yaLeida ? lineas.map((_, i) => i) : []));
  const [escribiendo, setEscribiendo] = useState(!yaLeida);
  const [sentido, setSentido] = useState<'sig' | 'ant'>('sig');
  const [revelado, setRevelado] = useState(!!yaLeida);
  const escena = useRef<HTMLDivElement>(null);
  const { enviando, aviso, enviar } = useEnvio();

  useEffect(() => {
    if (etapa === 'revela') escena.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [etapa]);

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
      setEtapa('revela');
    }
  }

  function leerOtraVez() {
    setPasadas(lineas.map((_, i) => i));
    setPagina(0);
    setSentido('sig');
    setEscribiendo(false);
    setEtapa('leyendo');
  }

  const viva = !pasadas.includes(pagina);
  const ultima = pagina === total - 1;
  const vineta = config.vinetas?.[pagina] ?? VINETAS[pagina % VINETAS.length];

  return (
    <div ref={escena} className={estilos.escena} data-etapa={etapa}>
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
            <button type="button" className={estilos.sello} onClick={abrirSobre} disabled={sobre !== 'cerrado'} aria-label="Abrir la carta">
              <Sprite dibujo="corazon" />
            </button>
          </div>
          <p className={estilos.paraTi}>{titulo ?? 'Para ti'}</p>
          <p className={estilos.tocaSello}>Toca el sello para abrirla</p>
        </div>
      )}

      {etapa === 'leyendo' && (
        <div className={estilos.carta}>
          {titulo && <h2 className={estilos.titulo}>{titulo}</h2>}

          <div className={estilos.mesa}>
            <article key={pagina} className={estilos.hoja} data-sentido={sentido} data-pagina={pagina}>
              <span className={estilos.cinta} aria-hidden="true" />
              <header className={estilos.cabeza}>
                <span className={estilos.marco} aria-hidden="true">
                  <Sprite dibujo={vineta} className={estilos.vineta} />
                </span>
                <span className={estilos.num}>
                  Página {pagina + 1} de {total}
                </span>
              </header>

              {viva ? (
                <Dialogo
                  key={pagina}
                  texto={lineas[pagina]}
                  variante="papel"
                  velocidad={24}
                  className={estilos.actual}
                  onTerminar={() => setEscribiendo(false)}
                />
              ) : (
                <p className={`${estilos.linea} ${pagina === 0 ? estilos.saludo : ''} ${lineas[pagina].startsWith('TODO') ? estilos.todo : ''}`}>
                  {lineas[pagina]}
                </p>
              )}

              {ultima && !escribiendo && (
                <div className={estilos.pie}>
                  {config.firma && <Firma firma={config.firma} />}
                  <Caballero guion="reposo" escala={3} />
                </div>
              )}
            </article>
          </div>

          <div className={estilos.marcas} role="img" aria-label={`Página ${pagina + 1} de ${total}`}>
            {lineas.map((_, i) => (
              <span key={i} className={i < pagina ? estilos.leida : i === pagina ? estilos.aqui : ''} />
            ))}
          </div>

          <div className={estilos.navegar}>
            <BotonPixel variante="noche" disabled={pagina === 0 || escribiendo} onClick={() => ir(pagina - 1, 'ant')} sonido={false}>
              Atrás
            </BotonPixel>
            <BotonPixel variante={ultima ? 'fresa' : 'secundario'} disabled={escribiendo} onClick={seguir} sonido={false}>
              {ultima ? '¿Quién es G?' : 'Seguir'}
            </BotonPixel>
          </div>
        </div>
      )}

      {etapa === 'revela' && (
        <div className={estilos.revela}>
          <Revelacion nombre={nombre} apodo={apodo} lineas={textosRevela} onListo={() => setRevelado(true)} />
          {revelado && (
            <div className={estilos.acciones}>
              <BotonPixel variante="fresa" tamano="grande" icono="regalo" sonido="abrir" onClick={() => setEtapa('regalo')}>
                Abrir mi regalo
              </BotonPixel>
            </div>
          )}
        </div>
      )}

      {etapa === 'regalo' && (
        <div className={estilos.regalo}>
          <Identidad nombre={nombre} apodo={apodo} />
          <p className={`${estilos.anuncio} ${config.regalo?.startsWith('TODO') ? estilos.todo : ''}`}>{config.regalo ?? 'TODO: anuncia el regalo principal'}</p>
          <div className={estilos.acciones}>
            {!yaLeida && (
              <BotonPixel tamano="grande" disabled={enviando} onClick={() => enviar(() => enviarPuntaje(1))} sonido="premio">
                Recibir
              </BotonPixel>
            )}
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
