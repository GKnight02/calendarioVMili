import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { dibujoAUrl } from '../../sprites/Sprite';
import { spritePorNombre } from '../../sprites/dibujos';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { por } from '../ambientes';
import { Aviso, barajar, rutaMedia, useEnvio, useJuego } from '../comun';
import estilos from './Rompecabezas.module.css';

/** imagen: foto propia (media/...). Si no hay, un sprite. piezas: 9, 16, 25 o 36 (si no, según la dificultad). */
type Config = { enunciado: string; imagen?: string | null; sprite?: string; piezas?: number; lado?: number };

type Agarre = { id: number; x0: number; y0: number; dx: number; dy: number; movio: boolean };

function desordenar(n: number): number[] {
  const base = Array.from({ length: n }, (_, i) => i);
  let o = barajar(base);
  // que al menos la mitad de las piezas esté fuera de su sitio
  while (o.filter((v, i) => v === i).length > n / 3) o = barajar(base);
  return o;
}

/** Arrastra una pieza sobre otra (o toca dos) para cambiarlas de lugar. */
export default function Rompecabezas({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const pedido = config.piezas ? Math.round(Math.sqrt(config.piezas)) : config.lado;
  const lado = pedido && pedido >= 3 && pedido <= 6 ? pedido : por(dificultad, [3, 4, 4]);
  const conGuia = dificultad !== 'dificil';
  const total = lado * lado;
  const imagen = config.imagen && !config.imagen.includes('TODO') ? rutaMedia(config.imagen) : null;
  const url = useMemo(
    () => imagen || dibujoAUrl(spritePorNombre(config.sprite ?? 'girasol'), 'C'),
    [imagen, config.sprite],
  );
  /** piezas[posición] = id de la pieza que está ahí */
  const [piezas, setPiezas] = useState<number[]>(() => desordenar(total));
  const [elegida, setElegida] = useState<number | null>(null);
  const [agarre, setAgarre] = useState<Agarre | null>(null);
  const [movidas, setMovidas] = useState(0);
  const { aviso, enviar, reintentar } = useEnvio();
  const { efectos, lanzarEn } = useEfectos();
  const enviado = useRef(false);
  const tablero = useRef<HTMLDivElement>(null);
  const nodos = useRef(new Map<number, HTMLButtonElement>());
  const antes = useRef(new Map<number, { x: number; y: number }>());
  const lista = piezas.every((v, i) => v === i);
  const bien = piezas.filter((v, i) => v === i).length;

  // FLIP: las piezas vuelan a su nuevo lugar.
  useLayoutEffect(() => {
    nodos.current.forEach((el, id) => {
      const ahora = { x: el.offsetLeft, y: el.offsetTop };
      const previo = antes.current.get(id);
      antes.current.set(id, ahora);
      if (!previo || (previo.x === ahora.x && previo.y === ahora.y)) return;
      el.animate(
        [{ transform: `translate(${previo.x - ahora.x}px, ${previo.y - ahora.y}px) scale(1.08)` }, { transform: 'none' }],
        { duration: 380, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
      );
    });
  }, [piezas]);

  useEffect(() => {
    if (!lista || enviado.current) return;
    enviado.current = true;
    tocar('nivel');
    const t = window.setTimeout(() => void enviar(() => enviarPuntaje(1)), 1300);
    return () => window.clearTimeout(t);
  }, [lista, enviar, enviarPuntaje]);

  function cambiar(a: number, b: number) {
    if (a === b) return;
    const n = [...piezas];
    [n[a], n[b]] = [n[b], n[a]];
    setMovidas((m) => m + 1);
    setPiezas(n);
    tocar('voltear');
    // ¿quedó alguna en su sitio?
    [a, b]
      .filter((pos) => n[pos] === pos)
      .forEach((pos) =>
        window.setTimeout(() => {
          tocar('moneda');
          lanzarEn(nodos.current.get(pos) ?? null, tablero.current, { cantidad: 8 });
        }, 260),
      );
  }

  function alBajar(e: PointerEvent<HTMLButtonElement>, id: number) {
    if (lista || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setAgarre({ id, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, movio: false });
  }

  function alMover(e: PointerEvent<HTMLButtonElement>) {
    if (!agarre) return;
    const dx = e.clientX - agarre.x0;
    const dy = e.clientY - agarre.y0;
    const movio = agarre.movio || Math.hypot(dx, dy) > 8;
    if (movio && !agarre.movio) tocar('salto');
    setAgarre({ ...agarre, dx, dy, movio });
  }

  function alSoltar(e: PointerEvent<HTMLButtonElement>) {
    if (!agarre) return;
    const desde = piezas.indexOf(agarre.id);
    if (agarre.movio) {
      // pieza que quedó debajo del dedo
      const el = e.currentTarget;
      el.style.visibility = 'hidden';
      const debajo = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-pos]');
      el.style.visibility = '';
      const hasta = debajo ? Number(debajo.dataset.pos) : -1;
      antes.current.set(agarre.id, { x: el.offsetLeft + agarre.dx, y: el.offsetTop + agarre.dy });
      setAgarre(null);
      setElegida(null);
      if (hasta >= 0 && hasta !== desde) cambiar(desde, hasta);
      else el.animate([{ transform: `translate(${agarre.dx}px, ${agarre.dy}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
      return;
    }
    setAgarre(null);
    // toque simple: elegir y luego tocar otra
    if (elegida === null) {
      tocar('paso');
      setElegida(desde);
    } else {
      if (elegida !== desde) cambiar(elegida, desde);
      setElegida(null);
    }
  }

  const paso = 100 / (lado - 1);

  return (
    <Cabina
      tema="taller"
      nombre="Rompecabezas"
      icono={config.sprite && spritePorNombre(config.sprite).length === 16 ? config.sprite : 'girasol'}
      dia={dia}
      como={`Arrastra una pieza sobre otra para cambiarlas. También puedes tocar dos piezas.${conGuia ? '' : ' Hoy no hay foto de guía.'}`}
      enunciado={config.enunciado}
      hud={
        <>
          <Dato etiqueta="En su sitio" valor={`${bien}/${total}`} />
          <Barra valor={bien} total={total} etiqueta="Piezas en su sitio" />
          <Dato etiqueta="Movidas" valor={movidas} />
        </>
      }
    >
      <div className={estilos.zona}>
        <div className={`${estilos.bandeja} ${lista ? estilos.lista : ''}`}>
          <div
            ref={tablero}
            className={estilos.tablero}
            style={{ gridTemplateColumns: `repeat(${lado}, 1fr)` } as CSSProperties}
          >
            {piezas.map((id, pos) => {
              const arrastrando = agarre?.id === id && agarre.movio;
              return (
                <button
                  key={id}
                  ref={(el) => {
                    if (el) nodos.current.set(id, el);
                    else nodos.current.delete(id);
                  }}
                  data-pos={pos}
                  type="button"
                  className={[
                    estilos.pieza,
                    elegida === pos ? estilos.elegida : '',
                    id === pos ? estilos.bien : '',
                    arrastrando ? estilos.arrastrando : '',
                  ].join(' ')}
                  style={{
                    backgroundImage: `url(${url})`,
                    backgroundSize: `${lado * 100}% ${lado * 100}%`,
                    backgroundPosition: `${(id % lado) * paso}% ${Math.floor(id / lado) * paso}%`,
                    transform: arrastrando ? `translate(${agarre.dx}px, ${agarre.dy}px) scale(1.1) rotate(-3deg)` : undefined,
                    '--i': pos,
                  } as CSSProperties}
                  onPointerDown={(e) => alBajar(e, id)}
                  onPointerMove={alMover}
                  onPointerUp={alSoltar}
                  onPointerCancel={() => setAgarre(null)}
                  aria-label={`Pieza ${id + 1}, en el lugar ${pos + 1}`}
                />
              );
            })}
            <CapaEfectos efectos={efectos} />
          </div>
          {lista && <span className={estilos.destello} aria-hidden="true" />}
        </div>
        {conGuia && (
          <figure className={estilos.guia}>
            <span className={estilos.cinta} aria-hidden="true" />
            <img src={url} alt="Así queda la imagen" />
            <figcaption>Así queda</figcaption>
          </figure>
        )}
      </div>
      {config.imagen?.includes('TODO') && <p className={estilos.todo}>TODO: falta la foto ({config.imagen}). Mientras, se arma el dibujo.</p>}
      <Aviso texto={aviso} onReintentar={reintentar} />
    </Cabina>
  );
}
