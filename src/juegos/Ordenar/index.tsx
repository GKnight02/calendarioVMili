import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Cabina } from '../Cabina/Cabina';
import { Aviso, barajar, pendiente, rutaMedia, useEnvio } from '../comun';
import estilos from './Ordenar.module.css';

/** Con imagen (fotos de la cronología), el texto no se muestra: es solo la clave de la respuesta. */
export type ItemOrden = string | { texto: string; sprite?: string; detalle?: string; imagen?: string };
export type ConfigOrdenar = { enunciado: string; items: ItemOrden[]; arriba?: string; abajo?: string };

const texto = (i: ItemOrden) => (typeof i === 'string' ? i : i.texto);

type Props = PropsJuego<ConfigOrdenar> & { variante?: 'lista' | 'cronologia' };

type Agarre = { clave: string; dentro: number; y: number };

/** Arrastra con el dedo (o usa las flechas) y prueba el orden. */
export default function Ordenar({ config, enviarRespuesta, dia, variante = 'lista' }: Props) {
  const items = config.items ?? [];
  const [orden, setOrden] = useState<ItemOrden[]>(() => {
    let o = barajar(items);
    for (let k = 0; k < 8 && items.length > 1 && o.every((x, i) => x === items[i]); k++) o = barajar(items);
    return o;
  });
  const [agarre, setAgarre] = useState<Agarre | null>(null);
  const [resuelto, setResuelto] = useState(false);
  const lista = useRef<HTMLOListElement>(null);
  const nodos = useRef(new Map<string, HTMLLIElement>());
  const posiciones = useRef(new Map<string, number>());
  const { enviando, aviso, sacudida, enviar } = useEnvio();
  const cronologia = variante === 'cronologia';

  // FLIP: cada tarjeta que cambió de lugar se desliza desde donde estaba.
  useLayoutEffect(() => {
    nodos.current.forEach((el, clave) => {
      const nueva = el.offsetTop;
      const vieja = posiciones.current.get(clave);
      posiciones.current.set(clave, nueva);
      if (agarre?.clave === clave) {
        el.style.transform = transformeAgarre(agarre, el, lista.current);
        return;
      }
      if (vieja === undefined || vieja === nueva) return;
      el.style.transition = 'none';
      el.style.transform = `translateY(${vieja - nueva}px)`;
      void el.offsetHeight;
      el.style.transition = '';
      el.style.transform = '';
    });
  }, [orden, agarre]);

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

  function alBajar(e: PointerEvent<HTMLElement>, clave: string) {
    if (e.button !== 0 || resuelto) return;
    const el = nodos.current.get(clave);
    const r = el?.getBoundingClientRect();
    if (!el || !r) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    tocar('salto');
    setAgarre({ clave, dentro: e.clientY - r.top, y: e.clientY });
  }

  function alMover(e: PointerEvent<HTMLElement>) {
    if (!agarre || !lista.current) return;
    const nuevo = { ...agarre, y: e.clientY };
    const el = nodos.current.get(agarre.clave);
    if (el) el.style.transform = transformeAgarre(nuevo, el, lista.current);
    // ¿Cruzó la mitad de otra tarjeta?
    const centro = e.clientY - agarre.dentro + (el?.offsetHeight ?? 0) / 2 - lista.current.getBoundingClientRect().top;
    const desde = orden.findIndex((i) => texto(i) === agarre.clave);
    let destino = 0;
    orden.forEach((item, j) => {
      if (j === desde) return;
      const otro = nodos.current.get(texto(item));
      if (otro && centro > otro.offsetTop + otro.offsetHeight / 2) destino++;
    });
    if (destino !== desde) mover(desde, destino);
    setAgarre(nuevo);
  }

  function alSoltar() {
    if (!agarre) return;
    const el = nodos.current.get(agarre.clave);
    if (el) el.style.transform = '';
    tocar('voltear');
    setAgarre(null);
  }

  async function probar() {
    const r = await enviar(() => enviarRespuesta(orden.map(texto).join('|')));
    if (r?.correcto) {
      setResuelto(true);
      tocar('combo');
    }
  }

  const medalla = (i: number) => (i === 0 ? estilos.oro : i === 1 ? estilos.plata : i === 2 ? estilos.bronce : '');

  return (
    <Cabina
      tema={cronologia ? 'linea' : 'podio'}
      nombre={cronologia ? 'Cronología' : 'Ordenar'}
      icono={cronologia ? 'sobre' : 'estrella'}
      dia={dia}
      como={
        cronologia
          ? 'Arrastra cada recuerdo a su lugar, del primero al último.'
          : 'Mantén presionada una tarjeta y arrástrala a su puesto.'
      }
      enunciado={config.enunciado}
      sacudida={sacudida}
    >
      {!cronologia && <p className={estilos.extremo}>{config.arriba ?? 'Más'}</p>}
      {cronologia && (
        <p className={estilos.extremo}>
          <Sprite dibujo="corazon" className={estilos.iconoExtremo} /> {config.arriba ?? 'Primero'}
        </p>
      )}
      <ol
        ref={lista}
        className={`${estilos.lista} ${estilos[variante]} ${resuelto ? estilos.resuelto : ''}`}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
      >
        {orden.map((item, i) => {
          const clave = texto(item);
          const sprite = typeof item !== 'string' ? item.sprite : undefined;
          const detalle = typeof item !== 'string' ? item.detalle : undefined;
          const imagen = typeof item !== 'string' ? item.imagen : undefined;
          return (
            <li
              key={clave}
              ref={(el) => {
                if (el) nodos.current.set(clave, el);
                else nodos.current.delete(clave);
              }}
              className={`${estilos.item} ${agarre?.clave === clave ? estilos.arrastrando : ''} ${medalla(i)}`}
              style={{ '--i': i } as CSSProperties}
            >
              <span className={estilos.puesto} aria-hidden="true">
                {cronologia ? <span className={estilos.bandera}>{i + 1}</span> : <span className={estilos.medalla}>{i + 1}</span>}
              </span>
              <span className={estilos.tarjeta} onPointerDown={(e) => alBajar(e, clave)}>
                {sprite && <Sprite dibujo={sprite} className={estilos.sprite} />}
                {imagen ? (
                  pendiente(imagen) ? (
                    <span className={`${estilos.foto} ${estilos.fotoTodo}`}>TODO: foto {clave}</span>
                  ) : (
                    <img className={estilos.foto} src={rutaMedia(imagen)} alt={`Foto ${clave}`} draggable={false} />
                  )
                ) : (
                  <span className={estilos.texto}>
                    {clave}
                    {detalle && <small>{detalle}</small>}
                  </span>
                )}
                <span className={estilos.agarre} aria-hidden="true" />
              </span>
              <span className={estilos.flechas}>
                <button
                  type="button"
                  onClick={() => mover(i, i - 1)}
                  disabled={i === 0 || resuelto}
                  aria-label={`Subir ${clave}`}
                  className={estilos.subir}
                />
                <button
                  type="button"
                  onClick={() => mover(i, i + 1)}
                  disabled={i === orden.length - 1 || resuelto}
                  aria-label={`Bajar ${clave}`}
                  className={estilos.bajar}
                />
              </span>
            </li>
          );
        })}
      </ol>
      <p className={`${estilos.extremo} ${estilos.extremoAbajo}`}>{config.abajo ?? (cronologia ? 'Último' : 'Menos')}</p>
      <div className={estilos.accion}>
        <BotonPixel ancho tamano="grande" disabled={enviando || resuelto} sonido={false} onClick={probar}>
          {enviando ? 'Revisando...' : 'Probar este orden'}
        </BotonPixel>
      </div>
      <Aviso texto={aviso} />
    </Cabina>
  );
}

function transformeAgarre(a: Agarre, el: HTMLElement, lista: HTMLElement | null): string {
  const arriba = lista?.getBoundingClientRect().top ?? 0;
  const dy = a.y - a.dentro - arriba - el.offsetTop;
  return `translateY(${dy}px) scale(1.04) rotate(-1.2deg)`;
}
