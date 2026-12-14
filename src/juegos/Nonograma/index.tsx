import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import type { PropsJuego, Resultado } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, useJuego } from '../comun';
import {
  aTexto,
  columna,
  fila,
  grillaVacia,
  lineaLista,
  lineasMal,
  MARCADA,
  numeros,
  PINTADA,
  pintadas,
  poner,
  VACIA,
  type Celda,
  type Grilla,
  type Pistas,
} from './tablero';
import estilos from './Nonograma.module.css';

/**
 * partes: los números de cada dibujo (los pone el servidor; el dibujo nunca llega aquí).
 * "Revisar" manda las grillas unidas por "|" y el servidor dice qué partes cumplen sus números.
 * En fácil y media los números se tachan solos y se marcan las líneas que no cuadran;
 * en difícil se tachan a mano y la revisión solo dice "todavía no".
 */
type Config = { enunciado: string; partes: Pistas[]; nombres?: string[] };

/** Color con el que aparece cada dibujo al resolverlo. */
const TONOS = ['var(--girasol)', 'var(--caramelo)', 'var(--fresa)'];
const NO_CUADRA = ['Todavía no cuadra. Revisa tus números uno por uno.', 'Algo se escapó. ¿Alguna fila con un grupo de más?', 'Casi... mira bien las columnas.'];

type Herramienta = 'pintar' | 'marcar';

export default function Nonograma({ config, enviarRespuesta, pista, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const partes = config.partes ?? [];
  const total = partes.length;
  const auto = dificultad !== 'dificil';
  const [parte, setParte] = useState(0);
  const [grillas, setGrillas] = useState<Grilla[]>(() => partes.map(grillaVacia));
  /** Grillas ya aprobadas por el servidor, en orden (se reenvían junto a la actual). */
  const [aprobadas, setAprobadas] = useState<string[]>([]);
  const [revelada, setRevelada] = useState(false);
  const [completo, setCompleto] = useState(false);
  const [herramienta, setHerramienta] = useState<Herramienta>('pintar');
  const [tachados, setTachados] = useState<Set<string>>(new Set());
  const [mal, setMal] = useState<{ filas: number[]; columnas: number[]; n: number }>({ filas: [], columnas: [], n: 0 });
  const [revisiones, setRevisiones] = useState(0);
  const [sacudida, setSacudida] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [reintentar, setReintentar] = useState(false);
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  /** Arrastre en curso: sigue la fila o la columna de la primera casilla y rellena lo que salte el dedo. */
  const arrastre = useRef<{ desde: Celda; valor: Celda; x: number; y: number; eje: 'h' | 'v' | null; hasta: number } | null>(null);
  const zona = useRef<HTMLDivElement>(null);
  const tablero = useRef<HTMLDivElement>(null);
  const { efectos, lanzarEn } = useEfectos();

  const p = partes[parte];
  const g = grillas[parte];
  const resuelta = revelada || completo;
  const bloqueada = resuelta || enviando;

  if (!p || !g) return <p>TODO: el nonograma no tiene partes.</p>;

  const ancho = p.columnas.length;
  const alto = p.filas.length;
  const masNumeros = Math.max(...p.filas.map((f) => numeros(f).length));

  /** Cambia casillas de la parte actual; con `soloSi`, solo las que siguen en ese estado (al arrastrar). */
  function cambiar(casillas: [number, number][], valor: Celda, soloSi?: Celda) {
    setGrillas((gs) =>
      gs.map((gg, i) =>
        i !== parte ? gg : casillas.reduce((acc, [x, y]) => (soloSi !== undefined && acc[y][x] !== soloSi ? acc : poner(acc, x, y, valor)), gg),
      ),
    );
    setConfirmarBorrado(false);
  }

  function valorPara(actual: Celda, marcar: boolean): Celda {
    if (marcar) return actual === MARCADA ? VACIA : MARCADA;
    return actual === PINTADA ? VACIA : PINTADA;
  }

  function alApretar(e: PointerEvent<HTMLButtonElement>, x: number, y: number) {
    if (bloqueada || (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2)) return;
    e.preventDefault();
    const desde = g[y][x];
    const valor = valorPara(desde, herramienta === 'marcar' || e.button === 2);
    arrastre.current = { desde, valor, x, y, eje: null, hasta: 0 };
    tablero.current?.setPointerCapture?.(e.pointerId);
    cambiar([[x, y]], valor);
    tocar(valor === PINTADA ? 'click' : 'tic');
  }

  /**
   * Arrastrar pinta (o marca, o borra) en línea recta, por la fila o la columna donde empezó,
   * las casillas que estaban como la primera.
   */
  function alMover(e: PointerEvent<HTMLDivElement>) {
    const a = arrastre.current;
    if (!a) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-celda]');
    if (!el || !tablero.current?.contains(el)) return;
    const [x, y] = el.dataset.celda!.split(',').map(Number);
    if (x === a.x && y === a.y) return;
    a.eje ??= Math.abs(x - a.x) >= Math.abs(y - a.y) ? 'h' : 'v';
    const hasta = a.eje === 'h' ? x - a.x : y - a.y;
    if (hasta === a.hasta) return;
    const paso = Math.sign(hasta);
    const casillas: [number, number][] = [];
    for (let k = paso; Math.abs(k) <= Math.abs(hasta); k += paso) casillas.push(a.eje === 'h' ? [a.x + k, a.y] : [a.x, a.y + k]);
    a.hasta = hasta;
    cambiar(casillas, a.valor, a.desde);
    tocar('tic');
  }

  const soltar = () => {
    arrastre.current = null;
  };

  /** Teclado: Enter/Espacio usan la herramienta elegida; X marca; flechas mueven el foco. */
  function alTecla(e: KeyboardEvent<HTMLButtonElement>, x: number, y: number) {
    if (bloqueada) return;
    const mover: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (e.key in mover) {
      e.preventDefault();
      const [dx, dy] = mover[e.key];
      tablero.current?.querySelector<HTMLElement>(`[data-celda="${x + dx},${y + dy}"]`)?.focus();
    } else if (e.key === 'x' || e.key === 'X') {
      e.preventDefault();
      cambiar([[x, y]], valorPara(g[y][x], true));
      tocar('tic');
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      cambiar([[x, y]], valorPara(g[y][x], herramienta === 'marcar'));
      tocar('click');
    }
  }

  function tachar(clave: string) {
    if (auto || bloqueada) return;
    setTachados((t) => {
      const n = new Set(t);
      if (!n.delete(clave)) n.add(clave);
      return n;
    });
    tocar('tic');
  }

  function borrarTodo() {
    if (!confirmarBorrado) {
      setConfirmarBorrado(true);
      return;
    }
    setGrillas((gs) => gs.map((gg, i) => (i === parte ? grillaVacia(p) : gg)));
    setTachados((t) => new Set([...t].filter((k) => !k.startsWith(`${parte}:`))));
    setMal({ filas: [], columnas: [], n: mal.n });
    setConfirmarBorrado(false);
    setAviso(null);
    tocar('voltear');
  }

  async function revisar() {
    if (bloqueada) return;
    tocar('voltear');
    setRevisiones((r) => r + 1);
    setEnviando(true);
    setAviso(null);
    setReintentar(false);
    setConfirmarBorrado(false);
    const actual = aTexto(g);
    let r: Resultado;
    try {
      r = await enviarRespuesta([...aprobadas, actual].join('|'));
    } catch {
      r = { correcto: false, intentos: 0, pistas: [], vale: null, error: 'Algo se enredó. Prueba otra vez.' };
    } finally {
      setEnviando(false);
    }
    if (r.error) {
      setAviso(r.error);
      setReintentar(true);
      tocar('error');
      return;
    }
    if (r.correcto || r.partes?.[parte]) {
      setAprobadas((a) => [...a, actual]);
      setMal({ filas: [], columnas: [], n: mal.n });
      if (r.correcto) setCompleto(true);
      else setRevelada(true);
      tocar('exito');
      for (let k = 0; k < 4; k++)
        window.setTimeout(() => lanzarEn(tablero.current, zona.current, { cantidad: 10, color: TONOS[parte % TONOS.length], grande: k === 0 }), k * 180);
      return;
    }
    setSacudida((s) => s + 1);
    tocar('error');
    if (auto) {
      const m = lineasMal(g, p);
      setMal({ ...m, n: mal.n + 1 });
      setAviso(`${m.filas.length + m.columnas.length} líneas no cuadran: están marcadas en rojo.`);
    } else setAviso(NO_CUADRA[revisiones % NO_CUADRA.length]);
  }

  function siguiente() {
    setParte((n) => n + 1);
    setRevelada(false);
    setHerramienta('pintar');
    setAviso(null);
    tocar('nivel');
  }

  const filaLista = (y: number) => lineaLista(fila(g, y), p.filas[y]);
  const columnaLista = (x: number) => lineaLista(columna(g, x), p.columnas[x]);

  function numero(n: number, k: number, clave: string, listo: boolean) {
    const tachado = auto ? listo : tachados.has(clave);
    const clase = `${estilos.numero} ${tachado ? estilos.tachado : ''}`;
    if (auto || resuelta)
      return (
        <span key={k} className={clase}>
          {n}
        </span>
      );
    return (
      <button key={k} type="button" className={clase} onClick={() => tachar(clave)} aria-pressed={tachado} aria-label={`${n}${tachado ? ', tachado' : ''}`}>
        {n}
      </button>
    );
  }

  const nombre = config.nombres?.[parte] ?? '¡Lo encontraste!';
  const como =
    'Los números dicen cuántas casillas seguidas van pintadas en cada fila y columna, en ese orden y con al menos un hueco entre grupos. ' +
    `Toca o arrastra para pintar; con "Marcar" pones una X donde seguro no va nada. Son ${total} dibujos. ` +
    (auto ? 'Los números se tachan solos cuando su línea cuadra.' : 'En difícil los números no se tachan solos: tócalos para tacharlos tú.');

  return (
    <Cabina
      tema="polleria"
      nombre="Dibujos escondidos"
      icono="lapiz"
      dia={dia}
      como={como}
      enunciado={config.enunciado}
      sacudida={sacudida}
      hud={
        <>
          <Dato etiqueta="Dibujo" valor={`${parte + 1}/${total}`} />
          <Dato etiqueta="Pintadas" valor={pintadas(g)} />
          <Dato etiqueta="Revisiones" valor={revisiones} />
        </>
      }
    >
      <div ref={zona} className={estilos.zona}>
        <div className={estilos.mesa}>
          <p key={`${parte}-${resuelta}`} className={resuelta ? estilos.revelado : estilos.titulo} aria-live="polite">
            {resuelta ? nombre : `Dibujo ${parte + 1} de ${total}`}
          </p>
          <div
            ref={tablero}
            key={parte}
            className={`${estilos.tablero} ${resuelta ? estilos.resuelto : ''} ${herramienta === 'marcar' ? estilos.marcando : ''}`}
            style={{ '--cols': ancho, '--filas': alto, '--np': masNumeros, '--tono': TONOS[parte % TONOS.length] } as CSSProperties}
            onPointerMove={alMover}
            onPointerUp={soltar}
            onPointerCancel={soltar}
            onLostPointerCapture={soltar}
            onContextMenu={(e) => e.preventDefault()}
            role="group"
            aria-label={`Grilla de ${ancho} por ${alto}`}
          >
            <span className={estilos.esquina} aria-hidden="true" />
            {p.columnas.map((pista, x) => (
              <div
                key={`c${x}-${mal.columnas.includes(x) ? mal.n : 0}`}
                className={`${estilos.pistaColumna} ${mal.columnas.includes(x) ? estilos.mal : ''} ${x % 5 === 4 && x < ancho - 1 ? estilos.corteX : ''}`}
              >
                {numeros(pista).map((n, k) => numero(n, k, `${parte}:c${x}:${k}`, columnaLista(x)))}
              </div>
            ))}
            {p.filas.map((pista, y) => [
              <div
                key={`f${y}-${mal.filas.includes(y) ? mal.n : 0}`}
                className={`${estilos.pistaFila} ${mal.filas.includes(y) ? estilos.mal : ''} ${y % 5 === 4 && y < alto - 1 ? estilos.corteY : ''}`}
              >
                {numeros(pista).map((n, k) => numero(n, k, `${parte}:f${y}:${k}`, filaLista(y)))}
              </div>,
              ...g[y].map((c, x) => (
                <button
                  key={`${x},${y}`}
                  type="button"
                  data-celda={`${x},${y}`}
                  className={[
                    estilos.celda,
                    c === PINTADA ? estilos.pintada : c === MARCADA ? estilos.marcada : '',
                    x % 5 === 4 && x < ancho - 1 ? estilos.corteX : '',
                    y % 5 === 4 && y < alto - 1 ? estilos.corteY : '',
                  ].join(' ')}
                  style={{ '--i': x + y } as CSSProperties}
                  onPointerDown={(e) => alApretar(e, x, y)}
                  onKeyDown={(e) => alTecla(e, x, y)}
                  aria-label={`Fila ${y + 1}, columna ${x + 1}: ${c === PINTADA ? 'pintada' : c === MARCADA ? 'marcada' : 'vacía'}`}
                />
              )),
            ])}
          </div>
        </div>

        <div className={estilos.lado}>
          <div className={estilos.herramientas} role="group" aria-label="Herramienta">
            {(['pintar', 'marcar'] as const).map((h) => (
              <button
                key={h}
                type="button"
                className={`${estilos.herramienta} ${estilos[h]} ${herramienta === h ? estilos.elegida : ''}`}
                aria-pressed={herramienta === h}
                disabled={bloqueada}
                onClick={() => {
                  setHerramienta(h);
                  tocar('click');
                }}
              >
                <span className={estilos.muestra} aria-hidden="true" />
                {h === 'pintar' ? 'Pintar' : 'Marcar X'}
              </button>
            ))}
          </div>
          {revelada ? (
            <BotonPixel onClick={siguiente} variante="primario">
              Siguiente dibujo
            </BotonPixel>
          ) : (
            <BotonPixel onClick={() => void revisar()} disabled={bloqueada || pintadas(g) === 0} sonido={false} variante="hoja">
              {enviando ? '...' : completo ? '¡Completo!' : 'Revisar'}
            </BotonPixel>
          )}
          <BotonPixel tamano="chico" variante="noche" onClick={borrarTodo} disabled={bloqueada}>
            {confirmarBorrado ? '¿Seguro? Toca otra vez' : 'Borrar todo'}
          </BotonPixel>
          <Aviso texto={aviso} onReintentar={reintentar && !enviando ? () => void revisar() : undefined} />
          {pista && (
            <p className={estilos.pistaExtra}>
              <b>Pista:</b> {pista}
            </p>
          )}
        </div>
        <CapaEfectos efectos={efectos} />
      </div>
    </Cabina>
  );
}
