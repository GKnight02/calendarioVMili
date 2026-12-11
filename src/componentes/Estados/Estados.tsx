import { Sprite } from '../../sprites/Sprite';
import { cajaBloqueada } from '../../sprites/dibujos/caja';
import { BotonPixel } from '../BotonPixel/BotonPixel';
import estilos from './Estados.module.css';

export function Cargando({ texto = 'Cargando' }: { texto?: string }) {
  return (
    <div className={estilos.cargando} role="status">
      <span className={estilos.puntos} aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span>{texto}</span>
    </div>
  );
}

export function ErrorPixel({ mensaje, onReintentar }: { mensaje: string; onReintentar?: () => void }) {
  return (
    <div className={estilos.error} role="alert">
      <Sprite dibujo={cajaBloqueada} className="temblar" />
      <p>{mensaje}</p>
      {onReintentar && (
        <BotonPixel variante="secundario" onClick={onReintentar}>
          Reintentar
        </BotonPixel>
      )}
    </div>
  );
}
