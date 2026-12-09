import type { Dibujo } from '../paleta';
import { cajaAbierta, cajaCerrada, candado } from './caja';
import { iconoGirasol } from './girasol';
import { buho, gota, luna, sonidoNo, sonidoSi } from './iconos';
import {
  bombon,
  camara,
  carta,
  cena,
  chocolate,
  cremaVolteada,
  ferrero,
  girasoles,
  mapa,
  microfono,
  papaya,
  pelicula,
  postre,
  ruleta,
  corazon,
  crepe,
  estrella,
  gomitas,
  hamburguesa,
  jugo,
  nota,
  pollo,
  rosa,
  sobre,
  tulipan,
  vale,
} from './premios';

/** Sprites por nombre: así premio_sprite y las configs los piden como texto. */
export const SPRITES: Record<string, Dibujo> = {
  regalo: cajaCerrada,
  cajaAbierta,
  candado,
  girasol: iconoGirasol(),
  corazon,
  estrella,
  chocolate,
  bombon,
  gomitas,
  hamburguesa,
  pollo,
  crepe,
  jugo,
  vale,
  tulipan,
  rosa,
  nota,
  sobre,
  buho,
  gota,
  luna,
  sonidoSi,
  sonidoNo,
  // contenido real (docs/CONTENIDO.md)
  crema_volteada: cremaVolteada,
  girasoles,
  microfono,
  jugo_fresa: jugo,
  mapa,
  carta,
  ferrero,
  pelicula,
  camara,
  ruleta,
  postre,
  cena,
  papaya,
};

export function spritePorNombre(nombre: string): Dibujo {
  return SPRITES[nombre] ?? SPRITES.regalo;
}
