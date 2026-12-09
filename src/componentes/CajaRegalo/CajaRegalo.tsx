import { useState, type CSSProperties } from 'react';
import { Sprite } from '../../sprites/Sprite';
import { recolorear } from '../../sprites/paleta';
import { abiertaDe, candado, COLORES_BLOQUEADA, COLORES_CAJA, DISENOS_REGALO, tapaDe } from '../../sprites/dibujos/caja';
import { tocar } from '../../hooks/useSonido';
import { fechaCorta, fechaLarga } from '../../api/cliente';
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

function sinMovimiento() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function CajaRegalo({ dia, manana, onAbrir, onBloqueada, diseno = 'clasica', compacta = false }: Props) {
  const [abriendo, setAbriendo] = useState(false);
  const [temblando, setTemblando] = useState(false);
  const colores = COLORES_CAJA[(dia.dia - 1) % COLORES_CAJA.length];
  const forma = DISENOS_REGALO[diseno] ?? DISENOS_REGALO.clasica;
  const cajaCerrada = forma.cerrada;
  const cajaTapa = tapaDe(forma);
  const cajaAbierta = abiertaDe(forma);

  const etiqueta =
    dia.estado === 'bloqueado' && !compacta ? (dia.abre === manana ? 'mañana' : fechaCorta(dia.abre)) : String(dia.dia);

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
            <Sprite dibujo={recolorear(cajaCerrada, COLORES_BLOQUEADA)} />
            <Sprite dibujo={candado} className={estilos.candado} />
          </>
        )}
        {dia.estado === 'disponible' && !abriendo && (
          <>
            <span className={estilos.halo} />
            <Sprite dibujo={recolorear(cajaCerrada, colores)} className={estilos.flota} />
            <span className={`${estilos.chispa} ${estilos.c1}`} />
            <span className={`${estilos.chispa} ${estilos.c2}`} />
            <span className={`${estilos.chispa} ${estilos.c3}`} />
          </>
        )}
        {dia.estado === 'disponible' && abriendo && (
          <>
            {/* el destello va detrás: la luz sale de adentro de la caja */}
            <span className={estilos.destello} />
            <Sprite dibujo={recolorear(cajaAbierta, colores)} />
            <Sprite dibujo={recolorear(cajaTapa, colores)} className={estilos.tapa} />
            {Array.from({ length: 8 }, (_, i) => (
              <span key={i} className={estilos.particula} style={{ '--ang': `${i * 45 + 22}deg` } as CSSProperties} />
            ))}
          </>
        )}
        {dia.estado === 'completado' && (
          <>
            {/* el premio va detrás del cuerpo: asoma desde adentro */}
            <Sprite dibujo={dia.premio_sprite ?? 'corazon'} className={estilos.premio} />
            <Sprite dibujo={recolorear(cajaAbierta, colores)} />
          </>
        )}
      </span>
      <span className={estilos.etiqueta} aria-hidden="true">
        {etiqueta}
      </span>
    </button>
  );
}
