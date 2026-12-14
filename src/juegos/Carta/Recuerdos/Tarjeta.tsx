import { TARJETA_CANCION as T } from './fotos';
import estilos from './Tarjeta.module.css';

/** Nombre de la canción y de quien la canta: entra por la esquina al empezar y se esconde sola. */
export function Tarjeta({ ms }: { ms: number }) {
  if (ms < T.desde || ms >= T.hasta + 700) return null;
  return (
    <aside className={`${estilos.tarjeta} ${ms >= T.hasta ? estilos.sale : ''}`} aria-label={`Suena ${T.titulo}, de ${T.artista}`}>
      <span className={estilos.barras} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className={estilos.textos}>
        <span className={estilos.etiqueta}>Suena</span>
        <strong>{T.titulo}</strong>
        <span>{T.artista}</span>
      </span>
    </aside>
  );
}
