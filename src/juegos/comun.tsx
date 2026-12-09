import { useCallback, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { tocar } from '../hooks/useSonido';
import type { Resultado } from '../tipos';
import estilos from './comun.module.css';

const FALLOS = ['Mmm, no es esa.', 'Casi, pero no.', 'Prueba otra vez.', 'Esa no. Tú puedes.'];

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
  enviar: (texto: string) => Promise<Resultado>;
};

/** Campo de texto + "Probar". Lo usan Pregunta, Acertijo, Emojis, Canción y César. */
export function EntradaRespuesta({ placeholder, etiqueta = 'Tu respuesta', boton = 'Probar', enviar: enviarRespuesta }: PropsEntrada) {
  const [texto, setTexto] = useState('');
  const { enviando, aviso, sacudida, enviar } = useEnvio();

  async function alEnviar(e: FormEvent) {
    e.preventDefault();
    if (!texto.trim() || enviando) return;
    const r = await enviar(() => enviarRespuesta(texto));
    if (r && !r.correcto) setTexto('');
  }

  return (
    <form className={estilos.entrada} onSubmit={alEnviar}>
      <label className="solo-lector" htmlFor="respuesta">
        {etiqueta}
      </label>
      <input
        id="respuesta"
        key={sacudida}
        className={`${estilos.campo} ${sacudida ? 'temblar' : ''}`}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder={placeholder ?? 'Escribe aquí'}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        maxLength={200}
        enterKeyHint="send"
      />
      <BotonPixel type="submit" disabled={enviando || !texto.trim()} sonido={false}>
        {enviando ? '...' : boton}
      </BotonPixel>
      <Aviso texto={aviso} />
    </form>
  );
}

type PropsOpciones = {
  opciones: string[];
  enviar: (texto: string) => Promise<Resultado>;
};

/** Botones de opción: los incorrectos se tachan y quedan inactivos. */
export function Opciones({ opciones, enviar: enviarRespuesta }: PropsOpciones) {
  const [descartadas, setDescartadas] = useState<string[]>([]);
  const { enviando, aviso, enviar } = useEnvio();

  async function elegir(o: string) {
    const r = await enviar(() => enviarRespuesta(o));
    if (r && !r.correcto && !r.error) setDescartadas((d) => [...d, o]);
  }

  return (
    <div>
      <div className={estilos.opciones}>
        {opciones.map((o) => (
          <BotonPixel
            key={o}
            variante={descartadas.includes(o) ? 'noche' : 'secundario'}
            disabled={enviando || descartadas.includes(o)}
            onClick={() => elegir(o)}
            className={descartadas.includes(o) ? estilos.descartada : ''}
            ancho
          >
            {o}
          </BotonPixel>
        ))}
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
