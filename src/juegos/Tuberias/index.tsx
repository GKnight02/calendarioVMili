import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { PropsJuego, Resultado } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, useJuego } from '../comun';
import { ABAJO, aTexto, ARRIBA, DERECHA, describirPieza, girada, IZQUIERDA, leerTablero, recorrerGas, type Tablero } from './tablero';
import estilos from './Tuberias.module.css';

/**
 * partes: cada tablero ya revuelto (es público: la solución nunca llega aquí), la fila por donde entra
 * el gas (izquierda) y la del horno (derecha). Tocar una pieza la gira un cuarto de vuelta. Cuando el
 * gas llega al horno se manda el tablero y el servidor revisa que sean las mismas piezas y que llegue.
 * En difícil, `giros` limita los toques de esa parte: si se acaban, el tablero vuelve a empezar.
 */
type Parte = { tablero: string; gas: number; horno: number; giros?: number | null };
type Config = { enunciado: string; partes: Parte[] };

const BRAZOS = [
  [ARRIBA, 'arriba'],
  [DERECHA, 'derecha'],
  [ABAJO, 'abajo'],
  [IZQUIERDA, 'izquierda'],
] as const;

const enCeros = (t: Tablero) => t.map((f) => f.map(() => 0));

export default function Tuberias({ config, enviarRespuesta, pista, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const partes = config.partes ?? [];
  const total = partes.length;
  const [parte, setParte] = useState(0);
  const p = partes[parte];
  const inicial = useMemo(() => (p ? leerTablero(p.tablero) : []), [p]);
  /** Cuartos de vuelta de cada casilla (sin módulo, para que siempre gire hacia el mismo lado). */
  const [giros, setGiros] = useState<number[][]>(() => enCeros(inicial));
  const [usados, setUsados] = useState(0);
  /** Tableros ya aprobados por el servidor, en orden (se reenvían junto al actual). */
  const [aprobadas, setAprobadas] = useState<string[]>([]);
  const [encendido, setEncendido] = useState(false);
  const [completo, setCompleto] = useState(false);
  const [sinGas, setSinGas] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pendiente, setPendiente] = useState<Tablero | null>(null);
  const [sacudida, setSacudida] = useState(0);
  const tablero = useRef<HTMLDivElement>(null);
  const horno = useRef<HTMLDivElement>(null);
  const zona = useRef<HTMLDivElement>(null);
  const { efectos, lanzarEn } = useEfectos();

  if (!p || !inicial.length) return <p>TODO: el tablero de tuberías no tiene partes.</p>;

  const alto = inicial.length;
  const ancho = inicial[0].length;
  const limite = dificultad === 'dificil' && p.giros ? p.giros : null;
  const actual = inicial.map((f, y) => f.map((m, x) => girada(m, giros[y]?.[x] ?? 0)));
  const { pasos, llega } = recorrerGas(actual, p.gas, p.horno);
  const prendido = encendido || completo;
  const bloqueado = prendido || enviando || sinGas || pendiente !== null;

  async function encender(t: Tablero) {
    setEnviando(true);
    setAviso(null);
    setPendiente(null);
    const texto = aTexto(t);
    let r: Resultado;
    try {
      r = await enviarRespuesta([...aprobadas, texto].join('|'));
    } catch {
      r = { correcto: false, intentos: 0, pistas: [], vale: null, error: 'Algo se enredó. Prueba otra vez.' };
    } finally {
      setEnviando(false);
    }
    if (r.error) {
      setAviso(r.error);
      setPendiente(t);
      tocar('error');
      return;
    }
    if (r.correcto || r.partes?.[parte]) {
      setAprobadas((a) => [...a, texto]);
      if (r.correcto) setCompleto(true);
      else setEncendido(true);
      tocar('exito');
      for (let k = 0; k < 4; k++)
        window.setTimeout(() => lanzarEn(horno.current, zona.current, { cantidad: 10, color: k % 2 ? 'var(--fresa)' : 'var(--girasol)', grande: k === 0 }), k * 160);
      return;
    }
    setAviso('El horno no prendió. Revisa que el gas pase por todos los tubos.');
    setSacudida((s) => s + 1);
    tocar('error');
  }

  function girarPieza(x: number, y: number) {
    if (bloqueado) return;
    const nuevos = giros.map((f, yy) => f.map((k, xx) => (xx === x && yy === y ? k + 1 : k)));
    const n = usados + 1;
    setGiros(nuevos);
    setUsados(n);
    setAviso(null);
    tocar('click');
    const t = inicial.map((f, yy) => f.map((m, xx) => girada(m, nuevos[yy][xx])));
    if (recorrerGas(t, p.gas, p.horno).llega) {
      void encender(t);
    } else if (limite && n >= limite) {
      setSinGas(true);
      setSacudida((s) => s + 1);
      setAviso(`Se acabaron los ${limite} giros y el horno sigue apagado. El tablero vuelve como al inicio.`);
      tocar('error');
    }
  }

  function reiniciar() {
    setGiros(enCeros(inicial));
    setUsados(0);
    setSinGas(false);
    setAviso(null);
    tocar('voltear');
  }

  function siguiente() {
    const nueva = partes[parte + 1];
    setParte((n) => n + 1);
    setGiros(nueva ? enCeros(leerTablero(nueva.tablero)) : []);
    setUsados(0);
    setEncendido(false);
    setAviso(null);
    tocar('nivel');
  }

  /** Flechas para moverse entre piezas; Enter o Espacio giran (es un botón). */
  function alTecla(e: KeyboardEvent<HTMLButtonElement>, x: number, y: number) {
    const mover: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (!(e.key in mover)) return;
    e.preventDefault();
    const [dx, dy] = mover[e.key];
    tablero.current?.querySelector<HTMLElement>(`[data-celda="${x + dx},${y + dy}"]`)?.focus();
  }

  const como =
    'Toca una pieza para girarla. El gas sale del balón y tiene que llegar hasta el horno; los tubos con gas se encienden. ' +
    `Son ${total} hornos.` +
    (partes.some((q) => q.giros) && dificultad === 'dificil' ? ' En el último los giros están contados: si se acaban, el tablero vuelve a empezar.' : '');

  return (
    <Cabina
      tema="polleria"
      nombre="Enciende la brasa"
      icono="llama"
      dia={dia}
      como={como}
      enunciado={config.enunciado}
      sacudida={sacudida}
      hud={
        <>
          <Dato etiqueta="Horno" valor={`${parte + 1}/${total}`} />
          <Dato etiqueta="Giros" valor={limite ? `${usados}/${limite}` : usados} />
          <Dato etiqueta="Con gas" valor={pasos.size} />
        </>
      }
    >
      <div ref={zona} className={estilos.zona}>
        <div className={estilos.cocina}>
          <p key={`${parte}-${prendido}`} className={prendido ? estilos.prendido : estilos.titulo} aria-live="polite">
            {prendido ? '¡Se prendió la brasa!' : `Horno ${parte + 1} de ${total}`}
          </p>
          <div
            ref={tablero}
            key={parte}
            className={`${estilos.tablero} ${prendido ? estilos.listo : ''}`}
            style={{ '--cols': ancho, '--filas': alto } as CSSProperties}
            role="group"
            aria-label={`Tuberías de ${ancho} por ${alto}. El gas entra por la fila ${p.gas + 1} y el horno está en la fila ${p.horno + 1}.`}
          >
            <div className={estilos.balon} style={{ gridRow: p.gas + 1 } as CSSProperties}>
              <Sprite dibujo="balon_gas" titulo="Balón de gas" className={estilos.sprite} />
              <span className={`${estilos.boca} ${estilos.bocaGas}`} aria-hidden="true" />
            </div>
            {actual.map((fila, y) =>
              fila.map((m, x) => {
                const paso = pasos.get(`${x},${y}`);
                return (
                  <button
                    key={`${x},${y}`}
                    type="button"
                    data-celda={`${x},${y}`}
                    className={`${estilos.celda} ${(x + y) % 2 ? estilos.impar : ''} ${paso !== undefined ? estilos.conGas : ''}`}
                    style={{ gridRow: y + 1, gridColumn: x + 2, '--paso': paso ?? 0 } as CSSProperties}
                    onClick={() => girarPieza(x, y)}
                    onKeyDown={(e) => alTecla(e, x, y)}
                    aria-disabled={bloqueado}
                    aria-label={`Fila ${y + 1}, columna ${x + 1}: tubo hacia ${describirPieza(m)}${paso !== undefined ? ', con gas' : ''}`}
                  >
                    <span className={estilos.pieza} style={{ '--giro': giros[y]?.[x] ?? 0 } as CSSProperties} aria-hidden="true">
                      {BRAZOS.filter(([b]) => inicial[y][x] & b).map(([, lado]) => (
                        <span key={lado} className={`${estilos.brazo} ${estilos[lado]}`} />
                      ))}
                      {inicial[y][x] ? <span className={estilos.centro} /> : null}
                    </span>
                  </button>
                );
              }),
            )}
            <div ref={horno} className={`${estilos.horno} ${prendido || llega ? estilos.hornoPrendido : ''}`} style={{ gridRow: p.horno + 1, gridColumn: ancho + 2 } as CSSProperties}>
              <span className={`${estilos.boca} ${estilos.bocaHorno}`} aria-hidden="true" />
              <Sprite dibujo={prendido || llega ? 'horno_encendido' : 'horno'} titulo={prendido ? 'Horno encendido' : 'Horno apagado'} className={estilos.sprite} />
            </div>
          </div>
        </div>

        <div className={estilos.lado}>
          {encendido ? (
            <BotonPixel onClick={siguiente} variante="primario">
              Siguiente horno
            </BotonPixel>
          ) : sinGas ? (
            <BotonPixel onClick={reiniciar} variante="primario">
              Otra vez
            </BotonPixel>
          ) : (
            <BotonPixel tamano="chico" variante="noche" onClick={reiniciar} disabled={bloqueado || usados === 0}>
              Empezar de nuevo
            </BotonPixel>
          )}
          {completo && <p className={estilos.nota}>{total > 1 ? '¡Todos los hornos prendidos!' : '¡Horno prendido!'}</p>}
          <Aviso texto={aviso} onReintentar={pendiente && !enviando ? () => void encender(pendiente) : undefined} />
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
