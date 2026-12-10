import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { por } from '../ambientes';
import { Aviso, useEnvio, useJuego } from '../comun';
import estilos from './Ahorcado.module.css';

/**
 * mascara(s) llegan del servidor ("___ ____"): nunca las palabras. Con varias palabras se juegan
 * en orden y los pétalos se comparten: si se caen todos, se empieza otra vez desde la primera.
 * pistas_palabras: lo que se muestra arriba de cada palabra. max_errores: si no, según la dificultad.
 */
type Config = {
  enunciado: string;
  mascara: string;
  mascaras?: string[];
  pistas_palabras?: string[];
  max_errores?: number;
  vidas?: number;
};

const TECLADO = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const FRASES = ['Me quiere...', 'No me quiere...'];

/**
 * "Me quiere, no me quiere": cada letra que no está le quita un pétalo al girasol.
 * El servidor solo dice dónde está cada letra pedida.
 */
export default function Ahorcado({ config, enviarRespuesta, probarLetra, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const vidasMax = Math.min(10, Math.max(3, config.max_errores ?? config.vidas ?? por(dificultad, [8, 6, 4])));
  const mascaras = config.mascaras?.length ? config.mascaras : [config.mascara ?? ''];
  const total = mascaras.length;
  const [indice, setIndice] = useState(0);
  const mascara = mascaras[indice] ?? '';
  const [letras, setLetras] = useState<string[]>(() => [...(mascaras[0] ?? '')]);
  /** Palabras ya adivinadas, en orden: al final se mandan todas juntas. */
  const resueltas = useRef<string[]>([]);
  /** 'espera': ya se pidió y el servidor aún no responde. */
  const [usadas, setUsadas] = useState<Record<string, 'si' | 'no' | 'espera'>>({});
  const [vidas, setVidas] = useState(vidasMax);
  const [carita, setCarita] = useState<'feliz' | 'triste' | 'normal'>('normal');
  const [ronda, setRonda] = useState(0);
  const { aviso, setAviso, enviar } = useEnvio();
  const { efectos, lanzarEn } = useEfectos();
  const zona = useRef<HTMLDivElement>(null);
  const casillas = useRef<(HTMLSpanElement | null)[]>([]);
  // Las letras se revisan en orden, una tras otra: si escribe rápido, ninguna se pierde.
  const cola = useRef<Promise<void>>(Promise.resolve());
  const pedidas = useRef(new Set<string>());
  const juego = useRef({ letras: [...mascara], errores: 0, indice: 0 });
  const completa = letras.length > 0 && !letras.includes('_');
  const ultima = indice === total - 1;
  const perdio = vidas <= 0;
  useEffect(() => {
    if (!completa) return;
    tocar('combo');
    setCarita('feliz');
    const palabra = letras.join('');
    if (!ultima) {
      // Siguiente palabra: el teclado se limpia, los pétalos que quedan se mantienen.
      const t = window.setTimeout(() => {
        const sig = juego.current.indice + 1;
        resueltas.current = [...resueltas.current.slice(0, sig - 1), palabra];
        pedidas.current.clear();
        juego.current = { ...juego.current, letras: [...(mascaras[sig] ?? '')], indice: sig };
        setLetras(juego.current.letras);
        setUsadas({});
        setIndice(sig);
        setCarita('normal');
        tocar('abrir');
      }, 1100);
      return () => window.clearTimeout(t);
    }
    const todas = [...resueltas.current.slice(0, total - 1), palabra].join('|');
    const t = window.setTimeout(() => void enviar(() => enviarRespuesta(todas)), 900);
    return () => window.clearTimeout(t);
    // mascaras se arma en cada render; cambia solo si cambia la config
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completa, ultima, letras, total, enviar, enviarRespuesta]);

  useEffect(() => {
    if (carita === 'normal' || completa) return;
    const t = window.setTimeout(() => setCarita('normal'), 900);
    return () => window.clearTimeout(t);
  }, [carita, completa]);

  const probar = useCallback(
    (l: string) => {
      const letra = l.toLowerCase();
      const terminado = () => !juego.current.letras.includes('_') || juego.current.errores >= vidasMax;
      if (pedidas.current.has(letra) || terminado()) return;
      pedidas.current.add(letra);
      setUsadas((u) => ({ ...u, [letra]: 'espera' }));
      const olvidar = () => {
        pedidas.current.delete(letra);
        setUsadas((u) => {
          const resto = { ...u };
          delete resto[letra];
          return resto;
        });
      };
      cola.current = cola.current.then(async () => {
        // Puede haber terminado mientras esperaba su turno.
        if (terminado()) return olvidar();
        try {
          const pos = await probarLetra(letra, juego.current.indice);
          if (pos.length) {
            juego.current.letras = juego.current.letras.map((c, i) => (pos.includes(i) ? letra : c));
            tocar('moneda');
            setCarita('feliz');
            setLetras(juego.current.letras);
            setUsadas((u) => ({ ...u, [letra]: 'si' }));
            pos.forEach((p, k) =>
              window.setTimeout(() => lanzarEn(casillas.current[p], zona.current, { cantidad: 6, color: 'var(--girasol)' }), k * 90),
            );
          } else {
            juego.current.errores++;
            tocar('petalo');
            setCarita('triste');
            setUsadas((u) => ({ ...u, [letra]: 'no' }));
            setVidas(vidasMax - juego.current.errores);
          }
        } catch {
          olvidar();
          setAviso('No pude revisar esa letra. Prueba otra vez.');
        }
      });
    },
    [vidasMax, probarLetra, setAviso, lanzarEn],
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
    pedidas.current.clear();
    resueltas.current = [];
    juego.current = { letras: [...(mascaras[0] ?? '')], errores: 0, indice: 0 };
    setLetras(juego.current.letras);
    setIndice(0);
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
      como={
        total > 1
          ? `Adivina ${total} palabras, una tras otra. Cada letra que no está le quita un pétalo al girasol, y los pétalos no vuelven entre palabras: si se caen todos, empiezas desde la primera.`
          : 'Adivina la palabra letra por letra. Cada letra que no está le quita un pétalo al girasol.'
      }
      enunciado={config.pistas_palabras?.[indice] ?? config.enunciado}
      hud={
        <>
          {total > 1 && <Dato etiqueta="Palabra" valor={`${indice + 1}/${total}`} />}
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
          {perdio ? 'No me quiere...' : completa ? (ultima ? '¡Me quiere!' : '¡Una más!') : perdidos > 0 ? FRASES[(perdidos - 1) % 2] : ' '}
        </p>
      </div>

      <div ref={zona} className={estilos.zona}>
        <p
          key={`${ronda}-${indice}`}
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
          <p>
            Se cayeron todos los pétalos. Tranquila, le crecen de nuevo
            {total > 1 ? ', pero vuelves a la primera palabra.' : '.'}
          </p>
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
                    className={`${estilos.tecla} ${estado && estado !== 'espera' ? estilos[estado] : ''}`}
                    disabled={!!estado || completa}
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
