import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../../sprites/Sprite';
import { corazonChico, cruzChica, estrellaChica } from '../../sprites/dibujos/iconos';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, useEnvio, useJuego } from '../comun';
import { comparar, reglas, sortear, type Pista } from './clave';
import estilos from './CajaFuerte.module.css';

/**
 * Caja fuerte: hay que descubrir la combinación de símbolos. Cada intento deja corazones
 * (símbolo en su lugar) y estrellitas (el símbolo está, pero en otro lugar).
 * Es de habilidad: la combinación sale al azar en el navegador y al abrir se envía 1.
 * simbolos (sprites), largo, intentos y repetidos mandan sobre la dificultad.
 */
type Config = { enunciado: string; simbolos?: string[]; largo?: number; intentos?: number; repetidos?: boolean };

type Fila = { intento: number[]; pista: Pista };

const NOMBRES: Record<string, string> = {
  corazon: 'Corazón',
  girasol: 'Girasol',
  luna: 'Luna',
  nota: 'Nota',
  llave: 'Llave',
  tulipan: 'Tulipán',
};
const nombre = (s: string) => NOMBRES[s] ?? s;

export default function CajaFuerte({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const { simbolos, largo, intentos, repetidos } = useMemo(() => reglas(dificultad, config), [dificultad, config]);
  const [secreto, setSecreto] = useState(() => sortear(simbolos.length, largo, repetidos));
  const [actual, setActual] = useState<(number | null)[]>(() => Array(largo).fill(null));
  const [historial, setHistorial] = useState<Fila[]>([]);
  const [giro, setGiro] = useState(0);
  const [estado, setEstado] = useState<'jugando' | 'abriendo' | 'abierta' | 'trabada'>('jugando');
  const [alarma, setAlarma] = useState(0);
  const [ronda, setRonda] = useState(0);
  const { aviso, enviar, reintentar } = useEnvio();
  const { efectos, lanzarEn } = useEfectos();
  const zona = useRef<HTMLDivElement>(null);
  const puerta = useRef<HTMLDivElement>(null);
  const enviado = useRef(false);

  const usados = new Set(actual.filter((v): v is number => v !== null));
  const lleno = actual.every((v) => v !== null);
  const quedan = intentos - historial.length;
  const bloqueado = estado !== 'jugando';

  const poner = useCallback(
    (s: number) => {
      if (bloqueado) return;
      setActual((a) => {
        if (!repetidos && a.includes(s)) return a;
        const i = a.indexOf(null);
        if (i < 0) return a;
        const n = [...a];
        n[i] = s;
        return n;
      });
      setGiro((g) => g + 1);
      tocar('tic');
    },
    [bloqueado, repetidos],
  );

  const quitar = useCallback(
    (i?: number) => {
      if (bloqueado) return;
      setActual((a) => {
        const k = i ?? a.reduce<number>((ult, v, j) => (v !== null ? j : ult), -1);
        if (k < 0 || a[k] === null) return a;
        const n = [...a];
        n[k] = null;
        return n;
      });
      setGiro((g) => g - 1);
      tocar('tic');
    },
    [bloqueado],
  );

  const probar = useCallback(() => {
    if (bloqueado || !lleno) return;
    const intento = actual as number[];
    const pista = comparar(secreto, intento);
    const filas = [...historial, { intento, pista }];
    setHistorial(filas);
    setActual(Array(largo).fill(null));
    setGiro((g) => g + 6);
    tocar('voltear');
    if (pista.exactos === largo) {
      setEstado('abriendo');
      return;
    }
    // Una luz por pin, en orden: primero los corazones.
    for (let k = 0; k < pista.exactos + pista.cerca; k++) window.setTimeout(() => tocar(k < pista.exactos ? 'moneda' : 'tic'), 260 + k * 120);
    if (filas.length >= intentos) {
      setEstado('trabada');
      setAlarma((a) => a + 1);
      window.setTimeout(() => tocar('error'), 300);
    }
  }, [bloqueado, lleno, actual, secreto, historial, largo, intentos]);

  // La puerta: los cerrojos se retiran, la rueda gira y se abre. Después se envía.
  useEffect(() => {
    if (estado !== 'abriendo') return;
    tocar('abrir');
    const a = window.setTimeout(() => {
      setEstado('abierta');
      tocar('exito');
      lanzarEn(puerta.current, zona.current, { texto: '¡Sí!', cantidad: 22, grande: true, color: 'var(--girasol)' });
    }, 1300);
    return () => window.clearTimeout(a);
  }, [estado, lanzarEn]);

  useEffect(() => {
    if (estado !== 'abierta' || enviado.current) return;
    enviado.current = true;
    const t = window.setTimeout(
      () =>
        void enviar(() => enviarPuntaje(1)).then((r) => {
          if (!r || r.error) enviado.current = false;
        }),
      1400,
    );
    return () => window.clearTimeout(t);
  }, [estado, enviar, enviarPuntaje]);

  function otraVez() {
    tocar('abrir');
    setSecreto(sortear(simbolos.length, largo, repetidos));
    setActual(Array(largo).fill(null));
    setHistorial([]);
    setEstado('jugando');
    setRonda((r) => r + 1);
  }

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= simbolos.length) poner(n - 1);
      else if (e.key === 'Backspace') quitar();
      else if (e.key === 'Enter') probar();
    }
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [poner, quitar, probar, simbolos.length]);

  const abierta = estado === 'abriendo' || estado === 'abierta';
  const ultimo = historial.at(-1);

  return (
    <Cabina
      tema="boveda"
      nombre="Caja fuerte"
      icono="candado"
      dia={dia}
      como={`Adivina la combinación de ${largo} símbolos${repetidos ? ' (pueden repetirse)' : ''}. Tras cada intento la bitácora cuenta cuántos están en su lugar (corazón), cuántos están en la caja pero en otro lugar (estrellita) y cuántos no van (cruz). Tienes ${intentos} intentos.`}
      enunciado={config.enunciado}
      sacudida={alarma}
      hud={
        <>
          <Dato etiqueta="Intentos" valor={`${quedan}/${intentos}`} alerta={quedan <= 2 && !abierta} />
          <Dato etiqueta="Símbolos" valor={largo} />
          <Dato etiqueta="Caja" valor={abierta ? 'Abierta' : estado === 'trabada' ? 'Trabada' : 'Cerrada'} />
        </>
      }
    >
      <div ref={zona} className={estilos.zona} key={ronda}>
        <div className={estilos.frente}>
          <div className={`${estilos.boveda} ${estado === 'trabada' ? estilos.alarma : ''}`}>
            {/* Lo que guarda la caja: se ve cuando la puerta gira. */}
            <div className={`${estilos.interior} ${estado === 'abierta' ? estilos.brilla : ''}`} aria-hidden={!abierta}>
              <span className={estilos.si}>Sí</span>
              <Sprite dibujo="corazon" className={estilos.corazonDentro} />
              <span className={estilos.textoDentro}>a lo que pidas</span>
            </div>
            <div ref={puerta} className={`${estilos.puerta} ${abierta ? estilos.abre : ''} ${estado === 'abierta' ? estilos.abiertaDel : ''}`}>
              {Array.from({ length: 8 }, (_, i) => (
                <span key={i} className={estilos.cerrojo} style={{ '--a': `${i * 45}deg`, '--i': i } as CSSProperties} aria-hidden="true" />
              ))}
              <span className={estilos.rueda} style={{ '--giro': `${giro * 40}deg` } as CSSProperties} aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <div className={estilos.ventana} aria-label={`Combinación: ${actual.map((v) => (v === null ? 'vacío' : nombre(simbolos[v]))).join(', ')}`}>
                {actual.map((v, i) => (
                  <button
                    key={`${i}-${v}`}
                    type="button"
                    className={`${estilos.rodillo} ${v !== null ? estilos.puesto : ''} ${v === null && actual.indexOf(null) === i ? estilos.siguiente : ''}`}
                    onClick={() => quitar(i)}
                    disabled={bloqueado || v === null}
                    aria-label={v === null ? `Lugar ${i + 1} vacío` : `Quitar ${nombre(simbolos[v])} del lugar ${i + 1}`}
                  >
                    {v !== null && <Sprite dibujo={simbolos[v]} className={estilos.simboloRodillo} />}
                  </button>
                ))}
              </div>
              <span className={`${estilos.foco} ${estado === 'trabada' ? estilos.focoRojo : abierta ? estilos.focoVerde : ''}`} aria-hidden="true" />
            </div>
          </div>

          <p className={estilos.ultimoIntento} aria-live="polite" key={historial.length}>
            {ultimo && !abierta ? (
              <>
                <span>Intento {historial.length}:</span>{' '}
                <span className={estilos.parte}>
                  <Sprite dibujo={corazonChico} className={estilos.pin} /> {ultimo.pista.exactos} en su lugar
                </span>
                <span className={estilos.parte}>
                  <Sprite dibujo={estrellaChica} className={estilos.pin} /> {ultimo.pista.cerca} en otro lugar
                </span>
                <span className={estilos.parte}>
                  <Sprite dibujo={cruzChica} className={estilos.pin} /> {largo - ultimo.pista.exactos - ultimo.pista.cerca} no va
                </span>
              </>
            ) : abierta ? (
              '¡Clic! Esa era la combinación.'
            ) : (
              'Elige los símbolos y gira la manija.'
            )}
          </p>

          {estado === 'trabada' ? (
            <div className={estilos.trabada}>
              <p>Se trabó la caja y la combinación cambió. Respira y vuelve a intentarlo.</p>
              <BotonPixel onClick={otraVez} sonido={false}>
                Otra vez
              </BotonPixel>
            </div>
          ) : (
            <>
              <div className={estilos.teclado} role="group" aria-label="Símbolos">
                {simbolos.map((s, i) => (
                  <button
                    key={s}
                    type="button"
                    className={estilos.simbolo}
                    style={{ '--i': i } as CSSProperties}
                    onClick={() => poner(i)}
                    disabled={bloqueado || lleno || (!repetidos && usados.has(i))}
                    aria-label={nombre(s)}
                    data-simbolo={i}
                  >
                    <Sprite dibujo={s} className={estilos.spriteSimbolo} />
                    <small>{i + 1}</small>
                  </button>
                ))}
              </div>
              <div className={estilos.acciones}>
                <BotonPixel variante="noche" tamano="chico" onClick={() => quitar()} disabled={bloqueado || usados.size === 0} sonido={false}>
                  Borrar
                </BotonPixel>
                <BotonPixel onClick={probar} disabled={bloqueado || !lleno} sonido={false}>
                  Girar la manija
                </BotonPixel>
              </div>
            </>
          )}
        </div>

        <aside className={estilos.bitacora} aria-label="Intentos">
          <h3>Bitácora</h3>
          <ul className={estilos.leyenda}>
            <li>
              <span className={`${estilos.chip} ${estilos.chipLugar}`}>
                <Sprite dibujo={corazonChico} className={estilos.pin} />
              </span>
              <span>
                <b>En su lugar:</b> símbolo correcto en el lugar correcto
              </span>
            </li>
            <li>
              <span className={`${estilos.chip} ${estilos.chipOtro}`}>
                <Sprite dibujo={estrellaChica} className={estilos.pin} />
              </span>
              <span>
                <b>En otro lugar:</b> está en la caja, pero no ahí
              </span>
            </li>
            <li>
              <span className={`${estilos.chip} ${estilos.chipNo}`}>
                <Sprite dibujo={cruzChica} className={estilos.pin} />
              </span>
              <span>
                <b>No va:</b> ese símbolo no está en la caja
              </span>
            </li>
          </ul>
          <p className={estilos.ojo}>Los números cuentan símbolos, pero no dicen cuáles: eso lo deduces tú.</p>
          <ol className={estilos.filas}>
            {historial.map((f, n) => {
              const no = largo - f.pista.exactos - f.pista.cerca;
              return (
                <li
                  key={n}
                  className={`${estilos.fila} ${n === historial.length - 1 ? estilos.ultima : ''}`}
                  aria-label={`Intento ${n + 1}: ${f.pista.exactos} en su lugar, ${f.pista.cerca} en otro lugar`}
                >
                  <span className={estilos.numeroFila}>{n + 1}</span>
                  <span className={estilos.miniCombinacion}>
                    {f.intento.map((s, k) => (
                      <span key={k} className={estilos.casillaMini}>
                        <Sprite dibujo={simbolos[s]} className={estilos.mini} style={{ '--k': k } as CSSProperties} />
                      </span>
                    ))}
                  </span>
                  <span className={estilos.resultado}>
                    {[
                      { n: f.pista.exactos, dibujo: corazonChico, clase: estilos.chipLugar, texto: 'en su lugar' },
                      { n: f.pista.cerca, dibujo: estrellaChica, clase: estilos.chipOtro, texto: 'en otro lugar' },
                      { n: no, dibujo: cruzChica, clase: estilos.chipNo, texto: 'no va' },
                    ].map((c, k) => (
                      <span
                        key={k}
                        className={`${estilos.chip} ${c.clase} ${c.n === 0 ? estilos.chipCero : ''}`}
                        style={{ '--k': k } as CSSProperties}
                        title={`${c.n} ${c.texto}`}
                      >
                        <Sprite dibujo={c.dibujo} className={estilos.pin} />
                        <b>{c.n}</b>
                      </span>
                    ))}
                  </span>
                </li>
              );
            })}
            {!bloqueado && (
              <li className={`${estilos.fila} ${estilos.ahora}`} aria-label={`Intento ${historial.length + 1}, por armar`}>
                <span className={estilos.numeroFila}>{historial.length + 1}</span>
                <span className={estilos.miniCombinacion}>
                  {actual.map((v, k) => (
                    <span key={k} className={`${estilos.casillaMini} ${estilos.casillaVacia}`}>
                      {v !== null && <Sprite dibujo={simbolos[v]} className={estilos.mini} />}
                    </span>
                  ))}
                </span>
                <span className={estilos.armando}>armando...</span>
              </li>
            )}
          </ol>
          {historial.length === 0 && !bloqueado && <p className={estilos.vacia}>Aquí se anota cada intento.</p>}
          {!abierta && (
            <p className={estilos.restan}>
              {quedan > 0 ? `Te ${quedan === 1 ? 'queda 1 intento' : `quedan ${quedan} intentos`}` : 'Sin intentos'}
            </p>
          )}
        </aside>
        <CapaEfectos efectos={efectos} />
      </div>
      <Aviso texto={aviso} onReintentar={reintentar} />
    </Cabina>
  );
}
