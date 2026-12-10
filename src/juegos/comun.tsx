import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type RefObject } from 'react';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { tocar } from '../hooks/useSonido';
import type { Resultado } from '../tipos';
import type { Dificultad } from './ambientes';
import estilos from './comun.module.css';
import { CapaEfectos, useEfectos } from './efectos/Efectos';

const ACIERTOS = ['¡Eso!', '¡Bien ahí!', '¡Exacto!', '¡Esa es!'];
let aciertos = 0;
const textoAcierto = () => ACIERTOS[aciertos++ % ACIERTOS.length];

const sinMovimiento = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Pequeño salto del campo con cada letra: se siente que escribe en algo vivo. */
function latido(el: HTMLElement | null) {
  if (!el || sinMovimiento()) return;
  el.animate(
    [{ transform: 'none' }, { transform: 'translateY(-2px) scale(1.012)' }, { transform: 'none' }],
    { duration: 160, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
  );
}

/** Lo que Dia.tsx sabe del día y los juegos necesitan: su dificultad y su decorado. */
export const ContextoJuego = createContext<{ dificultad: Dificultad; ambiente: string | null }>({
  dificultad: 'facil',
  ambiente: null,
});

export const useJuego = () => useContext(ContextoJuego);

/** ¿Falta completar este texto o archivo? */
export const pendiente = (texto: unknown) => typeof texto === 'string' && texto.includes('TODO');

/** "media/x.webp" → "/media/x.webp" (las vistas no viven en la raíz). */
export function rutaMedia(src: string): string {
  return /^(https?:|data:|blob:|\/)/.test(src) ? src : `/${src}`;
}

const FALLOS = ['Mmm, no es esa.', 'Casi, pero no.', 'Prueba otra vez.', 'Esa no. Tú puedes.', 'Uy, frío frío.', 'Nop. Otra más.'];

const TEMBLOR: Keyframe[] = [
  { transform: 'none' },
  { transform: 'translate(-6px, 2px) rotate(-0.6deg)' },
  { transform: 'translate(5px, -2px) rotate(0.5deg)' },
  { transform: 'translate(-3px, 1px)' },
  { transform: 'translate(2px, 0)' },
  { transform: 'none' },
];

/**
 * Sacude un elemento cada vez que cambia `contador` (sin desmontarlo:
 * así el juego no pierde su estado ni el campo pierde el foco).
 */
export function useSacudir(ref: RefObject<HTMLElement | null>, contador: number) {
  useEffect(() => {
    if (!contador || !ref.current) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    ref.current.animate(TEMBLOR, { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }, [contador, ref]);
}

export function Enunciado({ children }: { children: ReactNode }) {
  return <h2 className={estilos.enunciado}>{children}</h2>;
}

/** Estado común de envío: bloquea dobles toques y muestra un aviso si falla. */
export function useEnvio() {
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [sacudida, setSacudida] = useState(0);
  /** Si el envío falló por la red, el mismo envío para el botón "Reintentar". */
  const [pendienteDe, setPendienteDe] = useState<(() => Promise<Resultado>) | null>(null);
  const fallos = useRef(0);

  const enviar = useCallback(async (accion: () => Promise<Resultado>): Promise<Resultado | null> => {
    setEnviando(true);
    setAviso(null);
    setPendienteDe(null);
    try {
      const r = await accion();
      if (r.error) {
        setAviso(r.error);
        setPendienteDe(() => accion);
        tocar('error');
      } else if (!r.correcto) {
        setAviso(FALLOS[fallos.current++ % FALLOS.length]);
        setSacudida((s) => s + 1);
        tocar('error');
      }
      return r;
    } finally {
      setEnviando(false);
    }
  }, []);

  /** Solo existe tras un error de red: vuelve a mandar lo mismo (para juegos que envían solos al terminar). */
  const reintentar = pendienteDe && !enviando ? () => void enviar(pendienteDe) : undefined;

  return { enviando, aviso, setAviso, sacudida, enviar, reintentar };
}

export function Aviso({ texto, onReintentar }: { texto: string | null; onReintentar?: () => void }) {
  return (
    <div className={estilos.zonaAviso}>
      <p className={estilos.aviso} role="status" aria-live="polite">
        {texto ?? ''}
      </p>
      {onReintentar && (
        <BotonPixel tamano="chico" variante="noche" onClick={onReintentar}>
          Reintentar
        </BotonPixel>
      )}
    </div>
  );
}

type PropsEntrada = {
  placeholder?: string;
  etiqueta?: string;
  boton?: string;
  /** Estilo del campo: pantalla (letras de luz), papel o boleto. */
  variante?: 'pantalla' | 'papel' | 'boleto';
  enviar: (texto: string) => Promise<Resultado>;
  /** Para que el juego reaccione (el búho asiente, el telón se cierra...). */
  onResultado?: (r: Resultado) => void;
};

/** Campo de texto + "Probar". Lo usan Pregunta, Acertijo, Emojis, Canción. */
export function EntradaRespuesta({
  placeholder,
  etiqueta = 'Tu respuesta',
  boton = 'Probar',
  variante = 'pantalla',
  enviar: enviarRespuesta,
  onResultado,
}: PropsEntrada) {
  const [texto, setTexto] = useState('');
  const [bien, setBien] = useState(false);
  const { enviando, aviso, sacudida, enviar } = useEnvio();
  const id = useId();
  const marco = useRef<HTMLDivElement>(null);
  const formulario = useRef<HTMLFormElement>(null);
  const { efectos, lanzarEn } = useEfectos();
  useSacudir(marco, sacudida);

  async function alEnviar(e: FormEvent) {
    e.preventDefault();
    if (!texto.trim() || enviando) return;
    const r = await enviar(() => enviarRespuesta(texto));
    if (r) onResultado?.(r);
    if (r?.correcto) {
      setBien(true);
      lanzarEn(marco.current, formulario.current, { texto: textoAcierto(), cantidad: 16, grande: true, color: 'var(--girasol)' });
    } else if (r && !r.error) {
      setTexto('');
      lanzarEn(marco.current, formulario.current, { cantidad: 6, color: 'var(--fresa)' });
    }
  }

  return (
    <form ref={formulario} className={`${estilos.entrada} ${estilos.conEfectos} ${estilos[variante]}`} onSubmit={alEnviar}>
      <label className="solo-lector" htmlFor={id}>
        {etiqueta}
      </label>
      <div ref={marco} className={`${estilos.marcoCampo} ${bien ? estilos.bien : ''}`}>
        <span className={estilos.indicador} aria-hidden="true">
          &gt;
        </span>
        <input
          id={id}
          className={estilos.campo}
          value={texto}
          onChange={(e) => {
            if (e.target.value.length > texto.length) {
              tocar('letra');
              latido(marco.current);
            }
            setTexto(e.target.value);
          }}
          placeholder={placeholder ?? 'Escribe aquí'}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={200}
          enterKeyHint="send"
          readOnly={bien}
        />
      </div>
      <BotonPixel type="submit" disabled={enviando || !texto.trim() || bien} sonido={false}>
        {enviando ? '...' : boton}
      </BotonPixel>
      <Aviso texto={aviso} />
      <CapaEfectos efectos={efectos} />
    </form>
  );
}

type PropsOpciones = {
  opciones: string[];
  enviar: (texto: string) => Promise<Resultado>;
  onResultado?: (r: Resultado, opcion: string) => void;
  /** Dos columnas aunque la pantalla sea angosta (opciones cortas). */
  compactas?: boolean;
  /** Algo antes del texto de cada opción (muestras de color, un sprite). */
  decorar?: (opcion: string) => ReactNode;
};

const LETRAS = 'ABCDEFGH';

/** Botones de opción con su letra: los incorrectos se rompen y quedan inactivos. */
export function Opciones({ opciones, enviar: enviarRespuesta, onResultado, compactas, decorar }: PropsOpciones) {
  // Por posición: dos opciones pueden tener el mismo texto mientras sean TODO.
  const [descartadas, setDescartadas] = useState<number[]>([]);
  const [elegida, setElegida] = useState<number | null>(null);
  const [acertada, setAcertada] = useState<number | null>(null);
  const { enviando, aviso, enviar } = useEnvio();
  const caja = useRef<HTMLDivElement>(null);
  const { efectos, lanzarEn } = useEfectos();

  async function elegir(i: number, boton: HTMLElement) {
    if (enviando || acertada !== null) return;
    const o = opciones[i];
    tocar('click');
    setElegida(i);
    const r = await enviar(() => enviarRespuesta(o));
    setElegida(null);
    if (!r) return;
    onResultado?.(r, o);
    if (r.correcto) {
      setAcertada(i);
      lanzarEn(boton, caja.current, { texto: textoAcierto(), cantidad: 16, grande: true, color: 'var(--girasol)' });
    } else if (!r.error) {
      setDescartadas((d) => [...d, i]);
      lanzarEn(boton, caja.current, { cantidad: 6, color: 'var(--fresa)' });
    }
  }

  return (
    <div ref={caja} className={estilos.conEfectos}>
      <div className={`${estilos.opciones} ${compactas ? estilos.compactas : ''}`}>
        {opciones.map((o, i) => {
          const fuera = descartadas.includes(i);
          const clase = [
            estilos.opcion,
            fuera ? estilos.descartada : '',
            elegida === i ? estilos.pensando : '',
            acertada === i ? estilos.acertada : '',
            acertada !== null && acertada !== i ? estilos.apagada : '',
          ].join(' ');
          return (
            <button
              key={`${i}-${o}`}
              type="button"
              className={clase}
              style={{ '--i': i } as CSSProperties}
              disabled={enviando || fuera || acertada !== null}
              onClick={(e) => elegir(i, e.currentTarget)}
            >
              <span className={estilos.letraOpcion}>{LETRAS[i] ?? i + 1}</span>
              {decorar?.(o)}
              <span className={estilos.textoOpcion}>{o}</span>
              {fuera && <span className={estilos.grieta} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <Aviso texto={aviso} />
      <CapaEfectos efectos={efectos} />
    </div>
  );
}

export { aleatorio, barajar, semillaDe } from './azar';
