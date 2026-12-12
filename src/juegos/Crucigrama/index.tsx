import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, useEnvio, useJuego } from '../comun';
import { armarGrilla, clave, respuestaDe, siguiente, type Palabra } from './grilla';
import estilos from './Crucigrama.module.css';

/**
 * palabras: dónde va cada palabra y su pista. Las letras viven solo en el servidor:
 * "Revisar" manda la grilla entera y el servidor dice qué palabras están bien.
 * En fácil y media las palabras buenas quedan fijas; en difícil solo dice cuántas.
 */
type Config = { enunciado: string; palabras: Palabra[] };

const TECLADO = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
type Cursor = { palabra: number; indice: number };

function sinClave(letras: Record<string, string>, k: string): Record<string, string> {
  const resto = { ...letras };
  delete resto[k];
  return resto;
}

export default function Crucigrama({ config, enviarRespuesta, pista, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const palabras = useMemo(() => config.palabras ?? [], [config.palabras]);
  const grilla = useMemo(() => armarGrilla(palabras), [palabras]);
  const total = palabras.length;
  const [letras, setLetras] = useState<Record<string, string>>({});
  const [cursor, setCursor] = useState<Cursor>({ palabra: 0, indice: 0 });
  const [bien, setBien] = useState<Set<number>>(new Set());
  const [malas, setMalas] = useState<{ palabras: number[]; n: number }>({ palabras: [], n: 0 });
  const [revisadas, setRevisadas] = useState(0);
  const [resuelto, setResuelto] = useState(false);
  const { enviando, aviso, setAviso, enviar } = useEnvio();
  const { efectos, lanzarEn } = useEfectos();
  const zona = useRef<HTMLDivElement>(null);
  const botones = useRef(new Map<string, HTMLButtonElement | null>());

  const bloqueadas = useMemo(() => {
    const s = new Set<string>();
    bien.forEach((p) => grilla.celdas[p].forEach((c) => s.add(clave(c.x, c.y))));
    if (resuelto) grilla.casillas.forEach((_, k) => s.add(k));
    return s;
  }, [bien, grilla, resuelto]);

  const celdaCursor = grilla.celdas[cursor.palabra]?.[cursor.indice];
  const claveCursor = celdaCursor ? clave(celdaCursor.x, celdaCursor.y) : '';
  const llenas = [...grilla.casillas.keys()].filter((k) => letras[k]).length;
  const completa = llenas === grilla.casillas.size;

  /** Palabra con huecos después de `desde` (para saltar sola al terminar una). */
  const proximaIncompleta = useCallback(
    (desde: number, actuales: Record<string, string>): Cursor | null => {
      for (let k = 1; k <= total; k++) {
        const p = (desde + k) % total;
        const i = grilla.celdas[p].findIndex((c) => !actuales[clave(c.x, c.y)] && !bloqueadas.has(clave(c.x, c.y)));
        if (i >= 0) return { palabra: p, indice: i };
      }
      return null;
    },
    [grilla, total, bloqueadas],
  );

  const elegirPalabra = useCallback(
    (p: number) => {
      const cs = grilla.celdas[p];
      const i = cs.findIndex((c) => !letras[clave(c.x, c.y)] && !bloqueadas.has(clave(c.x, c.y)));
      setCursor({ palabra: p, indice: i >= 0 ? i : 0 });
      tocar('click');
    },
    [grilla, letras, bloqueadas],
  );

  const escribir = useCallback(
    (letra: string) => {
      if (resuelto || enviando) return;
      let { palabra, indice } = cursor;
      let celda = grilla.celdas[palabra][indice];
      if (bloqueadas.has(clave(celda.x, celda.y))) {
        const i = siguiente(grilla, palabra, indice, bloqueadas);
        celda = grilla.celdas[palabra][i];
        indice = i;
        if (bloqueadas.has(clave(celda.x, celda.y))) return;
      }
      const nuevas = { ...letras, [clave(celda.x, celda.y)]: letra };
      setLetras(nuevas);
      tocar('letra');
      const cs = grilla.celdas[palabra];
      const ultima = siguiente(grilla, palabra, indice, bloqueadas) === indice;
      const llena = cs.every((c) => nuevas[clave(c.x, c.y)]);
      if (ultima && llena) {
        const prox = proximaIncompleta(palabra, nuevas);
        setCursor(prox ?? { palabra, indice });
      } else setCursor({ palabra, indice: siguiente(grilla, palabra, indice, bloqueadas) });
    },
    [cursor, grilla, letras, bloqueadas, proximaIncompleta, resuelto, enviando],
  );

  const borrar = useCallback(() => {
    if (resuelto || enviando) return;
    const { palabra, indice } = cursor;
    const cs = grilla.celdas[palabra];
    const aqui = clave(cs[indice].x, cs[indice].y);
    if (letras[aqui] && !bloqueadas.has(aqui)) {
      setLetras((l) => sinClave(l, aqui));
      tocar('tic');
      return;
    }
    const i = siguiente(grilla, palabra, indice, bloqueadas, -1);
    const atras = clave(cs[i].x, cs[i].y);
    if (!bloqueadas.has(atras)) setLetras((l) => sinClave(l, atras));
    setCursor({ palabra, indice: i });
    tocar('tic');
  }, [cursor, grilla, letras, bloqueadas, resuelto, enviando]);

  /** Flechas: a la casilla vecina, eligiendo la palabra que va en esa dirección. */
  const moverCursor = useCallback(
    (dx: number, dy: number) => {
      const c = grilla.celdas[cursor.palabra][cursor.indice];
      const destino = grilla.casillas.get(clave(c.x + dx, c.y + dy));
      if (!destino) return;
      const dir = dx ? 'h' : 'v';
      const p = destino.palabras.find((w) => palabras[w].dir === dir) ?? destino.palabras[0];
      const i = grilla.celdas[p].findIndex((q) => q.x === destino.x && q.y === destino.y);
      setCursor({ palabra: p, indice: i });
    },
    [cursor, grilla, palabras],
  );

  function tocarCasilla(x: number, y: number) {
    const c = grilla.casillas.get(clave(x, y));
    if (!c) return;
    let p: number;
    if (claveCursor === clave(x, y) && c.palabras.length > 1) {
      // Segundo toque en un cruce: cambia de horizontal a vertical.
      p = c.palabras.find((w) => w !== cursor.palabra) ?? cursor.palabra;
    } else {
      const dir = palabras[cursor.palabra]?.dir;
      p = c.palabras.find((w) => palabras[w].dir === dir) ?? c.palabras[0];
    }
    const i = grilla.celdas[p].findIndex((q) => q.x === x && q.y === y);
    setCursor({ palabra: p, indice: i });
    tocar('click');
  }

  async function revisar() {
    if (!completa || enviando || resuelto) return;
    tocar('voltear');
    setRevisadas((r) => r + 1);
    const r = await enviar(() => enviarRespuesta(respuestaDe(grilla, letras)));
    if (!r || r.error) return;
    if (r.correcto) {
      setResuelto(true);
      setBien(new Set(palabras.map((_, i) => i)));
      tocar('exito');
      grilla.celdas.forEach((cs, p) =>
        window.setTimeout(() => {
          const medio = cs[Math.floor(cs.length / 2)];
          lanzarEn(botones.current.get(clave(medio.x, medio.y)) ?? null, zona.current, { cantidad: 8, color: 'var(--girasol)' });
        }, p * 90),
      );
      return;
    }
    const partes = r.partes ?? [];
    const buenas = partes.filter(Boolean).length;
    if (dificultad === 'dificil') {
      setAviso(`${buenas} de ${total} palabras están bien. ¿Cuáles? Eso te toca a ti.`);
      setMalas((m) => ({ palabras: palabras.map((_, i) => i), n: m.n + 1 }));
      return;
    }
    const nuevas = partes.flatMap((ok, i) => (ok && !bien.has(i) ? [i] : []));
    const fallidas = partes.flatMap((ok, i) => (ok ? [] : [i]));
    setBien((b) => new Set([...b, ...nuevas]));
    setMalas((m) => ({ palabras: fallidas, n: m.n + 1 }));
    nuevas.forEach((p, k) =>
      window.setTimeout(() => {
        tocar('moneda');
        for (const c of grilla.celdas[p]) lanzarEn(botones.current.get(clave(c.x, c.y)) ?? null, zona.current, { cantidad: 4, color: 'var(--hoja)' });
      }, 200 + k * 160),
    );
    setAviso(
      nuevas.length
        ? `${nuevas.length === 1 ? 'Una palabra nueva quedó fija' : `${nuevas.length} palabras nuevas quedaron fijas`}. Van ${buenas} de ${total}.`
        : `Ninguna palabra nueva. Van ${buenas} de ${total}: revisa las que tiemblan.`,
    );
    // El cursor salta a la primera palabra que falta.
    const p = fallidas[0];
    if (p !== undefined) setCursor({ palabra: p, indice: 0 });
  }

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (/^[a-zñ]$/i.test(e.key)) {
        e.preventDefault();
        escribir((e.key === 'ñ' || e.key === 'Ñ' ? 'n' : e.key).toUpperCase());
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        borrar();
      } else if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        const d: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
        moverCursor(...d[e.key]);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setCursor((c) => ({ palabra: (c.palabra + (e.shiftKey ? total - 1 : 1)) % total, indice: 0 }));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        void revisar();
      }
    }
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  const actual = palabras[cursor.palabra];
  const enPalabra = new Set(grilla.celdas[cursor.palabra]?.map((c) => clave(c.x, c.y)) ?? []);
  const temblando = new Set(malas.palabras.flatMap((p) => grilla.celdas[p].map((c) => clave(c.x, c.y))));
  const lista = (dir: 'h' | 'v') =>
    palabras
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p.dir === dir)
      .sort((a, b) => grilla.numeros[a.i] - grilla.numeros[b.i]);

  return (
    <Cabina
      tema="cuaderno"
      nombre="Crucigrama"
      icono="lapiz"
      dia={dia}
      como={`Toca una casilla y escribe. Tocar dos veces un cruce cambia entre horizontal y vertical. Cuando la grilla esté llena, "Revisar" te dice ${dificultad === 'dificil' ? 'cuántas palabras están bien (no cuáles)' : 'qué palabras están bien, y esas quedan fijas'}.`}
      enunciado={config.enunciado}
      hud={
        <>
          <Dato etiqueta="Palabras" valor={`${bien.size}/${total}`} />
          <Dato etiqueta="Letras" valor={`${llenas}/${grilla.casillas.size}`} />
          <Dato etiqueta="Revisiones" valor={revisadas} />
        </>
      }
    >
      <div ref={zona} className={estilos.zona}>
        <div className={estilos.hoja}>
          {actual && (
            <p key={cursor.palabra} className={estilos.pistaActual} aria-live="polite">
              <span className={estilos.numero}>{grilla.numeros[cursor.palabra]}</span>
              <span className={estilos.textoPista}>
                <small>
                  {actual.dir === 'h' ? 'Horizontal' : 'Vertical'} · {actual.largo} letras
                </small>
                {actual.pista}
              </span>
            </p>
          )}
          <div
            className={`${estilos.grilla} ${resuelto ? estilos.resuelto : ''}`}
            style={{ '--cols': grilla.ancho, '--filas': grilla.alto } as CSSProperties}
            role="group"
            aria-label="Crucigrama"
          >
            {Array.from({ length: grilla.alto }, (_, y) =>
              Array.from({ length: grilla.ancho }, (_, x) => {
                const k = clave(x, y);
                const c = grilla.casillas.get(k);
                if (!c) return <span key={k} className={estilos.hueco} aria-hidden="true" />;
                const fija = bloqueadas.has(k);
                const clases = [
                  estilos.casilla,
                  enPalabra.has(k) ? estilos.activa : '',
                  k === claveCursor && !resuelto ? estilos.cursor : '',
                  fija ? estilos.fija : '',
                  temblando.has(k) && !fija ? estilos.tiembla : '',
                ].join(' ');
                return (
                  <button
                    key={temblando.has(k) && !fija ? `${k}-${malas.n}` : k}
                    ref={(el) => {
                      botones.current.set(k, el);
                    }}
                    type="button"
                    className={clases}
                    style={{ '--i': x + y } as CSSProperties}
                    onClick={() => tocarCasilla(x, y)}
                    aria-label={`Fila ${y + 1}, columna ${x + 1}: ${letras[k] ?? 'vacía'}`}
                  >
                    {c.numero && <span className={estilos.numerito}>{c.numero}</span>}
                    {letras[k] && (
                      <span key={letras[k]} className={estilos.letra}>
                        {letras[k]}
                      </span>
                    )}
                  </button>
                );
              }),
            )}
          </div>
          {pista && (
            <p className={estilos.pistaExtra}>
              <b>Pista:</b> {pista}
            </p>
          )}
        </div>

        <div className={estilos.lado}>
          <div className={estilos.teclado}>
            {TECLADO.map((fila, f) => (
              <div key={fila} className={estilos.fila}>
                {[...fila].map((t) => (
                  <button key={t} type="button" className={estilos.tecla} onClick={() => escribir(t)} disabled={resuelto}>
                    {t}
                  </button>
                ))}
                {f === 2 && (
                  <button type="button" className={`${estilos.tecla} ${estilos.borrar}`} onClick={borrar} disabled={resuelto} aria-label="Borrar">
                    Borrar
                  </button>
                )}
              </div>
            ))}
          </div>
          <BotonPixel onClick={() => void revisar()} disabled={!completa || enviando || resuelto} sonido={false} variante="hoja">
            {enviando ? '...' : resuelto ? '¡Completo!' : completa ? 'Revisar' : `Faltan ${grilla.casillas.size - llenas} letras`}
          </BotonPixel>
          <Aviso texto={aviso} />
          <div className={estilos.listas}>
            {(['h', 'v'] as const).map((dir) => (
              <div key={dir} className={estilos.lista}>
                <h3>{dir === 'h' ? 'Horizontales' : 'Verticales'}</h3>
                <ol>
                  {lista(dir).map(({ p, i }) => (
                    <li key={i}>
                      <button
                        type="button"
                        className={`${estilos.pistaLista} ${i === cursor.palabra ? estilos.elegida : ''} ${bien.has(i) ? estilos.hecha : ''}`}
                        onClick={() => elegirPalabra(i)}
                      >
                        <b>{grilla.numeros[i]}</b> {p.pista}
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </div>
        <CapaEfectos efectos={efectos} />
      </div>
    </Cabina>
  );
}
