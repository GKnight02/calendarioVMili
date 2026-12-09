import { pendiente, rutaMedia } from '../../juegos/comun';
import estilos from './MediaPremio.module.css';

type Props = { src: string };

/** Video, audio o foto que llega solo con el vale ganado, en un marco de tele vieja. */
export function MediaPremio({ src }: Props) {
  if (pendiente(src)) {
    return <p className={estilos.todo}>TODO: agrega el archivo del premio ({src}) en public/media.</p>;
  }
  const ruta = rutaMedia(src);
  const tipo = /\.(mp4|webm|mov)$/i.test(src) ? 'video' : /\.(mp3|ogg|wav|m4a)$/i.test(src) ? 'audio' : 'foto';
  return (
    <figure className={`${estilos.marco} ${estilos[tipo]} aparecer`}>
      {tipo === 'video' && <video src={ruta} controls playsInline preload="metadata" className={estilos.contenido} />}
      {tipo === 'audio' && <audio src={ruta} controls preload="metadata" className={estilos.audio} />}
      {tipo === 'foto' && <img src={ruta} alt="Tu premio" className={estilos.contenido} />}
      <figcaption className={estilos.leyenda}>
        <span className={estilos.luz} aria-hidden="true" />
        {tipo === 'video' ? 'Un video para ti' : tipo === 'audio' ? 'Escúchalo' : 'Para ti'}
      </figcaption>
    </figure>
  );
}
