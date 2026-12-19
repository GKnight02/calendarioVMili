import type { CSSProperties } from 'react';
import type { FotoRecuerdo } from './fotos';
import estilos from './Recuerdos.module.css';

/** Proporciones de los marcadores, para probar con fotos de distintas formas. */
const PROPORCIONES = ['4 / 3', '3 / 4', '1 / 1', '16 / 9', '3 / 2', '4 / 5'];

export function Imagen({ foto, className }: { foto: FotoRecuerdo; className?: string }) {
  if (!foto.src) {
    return (
      <span className={`${estilos.marcador} ${className ?? ''}`} style={{ '--n': foto.id % 4, '--ar': PROPORCIONES[foto.id % PROPORCIONES.length] } as CSSProperties}>
        {foto.texto}
      </span>
    );
  }
  return <img className={`${estilos.real} ${className ?? ''}`} src={foto.src} alt={foto.texto ?? ''} draggable={false} decoding="async" />;
}
