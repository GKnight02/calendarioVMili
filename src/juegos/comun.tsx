import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type RefObject } from 'react';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { tocar } from '../hooks/useSonido';
import type { Resultado } from '../tipos';
import estilos from './comun.module.css';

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
  const fallos = useRef(0);

  const enviar = useCallback(async (accion: () => Promise<Resultado>): Promise<Resultado | null> => {
    setEnviando(true);
    setAviso(null);
    try {
      const r = await accion();
      if (r.error) {
        setAviso(r.error);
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

  return { enviando, aviso, setAviso, sacudida, enviar };
}

export function Aviso({ texto }: { texto: string | null }) {
  return (
    <p className={estilos.aviso} role="status" aria-live="polite">
      {texto ?? ''}
    </p>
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
  useSacudir(marco, sacudida);

  async function alEnviar(e: FormEvent) {
    e.preventDefault();
    if (!texto.trim() || enviando) return;
    const r = await enviar(() => enviarRespuesta(texto));
    if (r) onResultado?.(r);
    if (r?.correcto) setBien(true);
    else if (r && !r.error) setTexto('');
  }

  return (
    <form className={`${estilos.entrada} ${estilos[variante]}`} onSubmit={alEnviar}>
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
            if (e.target.value.length > texto.length) tocar('letra');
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
    </form>
  );
}

type PropsOpciones = {
  opciones: string[];
  enviar: (texto: string) => Promise<Resultado>;
  onResultado?: (r: Resultado, opcion: string) => void;
  /** Dos columnas aunque la pantalla sea angosta (opciones cortas). */
  compactas?: boolean;
};

const LETRAS = 'ABCDEFGH';

/** Botones de opción con su letra: los incorrectos se rompen y quedan inactivos. */
export function Opciones({ opciones, enviar: enviarRespuesta, onResultado, compactas }: PropsOpciones) {
  const [descartadas, setDescartadas] = useState<string[]>([]);
  const [elegida, setElegida] = useState<string | null>(null);
  const [acertada, setAcertada] = useState<string | null>(null);
  const { enviando, aviso, enviar } = useEnvio();

  async function elegir(o: string) {
    if (enviando || acertada) return;
    tocar('click');
    setElegida(o);
    const r = await enviar(() => enviarRespuesta(o));
    setElegida(null);
    if (!r) return;
    onResultado?.(r, o);
    if (r.correcto) setAcertada(o);
    else if (!r.error) setDescartadas((d) => [...d, o]);
  }

  return (
    <div>
      <div className={`${estilos.opciones} ${compactas ? estilos.compactas : ''}`}>
        {opciones.map((o, i) => {
          const fuera = descartadas.includes(o);
          const clase = [
            estilos.opcion,
            fuera ? estilos.descartada : '',
            elegida === o ? estilos.pensando : '',
            acertada === o ? estilos.acertada : '',
            acertada && acertada !== o ? estilos.apagada : '',
          ].join(' ');
          return (
            <button
              key={o}
              type="button"
              className={clase}
              style={{ '--i': i } as CSSProperties}
              disabled={enviando || fuera || !!acertada}
              onClick={() => elegir(o)}
            >
              <span className={estilos.letraOpcion}>{LETRAS[i] ?? i + 1}</span>
              <span className={estilos.textoOpcion}>{o}</span>
              {fuera && <span className={estilos.grieta} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <Aviso texto={aviso} />
    </div>
  );
}

/** Generador con semilla (para que el tablero sea siempre el mismo ese día). */
export function aleatorio(semilla: number) {
  let s = Math.abs(Math.floor(semilla)) % 2147483646 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function barajar<T>(lista: T[], azar: () => number = Math.random): T[] {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Semilla a partir de un texto. */
export function semillaDe(texto: string): number {
  let h = 7;
  for (const c of texto) h = (h * 31 + c.charCodeAt(0)) % 2147483646;
  return h || 1;
}
