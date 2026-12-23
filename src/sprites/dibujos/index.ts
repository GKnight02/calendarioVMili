import type { Dibujo } from '../paleta';
import { cajaAbierta, cajaCerrada, candado } from './caja';
import { iconoGirasol } from './girasol';
import { carne, lechuga, mantequilla, panBase, panTope, pizza, plato, queso, sarten, tomate, tortaCruda, tortaDorada, tortaLado, tortaQuemada } from './cocina';
import { bolaChocolate, bolaFresa, bolaMaracuya, bolaVainilla, cono, gorro } from './heladeria';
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
  margarita,
  lirio,
  clavel,
  nomeolvides,
  helado,
  taza,
  osito,
} from './premios';
import { llave } from './carta';
import { conejo, gato, pato, ositoDorado } from './peluches';
import { gallina, polluelo, polluelo_paso, polluelo_salto } from './granja';
import { boleto, claqueta, palomitas, refresco } from './cine';
import { casitaJardin, perroLunar } from './escenas';
import { arbolito, arbolitoB, baston, calcetin, campana, muneco, nieve, reno, trineo } from './navidad';
import { CUADROS_CABALLERO } from './caballero';
import { CUADROS_PASEO } from './paseo';
import { frasco, mariposa, toalla, vela, velaApagada } from './spa';
import { copa, cuchillo, jarra, mano, pan, salsero, servilleta } from './cena';
import { balonGas, hornoApagado, hornoEncendido, llama } from './polleria';
import { brillito, burbuja, caballeroEspalda, caraRisa, caraRubor, corazonMini, gotita, marcasRisa, nubecita, princesaEspalda, ruborEspalda } from './banca';
import { lapiz, perroDespierto, perroDormido, perroInquieto, refriAbierta, refriCerrada } from './medianoche';
import { iconoIngrediente } from '../../juegos/Pizzeria/pizza';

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
  margarita,
  lirio,
  clavel,
  nomeolvides,
  helado,
  taza,
  osito,
  // carta (día 25)
  llave,
  // peluchera (día 14)
  conejo,
  gato,
  pato,
  osito_dorado: ositoDorado,
  // escenas 32x32 (rompecabezas y diferencias)
  // heladería (día 11)
  cono,
  gorro,
  bola_fresa: bolaFresa,
  bola_vainilla: bolaVainilla,
  bola_chocolate: bolaChocolate,
  bola_maracuya: bolaMaracuya,
  // cocina (días 12 y 20)
  sarten,
  torta_cruda: tortaCruda,
  torta_dorada: tortaDorada,
  torta_quemada: tortaQuemada,
  torta_lado: tortaLado,
  plato,
  pizza,
  mantequilla,
  capa_pan_base: panBase,
  capa_pan_tope: panTope,
  capa_carne: carne,
  capa_queso: queso,
  capa_tomate: tomate,
  capa_lechuga: lechuga,
  // dulcería del cine (día 16)
  palomitas,
  refresco,
  boleto,
  claqueta,
  // granja (día 9)
  polluelo,
  polluelo_paso,
  polluelo_salto,
  gallina,
  // pizzería (día 13)
  ing_pepperoni: iconoIngrediente('pepperoni'),
  ing_hongo: iconoIngrediente('hongo'),
  ing_albahaca: iconoIngrediente('albahaca'),
  // caballero G (todas sus poses)
  ...CUADROS_CABALLERO,
  caballero: CUADROS_CABALLERO.caballero_a,
  // la pareja caminando (diorama de la carta)
  ...CUADROS_PASEO,
  perro_lunar: perroLunar,
  // la pareja de la banca del parque (recuerdos del día 25)
  caballero_espalda: caballeroEspalda,
  princesa_espalda: princesaEspalda,
  burbuja_dialogo: burbuja,
  marcas_risa: marcasRisa,
  corazon_mini: corazonMini,
  nubecita,
  cara_risa: caraRisa,
  cara_rubor: caraRubor,
  rubor_espalda: ruborEspalda,
  gotita,
  brillito,
  // escapada a la cocina (día 18)
  perro_dormido: perroDormido,
  perro_inquieto: perroInquieto,
  perro_despierto: perroDespierto,
  refri: refriCerrada,
  refri_abierta: refriAbierta,
  // crucigrama (día 15)
  lapiz,
  balon_gas: balonGas,
  horno: hornoApagado,
  horno_encendido: hornoEncendido,
  llama,
  vela,
  vela_apagada: velaApagada,
  toalla,
  frasco,
  mariposa,
  // la cena de cinco tiempos (día 24)
  pan,
  copa,
  jarra,
  servilleta,
  cuchillo,
  salsero,
  mano,
  casita_jardin: casitaJardin,
  // adornos navideños del estante
  arbolito,
  arbolito_b: arbolitoB,
  reno,
  trineo,
  muneco,
  calcetin,
  baston,
  campana,
  nieve,
};

export function spritePorNombre(nombre: string): Dibujo {
  return SPRITES[nombre] ?? SPRITES.regalo;
}
