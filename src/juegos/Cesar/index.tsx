import { useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { tocar } from '../../hooks/useSonido';
import { Aviso, Enunciado, useEnvio } from '../comun';
import estilos from './Cesar.module.css';

type Config = { enunciado: string; cifrado: string };

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function descifrar(texto: string, giro: number) {
  return [...texto.toUpperCase()]
    .map((c) => {
      const i = ABC.indexOf(c);
      return i < 0 ? c : ABC[(i - giro + 26 * 4) % 26];
    })
    .join('');
}

/** Rueda de César: gira hasta que el mensaje tenga sentido y envíalo. */
export default function Cesar({ config, enviarRespuesta }: PropsJuego<Config>) {
  const [giro, setGiro] = useState(0);
  const { enviando, aviso, sacudida, enviar } = useEnvio();
  const mensaje = descifrar(config.cifrado, giro);

  function girar(d: number) {
    tocar('paso');
    setGiro((g) => (g + d + 26) % 26);
  }

  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>

      <div className={estilos.rueda} aria-hidden="true">
        <div className={estilos.abc}>
          {[...ABC].map((c) => (
            <span key={c}>{c}</span>
          ))}
        </div>
        <div className={estilos.abc}>
          {[...ABC].map((_, i) => (
            <span key={i} className={estilos.abajo}>
              {ABC[(i + giro) % 26]}
            </span>
          ))}
        </div>
      </div>

      <div className={estilos.controles}>
        <BotonPixel variante="noche" onClick={() => girar(-1)} aria-label="Girar a la izquierda" sonido={false}>
          ◀
        </BotonPixel>
        <span className={estilos.giro} aria-live="polite">
          Giro {giro}
        </span>
        <BotonPixel variante="noche" onClick={() => girar(1)} aria-label="Girar a la derecha" sonido={false}>
          ▶
        </BotonPixel>
      </div>

      <p key={sacudida} className={`${estilos.mensaje} ${sacudida ? 'temblar' : ''}`}>
        {mensaje}
      </p>

      <BotonPixel ancho disabled={enviando} onClick={() => enviar(() => enviarRespuesta(mensaje))} sonido={false}>
        Probar este mensaje
      </BotonPixel>
      <Aviso texto={aviso} />
    </div>
  );
}
