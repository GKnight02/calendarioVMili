import { Sprite } from '../../sprites/Sprite';
import { useSonido } from '../../hooks/useSonido';
import estilos from './BotonSonido.module.css';

/** Siempre visible arriba a la derecha. */
export function BotonSonido() {
  const { silenciado, alternar } = useSonido();
  return (
    <button
      type="button"
      className={estilos.boton}
      onClick={alternar}
      aria-pressed={silenciado}
      aria-label={silenciado ? 'Activar sonido' : 'Silenciar sonido'}
      title={silenciado ? 'Activar sonido' : 'Silenciar sonido'}
    >
      <Sprite dibujo={silenciado ? 'sonidoNo' : 'sonidoSi'} />
    </button>
  );
}
