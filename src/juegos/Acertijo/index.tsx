import { useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { Dialogo } from '../../componentes/Dialogo/Dialogo';
import { EntradaRespuesta } from '../comun';
import estilos from './Acertijo.module.css';

type Config = { acertijo: string; personaje?: string; nombre?: string; placeholder?: string };

/** Un personaje cuenta el acertijo letra por letra; luego aparece el campo. */
export default function Acertijo({ config, enviarRespuesta }: PropsJuego<Config>) {
  const [leido, setLeido] = useState(false);
  return (
    <div className={estilos.acertijo}>
      <Dialogo
        texto={config.acertijo}
        personaje={config.personaje ?? 'buho'}
        nombre={config.nombre ?? 'Búho sabio'}
        velocidad={32}
        onTerminar={() => setLeido(true)}
      />
      <div className={leido ? estilos.visible : estilos.oculto}>
        <EntradaRespuesta placeholder={config.placeholder} enviar={enviarRespuesta} />
      </div>
    </div>
  );
}
