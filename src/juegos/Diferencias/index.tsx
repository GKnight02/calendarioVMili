import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { dibujoAUrl } from '../../sprites/Sprite';
import { conPixeles } from '../../sprites/paleta';
import { spritePorNombre } from '../../sprites/dibujos';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, pendiente, rutaMedia, useEnvio, useJuego } from '../comun';
import estilos from './Diferencias.module.css';

/**
 * Con fotos propias: imagen_a, imagen_b y zonas en % (x, y, r).
 * Con sprite: cambios en píxeles; w y h (1 si no se dan) cambian un bloque desde (x, y).
 * (imagenes [a, b]: formato antiguo)
 */
type Cambio = { x: number; y: number; c: string; w?: number; h?: number };
type Zona = { x: number; y: number; r?: number };
type Config = {
  enunciado: string;
  imagen_a?: string;
  imagen_b?: string;
  zonas?: Zona[];
  sprite?: string;
  cambios?: Cambio[];
  imagenes?: [string, string];
};

/** Mientras falten las fotos, se juega con un dibujo para poder probar el día. */
const RESPALDO: Cambio[] = [
  { x: 7, y: 2, c: 'R' },
  { x: 3, y: 12, c: 'B' },
  { x: 11, y: 9, c: 'Y' },
  { x: 8, y: 14, c: 'W' },
  { x: 12, y: 4, c: 'H' },
  { x: 4, y: 6, c: 'Y' },
  { x: 13, y: 13, c: 'R' },
  { x: 2, y: 2, c: 'C' },
];

const SIN_CAMBIOS: Cambio[] = [];
const CONGELADA_MS = 2000;

/** Dos dibujos casi iguales: toca las diferencias en cualquiera de los dos. */
export default function Diferencias({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const fotos: [string, string] | null =
    config.imagen_a && config.imagen_b ? [config.imagen_a, config.imagen_b] : (config.imagenes ?? null);
  const faltanFotos = !!fotos && (pendiente(fotos[0]) || pendiente(fotos[1]));
  const conFotos = !!fotos && !faltanFotos;
  // El dibujo de prueba tiene tantos cambios como zonas pide el día (así se puede ganar igual).
  const cuantos = Math.min(RESPALDO.length, config.zonas?.length || 5);
  const respaldo = useMemo(() => RESPALDO.slice(0, cuantos), [cuantos]);
  const cambios = conFotos ? SIN_CAMBIOS : faltanFotos || !config.cambios?.length ? respaldo : config.cambios;
  const { dificultad } = useJuego();
  const [congelada, setCongelada] = useState(false);
  const base = spritePorNombre(config.sprite ?? 'girasol');
  const ancho = base[0].length;
  const alto = base.length;

  // Todas las diferencias en %, para tratar fotos y sprites igual.
  const zonas: Required<Zona>[] = useMemo(() => {
    if (conFotos) return (config.zonas ?? []).map((z) => ({ x: z.x, y: z.y, r: z.r ?? 8 }));
    return cambios.map((c) => {
      const w = c.w ?? 1;
      const h = c.h ?? 1;
      return {
        x: ((c.x + w / 2) / ancho) * 100,
        y: ((c.y + h / 2) / alto) * 100,
        r: ((Math.max(w, h) / 2 + 1.1) / ancho) * 100,
      };
    });
  }, [conFotos, config.zonas, cambios, ancho, alto]);

  const [original, cambiada] = useMemo(() => {
    if (conFotos && fotos) return [rutaMedia(fotos[0]), rutaMedia(fotos[1])];
    const pixeles = cambios.flatMap((c) =>
      Array.from({ length: (c.w ?? 1) * (c.h ?? 1) }, (_, k): [number, number, string] => [c.x + (k % (c.w ?? 1)), c.y + Math.floor(k / (c.w ?? 1)), c.c]),
    );
    const otro = conPixeles(base, pixeles);
    return [dibujoAUrl(base, 'E'), dibujoAUrl(otro, 'E')];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conFotos, fotos?.[0], fotos?.[1], cambios, base]);

  const [halladas, setHalladas] = useState<number[]>([]);
  const [fallos, setFallos] = useState<{ id: number; x: number; y: number; lado: number }[]>([]);
  const [lupa, setLupa] = useState<{ x: number; y: number; lado: number } | null>(null);
  const enviado = useRef(false);
  const mesa = useRef<HTMLDivElement>(null);
  const idFallo = useRef(0);
  const { aviso, enviar, reintentar } = useEnvio();
  const { efectos, lanzar } = useEfectos();
  const total = zonas.length;

  useEffect(() => {
    if (halladas.length !== total || total === 0 || enviado.current) return;
    enviado.current = true;
    tocar('nivel');
    const t = window.setTimeout(() => void enviar(() => enviarPuntaje(halladas.length)), 1000);
    return () => window.clearTimeout(t);
  }, [halladas, total, enviar, enviarPuntaje]);

  function tocarFoto(e: PointerEvent<HTMLDivElement>, lado: number) {
    if (congelada) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    // En difícil hay que apuntar más fino: tocar "por la zona" ya no basta.
    const dificil = dificultad === 'dificil';
    const holgura = conFotos ? 1.3 : dificil ? 1.1 : 1.25;
    const margen = dificil ? 2 : 4;
    const i = zonas.findIndex((z, j) => !halladas.includes(j) && Math.hypot(z.x - x, z.y - y) <= z.r * holgura + margen);
    const m = mesa.current?.getBoundingClientRect();
    if (i >= 0) {
      tocar(halladas.length + 1 === total ? 'combo' : 'moneda');
      setHalladas((h) => [...h, i]);
      if (m) lanzar(e.clientX - m.left, e.clientY - m.top, { texto: '¡Ahí!', cantidad: 12 });
    } else {
      tocar('error');
      const id = idFallo.current++;
      setFallos((f) => [...f, { id, x, y, lado }]);
      window.setTimeout(() => setFallos((f) => f.filter((z) => z.id !== id)), 700);
      // En difícil, tocar al azar se paga: la mesa se congela un momento.
      if (dificultad === 'dificil') {
        setCongelada(true);
        window.setTimeout(() => setCongelada(false), CONGELADA_MS);
      }
    }
  }

  function foto(url: string, lado: number, titulo: string) {
    return (
      <figure className={`${estilos.polaroid} ${lado ? estilos.derecha : ''}`}>
        <div
          className={estilos.foto}
          onPointerUp={(e) => tocarFoto(e, lado)}
          onPointerMove={(e) => {
            if (e.pointerType !== 'mouse') return;
            const r = e.currentTarget.getBoundingClientRect();
            setLupa({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100, lado });
          }}
          onPointerLeave={() => setLupa(null)}
          role="img"
          aria-label={titulo}
        >
          <img src={url} alt="" draggable={false} />
          {halladas.map((i) => (
            <span
              key={i}
              className={estilos.aro}
              style={{ left: `${zonas[i].x}%`, top: `${zonas[i].y}%`, '--r': `${zonas[i].r * 2.4}%` } as CSSProperties}
            />
          ))}
          {fallos
            .filter((f) => f.lado === lado)
            .map((f) => (
              <span key={f.id} className={estilos.equis} style={{ left: `${f.x}%`, top: `${f.y}%` }} />
            ))}
          {lupa?.lado === lado && (
            <span
              className={estilos.lupa}
              style={{
                left: `${lupa.x}%`,
                top: `${lupa.y}%`,
                backgroundImage: `url(${url})`,
                backgroundPosition: `${lupa.x}% ${lupa.y}%`,
              }}
              aria-hidden="true"
            />
          )}
        </div>
        <figcaption>{lado ? 'B' : 'A'}</figcaption>
      </figure>
    );
  }

  return (
    <Cabina
      tema="detective"
      nombre="Diferencias"
      icono={config.sprite && base.length === 16 ? config.sprite : 'tulipan'}
      dia={dia}
      como={`Las dos fotos parecen iguales, pero no lo son. Toca cada diferencia en cualquiera de las dos.${dificultad === 'dificil' ? ' Ojo: cada toque equivocado te congela 2 segundos.' : ''}`}
      enunciado={config.enunciado}
      hud={
        <>
          <Dato etiqueta="Encontradas" valor={`${halladas.length}/${total}`} />
          <span className={estilos.ranuras} aria-hidden="true">
            {zonas.map((_, i) => (
              <span key={i} className={i < halladas.length ? estilos.llena : ''} />
            ))}
          </span>
        </>
      }
    >
      <div ref={mesa} className={`${estilos.mesa} ${congelada ? estilos.congelada : ''}`}>
        {foto(original, 0, 'Foto original')}
        {foto(cambiada, 1, 'Foto con diferencias')}
        <CapaEfectos efectos={efectos} />
        {congelada && (
          <p className={estilos.hielo} role="status">
            Ups, espera un ratito...
          </p>
        )}
      </div>
      {faltanFotos && <p className={estilos.todo}>TODO: faltan las fotos del día ({fotos?.join(', ')}). Mientras, se juega con un dibujo.</p>}
      <Aviso texto={aviso} onReintentar={reintentar} />
    </Cabina>
  );
}
