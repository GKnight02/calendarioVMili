import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Sprite } from '../../sprites/Sprite';
import { Caballero } from '../Caballero/Caballero';
import type { Vale } from '../../tipos';
import estilos from './TarjetaVale.module.css';

type Props = {
  vale: Pick<Vale, 'dia' | 'premio' | 'premio_sprite' | 'mensaje' | 'estado'>;
  /** Oculta el mensaje (lista compacta). */
  compacta?: boolean;
  /** Animación de entrada al ganarlo: la tarjeta llega y la nota se escribe sola. */
  nueva?: boolean;
  children?: ReactNode;
};

/**
 * Cada día tiene su propio vale: una forma de papel (modelo), una paleta, una textura,
 * un adorno y un rótulo. Ningún par de días repite la combinación.
 * Para cambiar uno: edita su fila. Para un modelo o textura nuevos, defínelos también en el CSS.
 */
type Modelo = 'boleto' | 'postal' | 'sobre' | 'cupon' | 'pergamino' | 'polaroid';
type Textura = 'ninguna' | 'puntos' | 'cuadros' | 'rayas' | 'diagonal' | 'olas' | 'ladrillos' | 'estrellas' | 'cruces';

type Diseno = {
  modelo: Modelo;
  rotulo: string;
  papel: string;
  talon: string;
  acento: string;
  cinta: string;
  textura: Textura;
  adorno: string;
};

const mezcla = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, var(--hueso))`;
const HUESO = 'var(--hueso)';
const CREMA = 'var(--crema)';

export const DISENOS_VALE: Diseno[] = [
  { modelo: 'boleto', rotulo: 'Boleto dulce', papel: HUESO, talon: 'var(--fresa)', acento: 'var(--fresa)', cinta: 'var(--girasol)', textura: 'puntos', adorno: 'bombon' },
  { modelo: 'postal', rotulo: 'Postal de cocina', papel: CREMA, talon: HUESO, acento: 'var(--azul)', cinta: 'var(--fresa)', textura: 'cuadros', adorno: 'crema_volteada' },
  { modelo: 'cupon', rotulo: 'Cupón chocolatero', papel: CREMA, talon: 'var(--madera)', acento: 'var(--madera)', cinta: 'var(--girasol)', textura: 'rayas', adorno: 'chocolate' },
  { modelo: 'polaroid', rotulo: 'Instantánea', papel: HUESO, talon: mezcla('var(--fresa)', 30), acento: 'var(--fresa)', cinta: 'var(--azul-claro)', textura: 'ninguna', adorno: 'corazon' },
  { modelo: 'sobre', rotulo: 'Carta con ritmo', papel: mezcla('var(--azul-claro)', 35), talon: CREMA, acento: 'var(--azul)', cinta: 'var(--fresa)', textura: 'cruces', adorno: 'nota' },
  { modelo: 'pergamino', rotulo: 'Pergamino del desayuno', papel: CREMA, talon: 'var(--caramelo)', acento: 'var(--girasol-oscuro)', cinta: 'var(--azul-claro)', textura: 'ninguna', adorno: 'taza' },
  { modelo: 'boleto', rotulo: 'Boleto de florería', papel: mezcla('var(--hoja)', 18), talon: 'var(--hoja)', acento: 'var(--hoja)', cinta: 'var(--fresa)', textura: 'diagonal', adorno: 'tulipan' },
  { modelo: 'postal', rotulo: 'Postal del perrito', papel: mezcla('var(--azul-claro)', 40), talon: HUESO, acento: 'var(--azul)', cinta: 'var(--girasol)', textura: 'puntos', adorno: 'estrella' },
  { modelo: 'cupon', rotulo: 'Cupón de granja', papel: mezcla('var(--girasol)', 35), talon: 'var(--girasol)', acento: 'var(--girasol-oscuro)', cinta: 'var(--hoja)', textura: 'cuadros', adorno: 'polluelo' },
  { modelo: 'polaroid', rotulo: 'Foto de dulces', papel: mezcla('var(--fresa)', 25), talon: HUESO, acento: 'var(--fresa)', cinta: 'var(--girasol)', textura: 'olas', adorno: 'gomitas' },
  { modelo: 'sobre', rotulo: 'Sobre helado', papel: mezcla('var(--azul-claro)', 30), talon: HUESO, acento: 'var(--azul)', cinta: 'var(--fresa)', textura: 'puntos', adorno: 'helado' },
  { modelo: 'pergamino', rotulo: 'Receta de domingo', papel: HUESO, talon: 'var(--girasol)', acento: 'var(--girasol-oscuro)', cinta: 'var(--fresa)', textura: 'rayas', adorno: 'crepe' },
  { modelo: 'boleto', rotulo: 'Boleto a la pizzería', papel: HUESO, talon: 'var(--fresa)', acento: 'var(--fresa)', cinta: 'var(--hoja)', textura: 'cuadros', adorno: 'pizza' },
  { modelo: 'cupon', rotulo: 'Cupón verdadero', papel: HUESO, talon: 'var(--azul)', acento: 'var(--azul)', cinta: 'var(--girasol)', textura: 'diagonal', adorno: 'estrella' },
  { modelo: 'postal', rotulo: 'Postal del jardín', papel: mezcla('var(--hoja)', 22), talon: HUESO, acento: 'var(--hoja)', cinta: 'var(--fresa)', textura: 'olas', adorno: 'girasoles' },
  { modelo: 'polaroid', rotulo: 'Entrada de cine', papel: CREMA, talon: 'var(--azul-noche)', acento: 'var(--fresa)', cinta: 'var(--girasol)', textura: 'rayas', adorno: 'pelicula' },
  { modelo: 'sobre', rotulo: 'Mensaje secreto', papel: mezcla('var(--azul-claro)', 45), talon: 'var(--azul-noche)', acento: 'var(--azul)', cinta: 'var(--girasol)', textura: 'ninguna', adorno: 'candado' },
  { modelo: 'pergamino', rotulo: 'Antojo nocturno', papel: CREMA, talon: 'var(--azul-noche)', acento: 'var(--girasol-oscuro)', cinta: 'var(--azul-claro)', textura: 'estrellas', adorno: 'luna' },
  { modelo: 'boleto', rotulo: 'Rasca y gana', papel: mezcla('var(--girasol)', 30), talon: 'var(--azul)', acento: 'var(--fresa)', cinta: 'var(--azul-claro)', textura: 'diagonal', adorno: 'vale' },
  { modelo: 'cupon', rotulo: 'Cupón hamburguesero', papel: HUESO, talon: 'var(--caramelo)', acento: 'var(--fresa)', cinta: 'var(--girasol)', textura: 'puntos', adorno: 'hamburguesa' },
  { modelo: 'postal', rotulo: 'Postal de feria', papel: HUESO, talon: 'var(--fresa)', acento: 'var(--azul)', cinta: 'var(--girasol)', textura: 'cuadros', adorno: 'ruleta' },
  { modelo: 'polaroid', rotulo: 'Mapa del tesoro', papel: CREMA, talon: 'var(--caramelo)', acento: 'var(--madera)', cinta: 'var(--hoja)', textura: 'ladrillos', adorno: 'mapa' },
  { modelo: 'sobre', rotulo: 'Sobre del detective', papel: CREMA, talon: 'var(--madera)', acento: 'var(--madera)', cinta: 'var(--azul-claro)', textura: 'rayas', adorno: 'camara' },
  { modelo: 'pergamino', rotulo: 'Cielo de estrellas', papel: mezcla('var(--azul-claro)', 35), talon: 'var(--azul-noche)', acento: 'var(--girasol-oscuro)', cinta: 'var(--girasol)', textura: 'estrellas', adorno: 'estrella' },
  { modelo: 'pergamino', rotulo: 'Decreto real', papel: mezcla('var(--girasol)', 28), talon: 'var(--girasol)', acento: 'var(--fresa)', cinta: 'var(--fresa)', textura: 'cruces', adorno: 'regalo' },
];

/** El diseño de un día (si el día no existe, rota entre los que hay). */
export const disenoDe = (dia: number): Diseno => DISENOS_VALE[(Math.max(1, dia) - 1) % DISENOS_VALE.length];

const SELLOS: Record<Vale['estado'], string> = {
  disponible: 'Listo para canjear',
  pedido: 'Pedido',
  canjeado: 'Canjeado',
};

function sinMovimiento() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Devuelve cuántas letras mostrar: todas de golpe, o una por una si `activo`. */
function useEscribir(texto: string, activo: boolean) {
  const [letras, setLetras] = useState(() => (activo && !sinMovimiento() ? 0 : texto.length));

  useEffect(() => {
    if (!activo || sinMovimiento()) {
      setLetras(texto.length);
      return;
    }
    setLetras(0);
    let intervalo = 0;
    // espera a que la tarjeta termine de llegar
    const inicio = window.setTimeout(() => {
      intervalo = window.setInterval(() => {
        setLetras((n) => {
          if (n >= texto.length) {
            window.clearInterval(intervalo);
            return n;
          }
          return n + 1;
        });
      }, 32);
    }, 950);
    return () => {
      window.clearTimeout(inicio);
      window.clearInterval(intervalo);
    };
  }, [texto, activo]);

  return [letras, () => setLetras(texto.length)] as const;
}

/** Vale de papel: el premio, su modelo según el día y una notita con el mensaje. */
export function TarjetaVale({ vale, compacta, nueva, children }: Props) {
  const mensaje = vale.mensaje?.trim() || 'TODO: tu mensaje';
  const esTodo = mensaje.startsWith('TODO');
  const diseno = disenoDe(vale.dia);
  const [letras, completar] = useEscribir(mensaje, !!nueva && !compacta);
  const escribiendo = letras < mensaje.length;

  return (
    <article
      className={`${estilos.tarjeta} ${estilos[diseno.modelo]} ${estilos[`t_${diseno.textura}`]} ${estilos[vale.estado]} ${nueva ? estilos.nueva : ''}`}
      style={
        {
          '--inclinacion': `${((vale.dia * 7) % 5) - 2}deg`,
          '--papel': diseno.papel,
          '--talon': diseno.talon,
          '--acento': diseno.acento,
          '--cinta': diseno.cinta,
        } as CSSProperties
      }
    >
      <div className={estilos.talon}>
        <span className={estilos.marcoSprite}>
          <Sprite dibujo={vale.premio_sprite} titulo={vale.premio} className={estilos.sprite} />
        </span>
        <span className={estilos.dia}>Día {vale.dia}</span>
      </div>

      <div className={estilos.cuerpo}>
        <p className={estilos.rotulo}>
          <span className={estilos.titulillo}>
            <Sprite dibujo={diseno.adorno} escala={1} className={estilos.adorno} />
            {diseno.rotulo}
          </span>
          <span className={estilos.numero} aria-hidden="true">
            N.º {String(vale.dia).padStart(2, '0')}
          </span>
        </p>
        <h3 className={estilos.premio}>{vale.premio}</h3>

        {!compacta && (
          <div className={estilos.dedicatoria}>
            <Caballero guion={nueva ? 'entrada' : 'reposo'} escala={2} interactivo className={estilos.caballero} />
            <figure className={`${estilos.nota} ${esTodo ? estilos.todo : ''}`} onClick={completar}>
              <span className={estilos.cinta} aria-hidden="true" />
              <blockquote className={estilos.texto}>
                <span className={estilos.oculto}>{mensaje}</span>
                <span aria-hidden="true">
                  {mensaje.slice(0, letras)}
                  {escribiendo && <span className={estilos.cursor} />}
                  <span className={estilos.resto}>{mensaje.slice(letras)}</span>
                </span>
              </blockquote>
              <figcaption className={estilos.dedicado}>— Caballero G</figcaption>
              <Sprite dibujo="corazon" escala={1} className={estilos.firma} />
            </figure>
          </div>
        )}

        <div className={estilos.pie}>
          {vale.estado === 'disponible' && <span className={estilos.chip}>{SELLOS.disponible}</span>}
          {children}
        </div>
      </div>

      {vale.estado !== 'disponible' && (
        <span className={estilos.sello}>
          {SELLOS[vale.estado]}
        </span>
      )}
    </article>
  );
}
