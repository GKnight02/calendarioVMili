import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego, Resultado } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Cabina } from '../Cabina/Cabina';
import { EntradaRespuesta, Opciones } from '../comun';
import estilos from './Cancion.module.css';

type Config = { enunciado: string; audio: string | null; opciones?: string[]; placeholder?: string; etiqueta?: string };

/** Casete: escucha el fragmento y adivina la canción (con opciones o escribiendo). */
export default function Cancion({ config, enviarRespuesta, dia }: PropsJuego<Config>) {
  const ref = useRef<HTMLAudioElement>(null);
  const [sonando, setSonando] = useState(false);
  const [avance, setAvance] = useState(0);
  const [acerto, setAcerto] = useState(false);
  const opciones = (config.opciones ?? []).filter(Boolean);

  useEffect(() => {
    const a = ref.current;
    return () => a?.pause();
  }, []);

  function alternar() {
    const a = ref.current;
    if (!a) return;
    tocar('click');
    if (a.paused) void a.play().then(() => setSonando(true)).catch(() => setSonando(false));
    else {
      a.pause();
      setSonando(false);
    }
  }

  function rebobinar() {
    const a = ref.current;
    if (!a) return;
    tocar('voltear');
    a.currentTime = 0;
    setAvance(0);
  }

  function alResultado(r: Resultado) {
    if (r.correcto) setAcerto(true);
  }

  // Los carretes cambian de tamaño según cuánto se escuchó.
  const izq = 1 - avance * 0.55;
  const der = 0.45 + avance * 0.55;

  return (
    <Cabina
      tema="radio"
      nombre="Nuestra canción"
      icono="nota"
      dia={dia}
      como="Dale play al casete y adivina qué canción es."
      enunciado={config.enunciado}
    >
      <div className={`${estilos.deck} ${sonando ? estilos.sonando : ''} ${acerto ? estilos.acerto : ''}`}>
        {sonando && (
          <div className={estilos.notas} aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <Sprite key={i} dibujo="nota" className={estilos.notaVuela} style={{ '--i': i } as CSSProperties} />
            ))}
          </div>
        )}
        <div className={estilos.casete}>
          <div className={estilos.etiqueta}>
            <span className={estilos.lado}>A</span>
            <span className={estilos.titulo}>{config.etiqueta ?? 'Para ti'}</span>
            <span className={estilos.rayas} aria-hidden="true" />
          </div>
          <div className={estilos.ventana} aria-hidden="true">
            <span className={estilos.carrete} style={{ '--t': izq } as CSSProperties}>
              <span className={estilos.eje} />
            </span>
            <span className={estilos.cinta} />
            <span className={estilos.carrete} style={{ '--t': der } as CSSProperties}>
              <span className={estilos.eje} />
            </span>
          </div>
          <span className={estilos.tornillos} aria-hidden="true" />
        </div>

        <div className={estilos.vumetro} aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} style={{ '--i': i, '--d': `${(i * 137) % 400}ms` } as CSSProperties} />
          ))}
        </div>

        {config.audio ? (
          <>
            <audio
              ref={ref}
              src={config.audio}
              preload="auto"
              onEnded={() => {
                setSonando(false);
                setAvance(1);
              }}
              onTimeUpdate={(e) => {
                const a = e.currentTarget;
                if (a.duration) setAvance(a.currentTime / a.duration);
              }}
            />
            <div className={estilos.teclas}>
              <button type="button" className={estilos.tecla} onClick={rebobinar} aria-label="Desde el inicio">
                <span className={estilos.iconoRebobinar} />
              </button>
              <button type="button" className={`${estilos.tecla} ${estilos.play} ${sonando ? estilos.hundida : ''}`} onClick={alternar}>
                <span className={sonando ? estilos.iconoPausa : estilos.iconoPlay} />
                {sonando ? 'Pausa' : 'Escuchar'}
              </button>
            </div>
            <div className={estilos.progreso} aria-hidden="true">
              <span style={{ width: `${avance * 100}%` }} />
            </div>
          </>
        ) : (
          <p className={estilos.todo}>TODO: agrega el audio en public/audio y pon su ruta en la config.</p>
        )}
      </div>

      {opciones.length ? (
        <Opciones opciones={opciones} enviar={enviarRespuesta} onResultado={alResultado} />
      ) : (
        <EntradaRespuesta placeholder={config.placeholder ?? 'nombre de la canción'} enviar={enviarRespuesta} onResultado={alResultado} />
      )}
    </Cabina>
  );
}
