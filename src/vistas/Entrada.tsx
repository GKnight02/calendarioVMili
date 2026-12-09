import { useState, type CSSProperties, type FormEvent } from 'react';
import { api, mensajeDeError } from '../api/cliente';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { Dialogo } from '../componentes/Dialogo/Dialogo';
import { Sprite } from '../sprites/Sprite';
import { tocar } from '../hooks/useSonido';
import estilos from './Entrada.module.css';

/** Puerta de entrada: la frase secreta crea una sesión de 60 días (cookie del servidor). */
export function Entrada({ onEntrar }: { onEntrar: () => void }) {
  const [frase, setFrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [intento, setIntento] = useState(0);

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
    <main className={estilos.entrada}>
      <div className={estilos.escenario}>
        <span className={estilos.orbita} aria-hidden="true">
          {[0, 60, 120, 180, 240, 300].map((a) => (
            <span key={a} style={{ '--a': `${a}deg` } as CSSProperties} />
          ))}
        </span>
        <Sprite dibujo="regalo" className={estilos.regalo} titulo="Una cajita de regalo" />
        <div className={estilos.suelo} />
      </div>

      <h1 className={estilos.titulo}>
        Para <em>Milagros</em>
      </h1>
      <p className={estilos.sub}>25 cajitas, una por día</p>

      <Dialogo
        texto="Hola. Esto lo hice para ti. Para entrar, escribe nuestra frase secreta."
        personaje="girasol"
        className={estilos.dialogo}
      />

      <form className={estilos.form} onSubmit={entrar}>
        <label htmlFor="frase" className={estilos.label}>
          La frase
        </label>
        <input
          id="frase"
          key={intento}
          className={`${estilos.campo} ${intento ? 'temblar' : ''}`}
          value={frase}
          onChange={(e) => setFrase(e.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="escríbela aquí"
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
