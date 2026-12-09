import { useEffect, useRef, useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Dialogo } from '../../componentes/Dialogo/Dialogo';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Aviso, pendiente, rutaMedia, useEnvio } from '../comun';
import estilos from './Carta.module.css';

/**
 * enunciado: título de la carta (titulo: nombre antiguo). firma: texto o foto (media/...).
 * regalo: lo agrega el servidor con el premio del día.
 */
export type ConfigCarta = { enunciado?: string; titulo?: string; lineas: string[]; firma?: string; regalo?: string };

const ES_IMAGEN = /\.(webp|png|jpe?g|gif|svg)$/i;

function Firma({ firma }: { firma: string }) {
  if (pendiente(firma)) return <p className={`${estilos.firma} ${estilos.todo}`}>TODO: tu firma ({firma})</p>;
  if (ES_IMAGEN.test(firma)) return <img className={estilos.firmaFoto} src={rutaMedia(firma)} alt="Firma" />;
  return <p className={estilos.firma}>{firma}</p>;
}

type Props = PropsJuego<ConfigCarta> & { yaLeida?: boolean };

/** Carta del día 25: se revela línea por línea y al final anuncia el regalo principal. */
export default function Carta({ config, enviarPuntaje, yaLeida }: Props) {
  const lineas = config.lineas?.length ? config.lineas : ['TODO: escribe la carta'];
  const total = lineas.length;
  const titulo = config.enunciado ?? config.titulo;
  const [linea, setLinea] = useState(yaLeida ? total : 0);
  const [escribiendo, setEscribiendo] = useState(!yaLeida);
  const [regaloVisto, setRegaloVisto] = useState(!!yaLeida);
  const [sobre, setSobre] = useState<'cerrado' | 'abriendo' | 'fuera'>(yaLeida ? 'fuera' : 'cerrado');
  const fin = useRef<HTMLDivElement>(null);
  const { enviando, aviso, enviar } = useEnvio();
  const terminada = linea >= total;

  useEffect(() => {
    fin.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [linea, regaloVisto]);

  function seguir() {
    tocar('voltear');
    setLinea((l) => l + 1);
    setEscribiendo(true);
  }

  function abrirSobre() {
    tocar('abrir');
    setSobre('abriendo');
    window.setTimeout(() => setSobre('fuera'), 1500);
  }

  if (sobre !== 'fuera') {
    return (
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
    );
  }

  return (
    <div className={estilos.carta}>
      {titulo && <h2 className={estilos.titulo}>{titulo}</h2>}
      <div className={estilos.papel}>
        {lineas.slice(0, linea).map((l, i) => (
          <p key={i} className={`${estilos.linea} ${l.startsWith('TODO') ? estilos.todo : ''}`}>
            {l}
          </p>
        ))}
        {!terminada && (
          <Dialogo
            key={linea}
            texto={lineas[linea]}
            variante="papel"
            velocidad={34}
            className={estilos.actual}
            onTerminar={() => setEscribiendo(false)}
          />
        )}
        {terminada && config.firma && <Firma firma={config.firma} />}
      </div>

      <div ref={fin} className={estilos.acciones}>
        {!terminada && (
          <BotonPixel onClick={seguir} disabled={escribiendo} sonido={false} variante="secundario">
            {linea === total - 1 ? 'Terminar' : 'Seguir'}
          </BotonPixel>
        )}
        {terminada && !regaloVisto && (
          <BotonPixel
            variante="fresa"
            tamano="grande"
            icono="regalo"
            sonido="abrir"
            onClick={() => setRegaloVisto(true)}
          >
            Abrir mi regalo
          </BotonPixel>
        )}
        {regaloVisto && (
          <div className={estilos.regalo}>
            <p className={`${estilos.anuncio} ${config.regalo?.startsWith('TODO') ? estilos.todo : ''}`}>
              {config.regalo ?? 'TODO: anuncia el regalo principal'}
            </p>
            {!yaLeida && (
              <BotonPixel tamano="grande" disabled={enviando} onClick={() => enviar(() => enviarPuntaje(1))} sonido="premio">
                Recibir
              </BotonPixel>
            )}
          </div>
        )}
        <Aviso texto={aviso} />
      </div>
    </div>
  );
}
