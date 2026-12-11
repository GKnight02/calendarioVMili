import { useState, type CSSProperties } from 'react';
import { Sprite } from '../../sprites/Sprite';
import { candado, colorear, ESQUEMA_BLOQUEADO, ESQUEMAS, estiloDelDia, generarRegalo } from '../../sprites/dibujos/caja';
import { tocar } from '../../hooks/useSonido';
import { fechaLarga } from '../../api/cliente';
import type { DiaResumen } from '../../tipos';
import estilos from './CajaRegalo.module.css';

type Props = {
  dia: DiaResumen;
  manana: string;
  onAbrir: (n: number) => void;
  onBloqueada: (dia: DiaResumen) => void;
  /** Nombre de un diseño de DISENOS_REGALO (clasica, alta, chata...). */
  diseno?: string;
  /** Hueco angosto: la bloqueada muestra su número en vez de la fecha. */
  compacta?: boolean;
};

/** Letra de paleta → variable de color de la interfaz. */
const TINTAS: Record<string, string> = {
  R: 'var(--fresa)',
  Y: 'var(--girasol)',
  O: 'var(--girasol-oscuro)',
  H: 'var(--hoja)',
  B: 'var(--azul)',
  C: 'var(--azul-claro)',
  A: 'var(--azul-noche)',
  E: 'var(--crema)',
  W: 'var(--hueso)',
  K: 'var(--caramelo)',
  M: 'var(--madera)',
  N: 'var(--noche)',
};

function sinMovimiento() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function CajaRegalo({ dia, onAbrir, onBloqueada, diseno = 'clasica', compacta = false }: Props) {
  const [abriendo, setAbriendo] = useState(false);
  const [temblando, setTemblando] = useState(false);
  // cada día tiene su papel, adorno y cinta; la forma viene del estante
  const estilo = estiloDelDia(dia.dia);
  const forma = generarRegalo(diseno, estilo);
  const colores = ESQUEMAS[estilo.esquema];
  const cajaCerrada = colorear(forma.cerrada, colores);
  const cajaDormida = colorear(forma.cerrada, ESQUEMA_BLOQUEADO);
  const cajaTapa = colorear(forma.tapa, colores);
  const cajaAbierta = colorear(forma.abierta, colores);
  // el premio se ve por encima del borde delantero de la boca, nunca por delante de la caja
  const p = (n: number) => `calc(${n} * var(--escala) * 1px)`;
  const boca = forma.boca;
  const recorte = `polygon(${p(-16)} ${p(-40)}, ${p(32)} ${p(-40)}, ${p(32)} ${p(boca[boca.length - 1][1])}, ${[...boca].reverse().map(([x, y]) => `${p(x)} ${p(y)}`).join(', ')}, ${p(-16)} ${p(boca[0][1])})`;

  // siempre "Dic N": así ella se orienta por la fecha, esté la caja abierta o dormida
  const tipoRotulo = (['placa', 'banderin', 'colgante'] as const)[(dia.dia - 1) % 3];
  // la pestañita del mes lleva el color de la cinta de su regalo
  const cinta = dia.estado === 'bloqueado' ? 'B' : ESQUEMAS[estilo.esquema].f;

  const accesible =
    dia.estado === 'bloqueado'
      ? `Día ${dia.dia}, abre el ${fechaLarga(dia.abre)}`
      : dia.estado === 'disponible'
        ? `Día ${dia.dia}, listo para abrir`
        : `Día ${dia.dia}, completado`;

  function tocarCaja() {
    if (abriendo) return;
    if (dia.estado === 'bloqueado') {
      tocar('error');
      setTemblando(true);
      window.setTimeout(() => setTemblando(false), 380);
      onBloqueada(dia);
      return;
    }
    if (dia.estado === 'completado') {
      tocar('voltear');
      onAbrir(dia.dia);
      return;
    }
    tocar('abrir');
    if (sinMovimiento()) {
      onAbrir(dia.dia);
      return;
    }
    setAbriendo(true);
    window.setTimeout(() => onAbrir(dia.dia), 620);
  }

  return (
    <button
      type="button"
      className={`${estilos.caja} ${estilos[dia.estado]} ${abriendo ? estilos.abriendo : ''}`}
      style={{ '--retraso': `${(dia.dia % 7) * 130}ms`, '--i': dia.dia - 1, '--corte': forma.corte } as CSSProperties}
      onClick={tocarCaja}
      aria-label={accesible}
    >
      <span className={`${estilos.dibujo} ${temblando ? 'temblar' : ''}`}>
        {dia.estado === 'bloqueado' && (
          <>
            <Sprite dibujo={cajaDormida} />
            <Sprite dibujo={candado} className={estilos.candado} />
          </>
        )}
        {dia.estado === 'disponible' && !abriendo && (
          <>
            <span className={estilos.halo} />
            <Sprite dibujo={cajaCerrada} className={estilos.flota} />
            <span className={`${estilos.chispa} ${estilos.c1}`} />
            <span className={`${estilos.chispa} ${estilos.c2}`} />
            <span className={`${estilos.chispa} ${estilos.c3}`} />
          </>
        )}
        {dia.estado === 'disponible' && abriendo && (
          <>
            {/* el destello va detrás: la luz sale de adentro de la caja */}
            <span className={estilos.destello} />
            <Sprite dibujo={cajaAbierta} />
            <Sprite dibujo={cajaTapa} className={estilos.tapa} />
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} className={estilos.particula} style={{ '--ang': `${i * 45 + 22}deg` } as CSSProperties} />
            ))}
          </>
        )}
        {dia.estado === 'completado' && (
          <>
            <Sprite dibujo={cajaAbierta} />
            {/* el premio asoma desde adentro: el marco lo corta justo en el borde delantero de la boca */}
            <span className={estilos.marco} style={{ clipPath: recorte }}>
              <Sprite dibujo={dia.premio_sprite ?? 'corazon'} className={estilos.premio} />
            </span>
          </>
        )}
      </span>
      <span
        className={`${estilos.rotulo} ${estilos[tipoRotulo]} ${compacta ? estilos.mini : ''}`}
        style={{ '--acento': TINTAS[cinta], '--sobre': 'YEWC'.includes(cinta) ? 'var(--noche)' : 'var(--hueso)' } as CSSProperties}
        aria-hidden="true"
      >
        <span className={estilos.etiqueta}>
          <span className={estilos.mes}>Dic</span>
          <span className={estilos.num}>{dia.dia}</span>
          {dia.estado === 'completado' && <span className={estilos.visto} />}
        </span>
      </span>
    </button>
  );
}
