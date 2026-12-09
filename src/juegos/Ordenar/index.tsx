import { useRef, useState, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Aviso, barajar, Enunciado, useEnvio } from '../comun';
import estilos from './Ordenar.module.css';

export type ItemOrden = string | { texto: string; sprite?: string; detalle?: string };
export type ConfigOrdenar = { enunciado: string; items: ItemOrden[] };

const texto = (i: ItemOrden) => (typeof i === 'string' ? i : i.texto);

type Props = PropsJuego<ConfigOrdenar> & { variante?: 'lista' | 'cronologia' };

/** Arrastra con el dedo (o usa las flechas) y prueba el orden. */
export default function Ordenar({ config, enviarRespuesta, variante = 'lista' }: Props) {
  const [orden, setOrden] = useState<ItemOrden[]>(() => barajar(config.items));
  const [arrastrando, setArrastrando] = useState<number | null>(null);
  const lista = useRef<HTMLOListElement>(null);
  const { enviando, aviso, sacudida, enviar } = useEnvio();

  function mover(desde: number, hasta: number) {
    if (hasta < 0 || hasta >= orden.length || desde === hasta) return;
    tocar('paso');
    setOrden((o) => {
      const n = [...o];
      const [x] = n.splice(desde, 1);
      n.splice(hasta, 0, x);
      return n;
    });
  }

  function alBajar(e: PointerEvent<HTMLElement>, i: number) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setArrastrando(i);
  }

  function alMover(e: PointerEvent<HTMLElement>) {
    if (arrastrando === null || !lista.current) return;
    const hijos = [...lista.current.children] as HTMLElement[];
    let destino = 0;
    hijos.forEach((h, j) => {
      if (j === arrastrando) return;
      const r = h.getBoundingClientRect();
      if (e.clientY > r.top + r.height / 2) destino++;
    });
    if (destino !== arrastrando) {
      mover(arrastrando, destino);
      setArrastrando(destino);
    }
  }

  function alSoltar() {
    setArrastrando(null);
  }

  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      <ol
        ref={lista}
        key={sacudida}
        className={`${estilos.lista} ${estilos[variante]} ${sacudida ? 'temblar' : ''}`}
      >
        {orden.map((item, i) => (
          <li
            key={texto(item)}
            className={`${estilos.item} ${arrastrando === i ? estilos.arrastrando : ''}`}
          >
            <span
              className={estilos.asa}
              onPointerDown={(e) => alBajar(e, i)}
              onPointerMove={alMover}
              onPointerUp={alSoltar}
              onPointerCancel={alSoltar}
            >
              <span className={estilos.numero}>{variante === 'cronologia' ? `${i + 1}º` : i + 1}</span>
              {typeof item !== 'string' && item.sprite && <Sprite dibujo={item.sprite} className={estilos.sprite} />}
              <span className={estilos.texto}>
                {texto(item)}
                {typeof item !== 'string' && item.detalle && <small>{item.detalle}</small>}
              </span>
              <span className={estilos.agarre} aria-hidden="true" />
            </span>
            <span className={estilos.flechas}>
              <button type="button" onClick={() => mover(i, i - 1)} disabled={i === 0} aria-label={`Subir ${texto(item)}`}>
                ▲
              </button>
              <button
                type="button"
                onClick={() => mover(i, i + 1)}
                disabled={i === orden.length - 1}
                aria-label={`Bajar ${texto(item)}`}
              >
                ▼
              </button>
            </span>
          </li>
        ))}
      </ol>
      <BotonPixel ancho disabled={enviando} sonido={false} onClick={() => enviar(() => enviarRespuesta(orden.map(texto).join('|')))}>
        Probar este orden
      </BotonPixel>
      <Aviso texto={aviso} />
    </div>
  );
}
