import { useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { api, mensajeDeError } from '../api/cliente';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { Dialogo } from '../componentes/Dialogo/Dialogo';
import { Flotantes, type PiezaFlotante } from '../componentes/Flotantes/Flotantes';
import { Sprite } from '../sprites/Sprite';
import { usePuntero } from '../hooks/usePuntero';
import { tocar } from '../hooks/useSonido';
import estilos from './Entrada.module.css';

/** Sprites que flotan a los lados, a distintas profundidades (los lejanos se mueven poco con el puntero). */
const FLOTANTES: PiezaFlotante[] = [
  { sprite: 'girasol', x: 8, y: 18, prof: 34, escala: 3, dur: 7 },
  { sprite: 'estrella', x: 86, y: 14, prof: 18, escala: 2, dur: 5, gira: true },
  { sprite: 'corazon', x: 14, y: 62, prof: 48, escala: 3, dur: 6 },
  { sprite: 'mariposa', x: 82, y: 52, prof: 40, escala: 3, dur: 8 },
  { sprite: 'estrella', x: 5, y: 40, prof: 12, escala: 1, dur: 4, gira: true },
  { sprite: 'rosa', x: 90, y: 80, prof: 56, escala: 3, dur: 7 },
  { sprite: 'estrella', x: 74, y: 30, prof: 10, escala: 1, dur: 5 },
  { sprite: 'tulipan', x: 20, y: 86, prof: 52, escala: 3, dur: 9 },
];

/** Chispas que suben desde la base del regalo: posición, retraso y duración repartidas a mano. */
const CHISPAS = Array.from({ length: 14 }, (_, i) => ({
  x: ((i * 29 + 7) % 90) - 45,
  dur: 3.2 + ((i * 5) % 7) * 0.45,
  retraso: -((i * 7) % 11) * 0.5,
  grande: i % 4 === 0,
}));

const LETRAS = Array.from('Milagros');

/** Puerta de entrada: la frase secreta crea una sesión de 60 días (cookie del servidor). */
export function Entrada({ onEntrar }: { onEntrar: () => void }) {
  const [frase, setFrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [intento, setIntento] = useState(0);
  const raiz = useRef<HTMLElement>(null);
  usePuntero(raiz);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    if (!frase.trim() || enviando) return;
    setEnviando(true);
    setError(null);
    try {
      await api.entrar(frase);
      tocar('abrir');
      onEntrar();
    } catch (err) {
      tocar('error');
      setError(mensajeDeError(err));
      setIntento((i) => i + 1);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main ref={raiz} className={estilos.entrada}>
      <Flotantes piezas={FLOTANTES} className={estilos.flotantes} />

      <div className={estilos.escenario}>
        <span className={estilos.ondas} aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <span className={estilos.disco} aria-hidden="true" />
        <span className={estilos.chispas} aria-hidden="true">
          {CHISPAS.map((c, i) => (
            <span
              key={i}
              className={c.grande ? estilos.chispaGrande : undefined}
              style={{ '--x': `${c.x}px`, '--dur': `${c.dur}s`, '--retraso': `${c.retraso}s` } as CSSProperties}
            />
          ))}
        </span>
        <span className={estilos.orbita} aria-hidden="true">
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <span key={a} style={{ '--a': `${a}deg` } as CSSProperties} />
          ))}
        </span>
        <span className={`${estilos.orbita} ${estilos.orbitaContraria}`} aria-hidden="true">
          {[0, 90, 180, 270].map((a) => (
            <span key={a} style={{ '--a': `${a}deg` } as CSSProperties} />
          ))}
        </span>
        <Sprite dibujo="regalo" className={estilos.regalo} titulo="Una cajita de regalo" />
        <div className={estilos.suelo} />
      </div>

      <h1 className={estilos.titulo} aria-label="Para Milagros">
        <span className={estilos.para} aria-hidden="true">
          Para
        </span>{' '}
        <em aria-hidden="true">
          {LETRAS.map((l, i) => (
            <span key={i} className={estilos.letra} style={{ '--i': i } as CSSProperties}>
              {l}
            </span>
          ))}
        </em>
      </h1>
      <p className={estilos.sub}>
        <Sprite dibujo="estrella" escala={1} className={estilos.adornoSub} />
        25 cajitas, una por día
        <Sprite dibujo="estrella" escala={1} className={`${estilos.adornoSub} ${estilos.adornoSubB}`} />
      </p>

      <Dialogo
        texto="Hola. Esto lo hice para ti. Para entrar, dime: ¿cómo se llama el peluche rosa que te cuida cada noche mientras duermes?"
        personaje="girasol"
        className={estilos.dialogo}
      />

      <form className={estilos.form} onSubmit={entrar}>
        <div className={estilos.etiqueta}>
          <Sprite dibujo="candado" escala={2} className={`${estilos.candado} ${intento ? estilos.candadoError : ''}`} key={`c${intento}`} />
          <label htmlFor="frase" className={estilos.label}>
            Su nombre
          </label>
        </div>
        <input
          id="frase"
          key={intento}
          className={`${estilos.campo} ${intento ? 'temblar' : ''}`}
          value={frase}
          onChange={(e) => setFrase(e.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="escribe su nombre"
          enterKeyHint="go"
        />
        <BotonPixel type="submit" tamano="grande" ancho disabled={enviando || !frase.trim()} sonido={false}>
          {enviando ? 'Abriendo...' : 'Entrar'}
        </BotonPixel>
        <p className={estilos.error} role="alert">
          {error ?? ''}
        </p>
      </form>
    </main>
  );
}
