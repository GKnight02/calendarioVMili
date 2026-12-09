import type { PropsJuego } from '../../tipos';
import { Enunciado, EntradaRespuesta } from '../comun';
import estilos from './Emojis.module.css';

type Config = { enunciado: string; emojis: string; placeholder?: string };

/** Los emojis son el contenido del juego, no iconos de interfaz. */
export default function Emojis({ config, enviarRespuesta }: PropsJuego<Config>) {
  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      <p className={estilos.emojis} aria-label={`Emojis: ${config.emojis}`}>
        {[...config.emojis].map((e, i) => (
          <span key={i} style={{ animationDelay: `${i * 160}ms` }}>
            {e}
          </span>
        ))}
      </p>
      <EntradaRespuesta placeholder={config.placeholder ?? 'nombre de la peli'} enviar={enviarRespuesta} />
    </div>
  );
}
