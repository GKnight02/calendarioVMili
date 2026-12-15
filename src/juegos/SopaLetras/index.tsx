import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, semillaDe, useEnvio, useJuego, useSacudir } from '../comun';
import { direccionesDe, generar, limpiar, linea, type Direccion } from './tablero';
import estilos from './SopaLetras.module.css';

/** semilla: el tablero sale igual en cualquier celular. direcciones: si no se dan, las decide la dificultad. */
type Config = { enunciado: string; palabras: string[]; tamano?: number; semilla?: number; direcciones?: Direccion[] };

const COLORES = ['var(--girasol)', 'var(--azul-claro)', 'var(--fresa)', 'var(--hoja)', 'var(--caramelo)', 'var(--violeta-claro)'];

type Hallada = { palabra: string; celdas: number[] };

export default function SopaLetras({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const palabras = useMemo(() => (config.palabras ?? []).map(limpiar).filter((p) => p.length > 1), [config.palabras]);
  const { dificultad } = useJuego();
  const pedido = Math.min(16, Math.max(config.tamano ?? 9, ...palabras.map((p) => p.length)));
  const clave = `${(config.direcciones ?? []).join()}|${dificultad}`;
  // Si las palabras no caben en el tamaño pedido, el tablero crece (hasta 16) en vez de quedar imposible.
  const { letras, tamano } = useMemo(() => {
    const semilla = config.semilla ?? semillaDe(palabras.join()) + dia;
    const pasos = direccionesDe(config.direcciones, dificultad);
    for (let t = pedido; t <= 16; t++) {
      const g = generar(palabras, t, semilla, pasos);
      if (g) return { letras: g, tamano: t };
    }
    return { letras: generar(palabras, 16, semilla, [[1, 0], [0, 1]]) ?? Array<string>(16 * 16).fill('A'), tamano: 16 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [palabras, pedido, dia, config.semilla, clave]);

  const [inicio, setInicio] = useState<number | null>(null);
  const [actual, setActual] = useState<number | null>(null);
  const [halladas, setHalladas] = useState<Hallada[]>([]);
  const [ultima, setUltima] = useState<Hallada | null>(null);
  const [fallo, setFallo] = useState(0);
  const arrastre = useRef(false);
  // Copia inmediata de la selección y de lo hallado: los eventos del dedo llegan más rápido que los renders
  // (si al soltar se leyera el estado, la última letra a veces no contaría).
  const sel = useRef<{ inicio: number | null; actual: number | null }>({ inicio: null, actual: null });
  const halladasRef = useRef<Hallada[]>([]);
  const tablero = useRef<HTMLDivElement>(null);
  const { aviso, enviar, reintentar } = useEnvio();
  const { efectos, lanzar } = useEfectos();
  useSacudir(tablero, fallo);
  const terminada = halladas.length === palabras.length && palabras.length > 0;

  const seleccion = inicio !== null && actual !== null ? (linea(inicio, actual, tamano) ?? [inicio]) : inicio !== null ? [inicio] : [];

  useEffect(() => {
    if (!terminada) return;
    const t = window.setTimeout(() => void enviar(() => enviarPuntaje(halladas.length)), 900);
    return () => window.clearTimeout(t);
  }, [terminada, halladas.length, enviar, enviarPuntaje]);

  /**
   * Celda bajo el dedo, calculada con la geometría del tablero (no con elementFromPoint:
   * las letras que saltan al hallar una palabra crecen y tapaban a sus vecinas).
   */
  function celdaEn(e: PointerEvent): number | null {
    const r = tablero.current?.getBoundingClientRect();
    if (!r) return null;
    const x = Math.floor(((e.clientX - r.left) / r.width) * tamano);
    const y = Math.floor(((e.clientY - r.top) / r.height) * tamano);
    return x < 0 || y < 0 || x >= tamano || y >= tamano ? null : y * tamano + x;
  }

  function centro(i: number): [number, number] {
    const r = tablero.current?.getBoundingClientRect();
    if (!r) return [0, 0];
    const lado = r.width / tamano;
    return [((i % tamano) + 0.5) * lado, (Math.floor(i / tamano) + 0.5) * lado];
  }

  function confirmar(desde: number, hasta: number) {
    const celdas = linea(desde, hasta, tamano);
    if (!celdas || celdas.length < 2) return false;
    const palabra = celdas.map((i) => letras[i]).join('');
    const reves = [...palabra].reverse().join('');
    const ya = halladasRef.current;
    const hallada = palabras.find((p) => (p === palabra || p === reves) && !ya.some((h) => h.palabra === p));
    if (hallada) {
      const nueva = { palabra: hallada, celdas };
      halladasRef.current = [...ya, nueva];
      tocar(ya.length + 1 === palabras.length ? 'combo' : 'moneda');
      setHalladas(halladasRef.current);
      setUltima(nueva);
      const [x, y] = centro(celdas[Math.floor(celdas.length / 2)]);
      lanzar(x, y, { texto: hallada, color: COLORES[ya.length % COLORES.length], grande: true, cantidad: 14 });
      return true;
    }
    tocar('error');
    setFallo((f) => f + 1);
    return false;
  }

  function alBajar(e: PointerEvent<HTMLDivElement>) {
    if (terminada) return;
    const i = celdaEn(e);
    if (i === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastre.current = false;
    const { inicio, actual } = sel.current;
    // Modo toque-toque: si ya había un inicio, este toque es el final.
    if (inicio !== null && i !== inicio && actual === null) {
      confirmar(inicio, i);
      seleccionar(null, null);
      return;
    }
    tocar('paso');
    seleccionar(i, null);
  }

  function seleccionar(inicio: number | null, actual: number | null) {
    sel.current = { inicio, actual };
    setInicio(inicio);
    setActual(actual);
  }

  function alMover(e: PointerEvent<HTMLDivElement>) {
    const { inicio, actual } = sel.current;
    if (inicio === null || e.buttons === 0) return;
    const i = celdaEn(e);
    if (i !== null && i !== inicio && i !== actual) {
      arrastre.current = true;
      if (linea(inicio, i, tamano)) tocar('tic');
      seleccionar(inicio, i);
    }
  }

  function alSoltar() {
    const { inicio, actual } = sel.current;
    if (inicio !== null && actual !== null && arrastre.current) {
      confirmar(inicio, actual);
      seleccionar(null, null);
    } else seleccionar(inicio, null);
  }

  /** Trazo de plumón entre la primera y la última celda (coordenadas en celdas). */
  function trazo(celdas: number[], color: string, clave: string, clase: string) {
    const a = celdas[0];
    const b = celdas[celdas.length - 1];
    return (
      <line
        key={clave}
        className={clase}
        x1={(a % tamano) + 0.5}
        y1={Math.floor(a / tamano) + 0.5}
        x2={(b % tamano) + 0.5}
        y2={Math.floor(b / tamano) + 0.5}
        stroke={color}
        style={{ '--largo': celdas.length } as CSSProperties}
      />
    );
  }

  return (
    <Cabina
      tema="sopa"
      nombre="Sopa de letras"
      icono="nota"
      dia={dia}
      como="Arrastra el dedo sobre cada palabra. También puedes tocar su primera y su última letra."
      enunciado={config.enunciado}
      hud={
        <>
          <Dato etiqueta="Palabras" valor={`${halladas.length}/${palabras.length}`} />
          <Barra valor={halladas.length} total={palabras.length} etiqueta="Palabras encontradas" />
        </>
      }
    >
      <ul className={estilos.palabras}>
        {palabras.map((p, k) => {
          const h = halladas.findIndex((x) => x.palabra === p);
          return (
            <li
              key={p}
              className={h >= 0 ? estilos.tachada : ''}
              style={{ '--color': h >= 0 ? COLORES[h % COLORES.length] : undefined, '--i': k } as CSSProperties}
            >
              {p}
              {h >= 0 && <span className={estilos.check} aria-label="encontrada" />}
            </li>
          );
        })}
      </ul>
      <div className={estilos.zona}>
        <div
          ref={tablero}
          className={`${estilos.tablero} ${terminada ? estilos.terminada : ''}`}
          style={{ gridTemplateColumns: `repeat(${tamano}, 1fr)`, '--n': tamano } as CSSProperties}
          onPointerDown={alBajar}
          onPointerMove={alMover}
          onPointerUp={alSoltar}
          onPointerCancel={alSoltar}
          role="grid"
          aria-label="Sopa de letras: toca la primera y la última letra de cada palabra"
        >
          <svg className={estilos.trazos} viewBox={`0 0 ${tamano} ${tamano}`} aria-hidden="true">
            {halladas.map((h, k) => trazo(h.celdas, COLORES[k % COLORES.length], h.palabra, estilos.marcado))}
            {seleccion.length > 0 && trazo(seleccion, 'var(--girasol)', 'sel', estilos.seleccion)}
          </svg>
          {letras.map((c, i) => {
            const enUltima = ultima?.celdas.indexOf(i) ?? -1;
            return (
              <span
                key={i}
                data-i={i}
                className={`${estilos.celda} ${seleccion.includes(i) ? estilos.elegida : ''} ${enUltima >= 0 ? estilos.salta : ''}`}
                style={{ '--j': enUltima >= 0 ? enUltima : (i % tamano) + Math.floor(i / tamano) } as CSSProperties}
              >
                {c}
              </span>
            );
          })}
          <CapaEfectos efectos={efectos} />
        </div>
      </div>
      <Aviso texto={aviso} onReintentar={reintentar} />
    </Cabina>
  );
}
