import { useState } from 'react';
import type { PropsJuego, Resultado } from '../../tipos';
import { Cabina } from '../Cabina/Cabina';
import { EntradaRespuesta, Opciones } from '../comun';
import estilos from './Pregunta.module.css';

type Config = { enunciado: string; placeholder?: string; opciones?: string[]; categoria?: string };

/** Concurso de TV: la pregunta en un letrero de focos que reaccionan a cada intento. */
export default function Pregunta({ config, enviarRespuesta, dia }: PropsJuego<Config>) {
  const [reaccion, setReaccion] = useState<{ tipo: 'bien' | 'mal'; n: number } | null>(null);
  const opciones = (config.opciones ?? []).filter(Boolean);
  const cortas = opciones.length > 0 && opciones.every((o) => o.length <= 12);

  function alResultado(r: Resultado) {
    if (r.error) return;
    setReaccion((p) => ({ tipo: r.correcto ? 'bien' : 'mal', n: (p?.n ?? 0) + 1 }));
  }

  return (
    <Cabina
      tema="concurso"
      nombre="Pregunta"
      icono="estrella"
      dia={dia}
      como={opciones.length ? 'Elige la respuesta correcta. Si fallas, puedes seguir probando.' : 'Escribe tu respuesta. Mayúsculas y tildes no importan.'}
      sacudida={reaccion?.tipo === 'mal' ? reaccion.n : 0}
    >
      <div
        key={reaccion?.n ?? 0}
        className={`${estilos.cartel} ${reaccion ? estilos[reaccion.tipo] : ''}`}
      >
        <span className={`${estilos.focos} ${estilos.arriba}`} aria-hidden="true" />
        <span className={`${estilos.focos} ${estilos.abajo}`} aria-hidden="true" />
        <p className={estilos.categoria}>{config.categoria ?? 'Pregunta del día'}</p>
        <h2 className={estilos.pregunta}>{config.enunciado || 'TODO: escribe la pregunta'}</h2>
      </div>
      <div className={estilos.respuestas}>
        {opciones.length ? (
          <Opciones opciones={opciones} enviar={enviarRespuesta} onResultado={alResultado} compactas={cortas} />
        ) : (
          <EntradaRespuesta placeholder={config.placeholder} enviar={enviarRespuesta} onResultado={alResultado} />
        )}
      </div>
    </Cabina>
  );
}
