import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { tocar } from '../../hooks/useSonido';
import { aleatorio, Aviso, Enunciado, semillaDe, useEnvio } from '../comun';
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

const COLORES = ['var(--girasol)', 'var(--azul-claro)', 'var(--fresa)', 'var(--hoja)', 'var(--caramelo)'];

export default function SopaLetras({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const palabras = useMemo(() => config.palabras.map(limpiar), [config.palabras]);
  const tamano = Math.max(config.tamano ?? 9, ...palabras.map((p) => p.length));
  const letras = useMemo(() => generar(palabras, tamano, semillaDe(palabras.join()) + dia), [palabras, tamano, dia]);

  const [inicio, setInicio] = useState<number | null>(null);
  const [actual, setActual] = useState<number | null>(null);
  const [halladas, setHalladas] = useState<{ palabra: string; celdas: number[] }[]>([]);
  const arrastre = useRef(false);
  const { aviso, enviar } = useEnvio();

  const seleccion = inicio !== null && actual !== null ? linea(inicio, actual, tamano) ?? [inicio] : inicio !== null ? [inicio] : [];

  useEffect(() => {
    if (halladas.length === palabras.length && palabras.length) void enviar(() => enviarPuntaje(halladas.length));
  }, [halladas, palabras.length, enviar, enviarPuntaje]);

  function celdaEn(e: PointerEvent): number | null {
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const i = el?.dataset.i;
    return i === undefined ? null : Number(i);
  }

  function confirmar(desde: number, hasta: number) {
    const celdas = linea(desde, hasta, tamano);
    if (!celdas || celdas.length < 2) return false;
    const palabra = celdas.map((i) => letras[i]).join('');
    const reves = [...palabra].reverse().join('');
    const hallada = palabras.find((p) => (p === palabra || p === reves) && !halladas.some((h) => h.palabra === p));
    if (hallada) {
      tocar('moneda');
      setHalladas((h) => [...h, { palabra: hallada, celdas }]);
      return true;
    }
    tocar('error');
    return false;
  }

  function alBajar(e: PointerEvent<HTMLDivElement>) {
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
    if (i !== null && i !== inicio) {
      arrastre.current = true;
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

  const colorDe = (i: number) => {
    const h = halladas.findIndex((x) => x.celdas.includes(i));
    return h >= 0 ? COLORES[h % COLORES.length] : undefined;
  };

  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      <ul className={estilos.palabras}>
        {palabras.map((p) => (
          <li key={p} className={halladas.some((h) => h.palabra === p) ? estilos.tachada : ''}>
            {p}
          </li>
        ))}
      </ul>
      <div
        className={estilos.tablero}
        style={{ gridTemplateColumns: `repeat(${tamano}, 1fr)` }}
        onPointerDown={alBajar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
        role="grid"
        aria-label="Sopa de letras: toca la primera y la última letra de cada palabra"
      >
        {letras.map((c, i) => (
          <span
            key={i}
            data-i={i}
            className={`${estilos.celda} ${seleccion.includes(i) ? estilos.elegida : ''}`}
            style={{ background: seleccion.includes(i) ? undefined : colorDe(i) }}
          >
            {c}
          </span>
        ))}
      </div>
      <p className={estilos.ayuda}>Arrastra sobre la palabra, o toca su primera y su última letra.</p>
      <Aviso texto={aviso} />
    </div>
  );
}
