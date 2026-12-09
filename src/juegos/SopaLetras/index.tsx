import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { aleatorio, Aviso, semillaDe, useEnvio, useSacudir } from '../comun';
import estilos from './SopaLetras.module.css';

type Config = { enunciado: string; palabras: string[]; tamano?: number };

const DIRECCIONES: [number, number][] = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];
const RELLENO = 'ABCDEFGHIJLMNOPRSTUV';

function limpiar(p: string) {
  return p
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

/** Coloca las palabras con una semilla fija: el tablero es el mismo cada vez que entra. */
function generar(palabras: string[], tamano: number, semilla: number): string[] {
  for (let intento = 0; intento < 40; intento++) {
    const azar = aleatorio(semilla + intento * 977);
    const g: string[] = Array(tamano * tamano).fill('');
    let ok = true;
    for (const p of [...palabras].sort((a, b) => b.length - a.length)) {
      let puesto = false;
      for (let k = 0; k < 300 && !puesto; k++) {
        const [dx, dy] = DIRECCIONES[Math.floor(azar() * DIRECCIONES.length)];
        const x0 = Math.floor(azar() * tamano);
        const y0 = Math.floor(azar() * tamano);
        const x1 = x0 + dx * (p.length - 1);
        const y1 = y0 + dy * (p.length - 1);
        if (x1 < 0 || x1 >= tamano || y1 < 0 || y1 >= tamano) continue;
        let cabe = true;
        for (let i = 0; i < p.length; i++) {
          const c = g[(y0 + dy * i) * tamano + x0 + dx * i];
          if (c && c !== p[i]) cabe = false;
        }
        if (!cabe) continue;
        for (let i = 0; i < p.length; i++) g[(y0 + dy * i) * tamano + x0 + dx * i] = p[i];
        puesto = true;
      }
      if (!puesto) {
        ok = false;
        break;
      }
    }
    if (ok) return g.map((c) => c || RELLENO[Math.floor(azar() * RELLENO.length)]);
  }
  return Array(tamano * tamano).fill('A');
}

/** Celdas en línea recta entre dos puntos (horizontal, vertical o diagonal). */
function linea(a: number, b: number, tamano: number): number[] | null {
  const ax = a % tamano, ay = Math.floor(a / tamano);
  const bx = b % tamano, by = Math.floor(b / tamano);
  const dx = Math.sign(bx - ax), dy = Math.sign(by - ay);
  const largo = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  if (ax !== bx && ay !== by && Math.abs(bx - ax) !== Math.abs(by - ay)) return null;
  return Array.from({ length: largo + 1 }, (_, i) => (ay + dy * i) * tamano + ax + dx * i);
}

const COLORES = ['var(--girasol)', 'var(--azul-claro)', 'var(--fresa)', 'var(--hoja)', 'var(--caramelo)', 'var(--violeta-claro)'];

type Hallada = { palabra: string; celdas: number[] };

export default function SopaLetras({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const palabras = useMemo(() => (config.palabras ?? []).map(limpiar).filter((p) => p.length > 1), [config.palabras]);
  const tamano = Math.min(14, Math.max(config.tamano ?? 9, ...palabras.map((p) => p.length)));
  const letras = useMemo(() => generar(palabras, tamano, semillaDe(palabras.join()) + dia), [palabras, tamano, dia]);

  const [inicio, setInicio] = useState<number | null>(null);
  const [actual, setActual] = useState<number | null>(null);
  const [halladas, setHalladas] = useState<Hallada[]>([]);
  const [ultima, setUltima] = useState<Hallada | null>(null);
  const [fallo, setFallo] = useState(0);
  const arrastre = useRef(false);
  const tablero = useRef<HTMLDivElement>(null);
  const { aviso, enviar } = useEnvio();
  const { efectos, lanzar } = useEfectos();
  useSacudir(tablero, fallo);
  const terminada = halladas.length === palabras.length && palabras.length > 0;

  const seleccion = inicio !== null && actual !== null ? (linea(inicio, actual, tamano) ?? [inicio]) : inicio !== null ? [inicio] : [];

  useEffect(() => {
    if (!terminada) return;
    const t = window.setTimeout(() => void enviar(() => enviarPuntaje(halladas.length)), 900);
    return () => window.clearTimeout(t);
  }, [terminada, halladas.length, enviar, enviarPuntaje]);

  function celdaEn(e: PointerEvent): number | null {
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const i = el?.dataset.i;
    return i === undefined ? null : Number(i);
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
    const hallada = palabras.find((p) => (p === palabra || p === reves) && !halladas.some((h) => h.palabra === p));
    if (hallada) {
      const nueva = { palabra: hallada, celdas };
      tocar(halladas.length + 1 === palabras.length ? 'combo' : 'moneda');
      setHalladas((h) => [...h, nueva]);
      setUltima(nueva);
      const [x, y] = centro(celdas[Math.floor(celdas.length / 2)]);
      lanzar(x, y, { texto: hallada, color: COLORES[halladas.length % COLORES.length], grande: true, cantidad: 14 });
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
    // Modo toque-toque: si ya había un inicio, este toque es el final.
    if (inicio !== null && i !== inicio && actual === null) {
      confirmar(inicio, i);
      setInicio(null);
      return;
    }
    tocar('paso');
    setInicio(i);
    setActual(null);
  }

  function alMover(e: PointerEvent<HTMLDivElement>) {
    if (inicio === null || e.buttons === 0) return;
    const i = celdaEn(e);
    if (i !== null && i !== inicio && i !== actual) {
      arrastre.current = true;
      if (linea(inicio, i, tamano)) tocar('tic');
      setActual(i);
    }
  }

  function alSoltar() {
    if (inicio !== null && actual !== null && arrastre.current) {
      confirmar(inicio, actual);
      setInicio(null);
    }
    setActual(null);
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
      <Aviso texto={aviso} />
    </Cabina>
  );
}
