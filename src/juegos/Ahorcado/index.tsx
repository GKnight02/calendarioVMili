import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, useEnvio } from '../comun';
import estilos from './Ahorcado.module.css';

/** mascara llega del servidor ("___ ____"): nunca la palabra. */
type Config = { enunciado: string; mascara: string; vidas?: number };

const TECLADO = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const FRASES = ['Me quiere...', 'No me quiere...'];

/**
 * "Me quiere, no me quiere": cada letra que no está le quita un pétalo al girasol.
 * El servidor solo dice dónde está cada letra pedida.
 */
export default function Ahorcado({ config, enviarRespuesta, probarLetra, dia }: PropsJuego<Config>) {
  const vidasMax = Math.min(10, Math.max(3, config.vidas ?? 6));
  const mascara = config.mascara ?? '';
  const [letras, setLetras] = useState<string[]>(() => [...mascara]);
  const [usadas, setUsadas] = useState<Record<string, 'si' | 'no'>>({});
  const [vidas, setVidas] = useState(vidasMax);
  const [ocupado, setOcupado] = useState(false);
  const [carita, setCarita] = useState<'feliz' | 'triste' | 'normal'>('normal');
  const [ronda, setRonda] = useState(0);
  const { aviso, setAviso, enviar } = useEnvio();
  const { efectos, lanzarEn } = useEfectos();
  const zona = useRef<HTMLDivElement>(null);
  const casillas = useRef<(HTMLSpanElement | null)[]>([]);
  const completa = letras.length > 0 && !letras.includes('_');
  const perdio = vidas <= 0;

  useEffect(() => {
    if (!completa) return;
    tocar('combo');
    setCarita('feliz');
    const t = window.setTimeout(() => void enviar(() => enviarRespuesta(letras.join(''))), 900);
    return () => window.clearTimeout(t);
  }, [completa, letras, enviar, enviarRespuesta]);

  useEffect(() => {
    if (carita === 'normal' || completa) return;
    const t = window.setTimeout(() => setCarita('normal'), 900);
    return () => window.clearTimeout(t);
  }, [carita, completa]);

  const probar = useCallback(
    async (l: string) => {
      const letra = l.toLowerCase();
      if (ocupado || usadas[letra] || perdio || completa) return;
      setOcupado(true);
      try {
        const pos = await probarLetra(letra);
        if (pos.length) {
          tocar('moneda');
          setCarita('feliz');
          setLetras((ls) => ls.map((c, i) => (pos.includes(i) ? letra : c)));
          setUsadas((u) => ({ ...u, [letra]: 'si' }));
          pos.forEach((p, k) =>
            window.setTimeout(() => lanzarEn(casillas.current[p], zona.current, { cantidad: 6, color: 'var(--girasol)' }), k * 90),
          );
        } else {
          tocar('petalo');
          setCarita('triste');
          setUsadas((u) => ({ ...u, [letra]: 'no' }));
          setVidas((v) => v - 1);
        }
      } catch {
        setAviso('No pude revisar esa letra. Prueba otra vez.');
      } finally {
        setOcupado(false);
      }
    },
    [ocupado, usadas, perdio, completa, probarLetra, setAviso, lanzarEn],
  );

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[a-zñ]$/i.test(e.key)) void probar(e.key === 'ñ' || e.key === 'Ñ' ? 'n' : e.key);
    }
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [probar]);

  function reiniciar() {
    tocar('abrir');
    setLetras([...mascara]);
    setUsadas({});
    setVidas(vidasMax);
    setCarita('normal');
    setRonda((r) => r + 1);
  }

  const perdidos = vidasMax - vidas;
  const animo = completa ? 'feliz' : perdio ? 'triste' : vidas <= 2 ? 'nervioso' : carita;

  return (
    <Cabina
      tema="jardin"
      nombre="Me quiere..."
      icono="girasol"
      dia={dia}
      como="Adivina la palabra letra por letra. Cada letra que no está le quita un pétalo al girasol."
      enunciado={config.enunciado}
      hud={
        <>
          <Dato etiqueta="Pétalos" valor={`${vidas}/${vidasMax}`} alerta={vidas <= 2 && !perdio} />
          <Dato etiqueta="Letras" valor={`${letras.filter((c) => c !== '_' && c !== ' ').length}/${letras.filter((c) => c !== ' ').length}`} />
        </>
      }
    >
      <div className={estilos.escena} key={ronda}>
        <div className={`${estilos.flor} ${completa ? estilos.florece : ''}`} aria-hidden="true">
          {Array.from({ length: vidasMax }, (_, i) => (
            <span
              key={i}
              className={`${estilos.petalo} ${i < perdidos ? estilos.cae : ''}`}
              style={{ '--a': `${(360 / vidasMax) * i}deg`, '--i': i } as CSSProperties}
            />
          ))}
          <span className={`${estilos.centro} ${estilos[animo]}`}>
            <span className={estilos.ojo} />
            <span className={`${estilos.ojo} ${estilos.ojoDer}`} />
            <span className={estilos.boca} />
          </span>
        </div>
        <span className={estilos.tallo} aria-hidden="true">
          <span className={estilos.hojita} />
          <span className={`${estilos.hojita} ${estilos.hojitaDer}`} />
        </span>
        <p className={estilos.susurro} aria-hidden="true">
          {perdio ? 'No me quiere...' : completa ? '¡Me quiere!' : perdidos > 0 ? FRASES[(perdidos - 1) % 2] : ' '}
        </p>
      </div>

      <div ref={zona} className={estilos.zona}>
        <p
          className={estilos.palabra}
          aria-label={letras.map((c) => (c === '_' ? 'hueco' : c === ' ' ? 'espacio' : c)).join(', ')}
        >
          {letras.map((c, i) =>
            c === ' ' ? (
              <span key={i} className={estilos.espacio} />
            ) : (
              <span
                key={i}
                ref={(el) => {
                  casillas.current[i] = el;
                }}
                className={`${estilos.casilla} ${c !== '_' ? estilos.revelada : ''}`}
                style={{ '--i': i } as CSSProperties}
              >
                {c === '_' ? '' : c.toUpperCase()}
              </span>
            ),
          )}
        </p>
        <CapaEfectos efectos={efectos} />
      </div>

      {perdio ? (
        <div className={estilos.perdio}>
          <p>Se cayeron todos los pétalos. Tranquila, le crecen de nuevo.</p>
          <BotonPixel onClick={reiniciar} sonido={false} variante="hoja">
            Otra vez
          </BotonPixel>
        </div>
      ) : (
        <div className={estilos.teclado}>
          {TECLADO.map((fila) => (
            <div key={fila} className={estilos.fila}>
              {[...fila].map((t) => {
                const estado = usadas[t.toLowerCase()];
                return (
                  <button
                    key={t}
                    type="button"
                    className={`${estilos.tecla} ${estado ? estilos[estado] : ''}`}
                    disabled={!!estado || ocupado || completa}
                    onClick={() => probar(t)}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
      <Aviso texto={aviso} />
    </Cabina>
  );
}
