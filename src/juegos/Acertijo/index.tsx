import { useState, type CSSProperties } from 'react';
import type { PropsJuego, Resultado } from '../../tipos';
import { Dialogo } from '../../componentes/Dialogo/Dialogo';
import { Sprite } from '../../sprites/Sprite';
import { conPixeles } from '../../sprites/paleta';
import { buho } from '../../sprites/dibujos/iconos';
import { Cabina } from '../Cabina/Cabina';
import { EntradaRespuesta } from '../comun';
import estilos from './Acertijo.module.css';

type Config = { acertijo: string; personaje?: string; nombre?: string; placeholder?: string };

/** El búho con los ojos cerrados: para parpadear. */
const buhoParpadea = conPixeles(buho, [
  [3, 5, 'K'], [4, 5, 'K'], [5, 5, 'K'], [3, 6, 'N'], [4, 6, 'N'], [5, 6, 'N'], [3, 7, 'K'], [4, 7, 'K'], [5, 7, 'K'],
  [10, 5, 'K'], [11, 5, 'K'], [12, 5, 'K'], [10, 6, 'N'], [11, 6, 'N'], [12, 6, 'N'], [10, 7, 'K'], [11, 7, 'K'], [12, 7, 'K'],
]);

const RESPUESTAS_MAL = ['Hu-hu... no es eso.', 'Piénsalo otra vez.', 'Mmm, frío.', 'Lee de nuevo con calma.'];

/** Un personaje cuenta el acertijo letra por letra desde su rama; luego aparece el campo. */
export default function Acertijo({ config, enviarRespuesta, dia }: PropsJuego<Config>) {
  const [leido, setLeido] = useState(false);
  const [animo, setAnimo] = useState<{ tipo: 'bien' | 'mal'; n: number } | null>(null);
  const personaje = config.personaje ?? 'buho';
  const esBuho = personaje === 'buho';

  function alResultado(r: Resultado) {
    if (r.error) return;
    setAnimo((a) => ({ tipo: r.correcto ? 'bien' : 'mal', n: (a?.n ?? 0) + 1 }));
  }

  return (
    <Cabina
      tema="bosque"
      nombre="Acertijo"
      icono={personaje}
      dia={dia}
      como="Escucha al búho con atención. La respuesta está en sus palabras."
    >
      <div className={estilos.escena} aria-hidden="true">
        {Array.from({ length: 7 }, (_, i) => (
          <span
            key={i}
            className={estilos.luciernaga}
            style={{ '--i': i, left: `${8 + i * 13}%`, top: `${18 + ((i * 37) % 60)}%` } as CSSProperties}
          />
        ))}
        <span className={estilos.rama}>
          <span className={estilos.hoja} />
          <span className={`${estilos.hoja} ${estilos.hoja2}`} />
        </span>
        <div
          key={animo?.n ?? 0}
          className={`${estilos.personaje} ${animo ? estilos[animo.tipo] : ''}`}
        >
          <span className={estilos.ojos}>
            <Sprite dibujo={personaje} className={estilos.abierto} />
            {esBuho && <Sprite dibujo={buhoParpadea} className={estilos.cerrado} />}
          </span>
          {animo?.tipo === 'bien' && (
            <span className={estilos.corazones}>
              <Sprite dibujo="corazon" />
              <Sprite dibujo="corazon" />
              <Sprite dibujo="corazon" />
            </span>
          )}
        </div>
        {animo?.tipo === 'mal' && (
          <span key={`g${animo.n}`} className={estilos.globito}>
            {RESPUESTAS_MAL[(animo.n - 1) % RESPUESTAS_MAL.length]}
          </span>
        )}
      </div>

      <div className={estilos.bocadillo}>
        <Dialogo
          texto={config.acertijo || 'TODO: escribe el acertijo'}
          nombre={config.nombre ?? 'Búho sabio'}
          variante="papel"
          velocidad={30}
          onTerminar={() => setLeido(true)}
        />
      </div>

      <div className={leido ? estilos.visible : estilos.oculto}>
        <EntradaRespuesta
          variante="papel"
          placeholder={config.placeholder ?? 'tu respuesta'}
          enviar={enviarRespuesta}
          onResultado={alResultado}
        />
      </div>
      {!leido && <p className={estilos.toca}>Toca el texto para leerlo de una vez</p>}
    </Cabina>
  );
}
