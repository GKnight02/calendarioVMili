import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { Girasol } from '../componentes/Girasol/Girasol';
import { TarjetaVale } from '../componentes/TarjetaVale/TarjetaVale';
import { MediaPremio } from '../componentes/MediaPremio/MediaPremio';
import Carta, { type ConfigCarta } from '../juegos/Carta';
import type { PropsJuego, Vale } from '../tipos';
import estilos from './Final.module.css';

type Props = PropsJuego<ConfigCarta> & {
  vale: Vale | null;
  nuevo: boolean;
  yaLeida: boolean;
  onVales?: () => void;
};

/** Día 25: el girasol en flor al lado de la carta larga. */
export function Final({ vale, nuevo, yaLeida, onVales, ...juego }: Props) {
  return (
    <div className={estilos.final}>
      <div className={estilos.girasol}>
        <Girasol completados={vale ? 25 : 24} conProgreso={false} />
      </div>
      <div className={estilos.carta}>
        <Carta {...juego} yaLeida={yaLeida || !!vale} />
        {vale && (
          <div className={`${estilos.premio} aparecer`}>
            {vale.media_premio && <MediaPremio src={vale.media_premio} />}
            <TarjetaVale vale={vale} nueva={nuevo} />
            {onVales && (
              <BotonPixel icono="vale" onClick={onVales}>
                Ver mis vales
              </BotonPixel>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
