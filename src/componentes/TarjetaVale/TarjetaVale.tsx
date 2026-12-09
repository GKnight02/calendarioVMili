import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Sprite } from '../../sprites/Sprite';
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
 * Cada vale tiene su propio modelo de papel, rotando por día.
 * Para cambiar o agregar uno: suma aquí su clase y su rótulo, y define la clase en el CSS.
 */
const MODELOS_VALE = [
  { clase: 'boleto', rotulo: 'Boleto' },
  { clase: 'postal', rotulo: 'Postal' },
  { clase: 'sobre', rotulo: 'Carta' },
  { clase: 'cupon', rotulo: 'Cupón' },
] as const;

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
  const modelo = MODELOS_VALE[(vale.dia - 1) % MODELOS_VALE.length];
  const [letras, completar] = useEscribir(mensaje, !!nueva && !compacta);
  const escribiendo = letras < mensaje.length;

  return (
    <article
      className={`${estilos.tarjeta} ${estilos[modelo.clase]} ${estilos[vale.estado]} ${nueva ? estilos.nueva : ''}`}
      style={{ '--inclinacion': `${((vale.dia * 7) % 5) - 2}deg` } as CSSProperties}
    >
      <div className={estilos.talon}>
        <span className={estilos.marcoSprite}>
          <Sprite dibujo={vale.premio_sprite} titulo={vale.premio} className={estilos.sprite} />
        </span>
        <span className={estilos.dia}>Día {vale.dia}</span>
      </div>

      <div className={estilos.cuerpo}>
        <p className={estilos.rotulo}>
          <span>{modelo.rotulo}</span>
          <span className={estilos.numero} aria-hidden="true">
            N.º {String(vale.dia).padStart(2, '0')}
          </span>
        </p>
        <h3 className={estilos.premio}>{vale.premio}</h3>

        {!compacta && (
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
            <Sprite dibujo="corazon" escala={1} className={estilos.firma} />
          </figure>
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
