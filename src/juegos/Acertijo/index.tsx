import { useState, type CSSProperties } from 'react';
import type { PropsJuego, Resultado } from '../../tipos';
import { Dialogo } from '../../componentes/Dialogo/Dialogo';
import { Sprite } from '../../sprites/Sprite';
import { conPixeles } from '../../sprites/paleta';
import { buho } from '../../sprites/dibujos/iconos';
import { Cabina } from '../Cabina/Cabina';
import { ambienteDe } from '../ambientes';
import { EntradaRespuesta, pendiente, useJuego } from '../comun';
import estilos from './Acertijo.module.css';

/** enunciado: el acertijo (acertijo: nombre antiguo). pistas_visibles: tarjetas que se ven desde el inicio. */
type Config = {
  enunciado?: string;
  acertijo?: string;
  pistas_visibles?: string[];
  personaje?: string;
  nombre?: string;
  placeholder?: string;
};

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
  const { dificultad, ambiente } = useJuego();
  const personaje = config.personaje ?? 'buho';
  const esBuho = personaje === 'buho';
  const texto = config.enunciado ?? config.acertijo;
  const visibles = (config.pistas_visibles ?? []).filter(Boolean);
  // En difícil las tarjetas se destapan de a una: la primera al inicio, otra con cada fallo.
  const [destapadas, setDestapadas] = useState(dificultad === 'dificil' ? 1 : visibles.length);

  function alResultado(r: Resultado) {
    if (r.error) return;
    setAnimo((a) => ({ tipo: r.correcto ? 'bien' : 'mal', n: (a?.n ?? 0) + 1 }));
    if (!r.correcto) setDestapadas((d) => Math.min(visibles.length, d + 1));
  }

  return (
    <Cabina
      tema="bosque"
      nombre="Acertijo"
      icono={personaje}
      dia={dia}
      como={
        visibles.length
          ? dificultad === 'dificil'
            ? 'Las tarjetas se destapan de a una: cada intento fallido muestra otra.'
            : 'Lee las tarjetas del búho y adivina.'
          : 'Escucha al búho con atención. La respuesta está en sus palabras.'
      }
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
          texto={texto || 'TODO: escribe el acertijo'}
          nombre={config.nombre ?? ambienteDe(ambiente)?.rotulo ?? 'Búho sabio'}
          variante="papel"
          velocidad={30}
          onTerminar={() => setLeido(true)}
        />
      </div>

      {visibles.length > 0 && (
        <ol className={`${estilos.tarjetas} ${leido ? estilos.visible : estilos.oculto}`}>
          {visibles.map((p, i) => {
            const tapada = i >= destapadas;
            return (
              <li
                key={i}
                className={`${estilos.tarjetaPista} ${tapada ? estilos.tapada : ''}`}
                style={{ '--i': i } as CSSProperties}
              >
                <span className={estilos.numeroPista}>{i + 1}</span>
                <span className={pendiente(p) ? estilos.todo : ''}>{tapada ? '???' : p}</span>
              </li>
            );
          })}
        </ol>
      )}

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
