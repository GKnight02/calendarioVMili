import { useEffect, useRef, useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../../sprites/Sprite';
import { Enunciado, EntradaRespuesta, Opciones } from '../comun';
import estilos from './Cancion.module.css';

type Config = { enunciado: string; audio: string | null; opciones?: string[]; placeholder?: string };

/** Fragmento de audio + adivinar la canción (con opciones o escribiendo). */
export default function Cancion({ config, enviarRespuesta }: PropsJuego<Config>) {
  const ref = useRef<HTMLAudioElement>(null);
  const [sonando, setSonando] = useState(false);

  useEffect(() => {
    const a = ref.current;
    return () => a?.pause();
  }, []);

  function alternar() {
    const a = ref.current;
    if (!a) return;
    if (a.paused) void a.play().then(() => setSonando(true)).catch(() => setSonando(false));
    else {
      a.pause();
      setSonando(false);
    }
  }

  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      <div className={estilos.reproductor}>
        <Sprite dibujo="nota" className={sonando ? estilos.baila : ''} />
        <div className={`${estilos.ecualizador} ${sonando ? estilos.sonando : ''}`} aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} style={{ animationDelay: `${(i * 137) % 500}ms` }} />
          ))}
        </div>
        {config.audio ? (
          <>
            <audio ref={ref} src={config.audio} preload="auto" onEnded={() => setSonando(false)} />
            <BotonPixel variante="hoja" onClick={alternar} sonido={false}>
              {sonando ? 'Pausa' : 'Escuchar'}
            </BotonPixel>
          </>
        ) : (
          <p className={estilos.todo}>TODO: agrega el audio en public/audio y pon su ruta en la config.</p>
        )}
      </div>
      {config.opciones?.length ? (
        <Opciones opciones={config.opciones} enviar={enviarRespuesta} />
      ) : (
        <EntradaRespuesta placeholder={config.placeholder ?? 'nombre de la canción'} enviar={enviarRespuesta} />
      )}
    </div>
  );
}
