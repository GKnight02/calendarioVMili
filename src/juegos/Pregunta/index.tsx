import type { PropsJuego } from '../../tipos';
import { Enunciado, EntradaRespuesta, Opciones } from '../comun';

type Config = { enunciado: string; placeholder?: string; opciones?: string[] };

export default function Pregunta({ config, enviarRespuesta }: PropsJuego<Config>) {
  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      {config.opciones?.length ? (
        <Opciones opciones={config.opciones} enviar={enviarRespuesta} />
      ) : (
        <EntradaRespuesta placeholder={config.placeholder} enviar={enviarRespuesta} />
      )}
    </div>
  );
}
