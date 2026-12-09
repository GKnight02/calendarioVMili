import type { Dibujo } from '../paleta';
import { cajaAbierta, cajaCerrada, candado } from './caja';
import { iconoGirasol } from './girasol';
import { buho, gota, luna, sonidoNo, sonidoSi } from './iconos';
import {
  bombon,
  chocolate,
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
};

export function spritePorNombre(nombre: string): Dibujo {
  return SPRITES[nombre] ?? SPRITES.regalo;
}
