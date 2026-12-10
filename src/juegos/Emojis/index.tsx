import { useState, type CSSProperties } from 'react';
import type { PropsJuego, Resultado } from '../../tipos';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { EntradaRespuesta, pendiente } from '../comun';
import estilos from './Emojis.module.css';

type Pelicula = { emojis: string; placeholder?: string };

/**
 * Una película (emojis) o varias (peliculas): con varias, escribe una por una y al final se
 * manda todo junto, unido por "|". Si falla, el servidor dice qué funciones están bien.
 */
type Config = { enunciado: string; emojis?: string; peliculas?: Pelicula[]; placeholder?: string; categoria?: string };

/** Separa en grafemas (un emoji con tono o con ZWJ cuenta como uno). */
function grafemas(texto: string): string[] {
  const S = (Intl as unknown as { Segmenter?: new (l: string, o: object) => { segment: (t: string) => Iterable<{ segment: string }> } }).Segmenter;
  if (S) return [...new S('es', { granularity: 'grapheme' }).segment(texto)].map((s) => s.segment).filter((s) => s.trim());
  return [...texto].filter((s) => s.trim());
}

/** Cine: se abre el telón y los emojis aparecen en la pantalla. Los emojis son contenido, no interfaz. */
export default function Emojis({ config, enviarRespuesta, dia }: PropsJuego<Config>) {
  const peliculas: Pelicula[] = config.peliculas?.length
    ? config.peliculas
    : [{ emojis: config.emojis ?? '', placeholder: config.placeholder }];
  const total = peliculas.length;
  const [actual, setActual] = useState(0);
  const [textos, setTextos] = useState<string[]>(() => peliculas.map(() => ''));
  const [bien, setBien] = useState<boolean[]>(() => peliculas.map(() => false));
  const [estado, setEstado] = useState<{ tipo: 'bien' | 'mal'; n: number } | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [ronda, setRonda] = useState(0);
  const peli = peliculas[actual];
  const lista = pendiente(peli?.emojis) ? [] : grafemas(peli?.emojis ?? '');

  /** La siguiente función que falta escribir (después de i), o null si ya están todas. */
  const siguienteVacia = (i: number, ts: string[]) => {
    for (let k = 1; k <= total; k++) {
      const j = (i + k) % total;
      if (!bien[j] && !ts[j].trim()) return j;
    }
    return null;
  };
  const quedaOtra = siguienteVacia(actual, textos.map((t, i) => (i === actual ? 'x' : t))) !== null;

  function alResultado(r: Resultado) {
    if (r.error) return;
    if (r.correcto) {
      setNota(null);
      setEstado((e) => ({ tipo: 'bien', n: (e?.n ?? 0) + 1 }));
      return;
    }
    setEstado((e) => ({ tipo: 'mal', n: (e?.n ?? 0) + 1 }));
    if (total < 2 || !r.partes) return;
    // Las que ya están bien se quedan; las otras se vuelven a escribir.
    const partes = r.partes;
    setBien(partes);
    setTextos((ts) => ts.map((t, i) => (partes[i] ? t : '')));
    const malas = partes.flatMap((ok, i) => (ok ? [] : [i]));
    const aciertos = total - malas.length;
    setNota(
      aciertos
        ? `Acertaste ${aciertos} de ${total}. Revisa ${malas.length === 1 ? `la función ${malas[0] + 1}` : `las funciones ${malas.map((m) => m + 1).join(' y ')}`}.`
        : 'Ninguna todavía. Mira bien los emojis.',
    );
    setActual(malas[0] ?? 0);
    setRonda((x) => x + 1);
  }

  /** Con varias películas: guarda esta y pasa a la que falta; con la última, manda todas. */
  async function enviarParte(texto: string): Promise<Resultado> {
    if (total < 2) return enviarRespuesta(texto);
    const ts = textos.map((t, i) => (i === actual ? texto : t));
    setTextos(ts);
    const j = siguienteVacia(actual, ts);
    if (j !== null) {
      tocar('paso');
      setActual(j);
      setRonda((x) => x + 1);
      return { correcto: true, intentos: 0, pistas: [], vale: null };
    }
    return enviarRespuesta(ts.join('|'));
  }

  function irA(i: number) {
    if (i === actual || estado?.tipo === 'bien') return;
    tocar('click');
    setActual(i);
    setRonda((x) => x + 1);
  }

  return (
    <Cabina
      tema="cine"
      nombre="Función de cine"
      icono="estrella"
      dia={dia}
      como={
        total > 1
          ? `Hoy hay ${total} funciones. Mira los emojis de cada una, escribe la película y, cuando tengas todas, se revisan juntas.`
          : 'Mira los emojis en la pantalla y adivina de qué se trata.'
      }
      hud={
        total > 1 ? (
          <Dato etiqueta="Bien" valor={`${bien.filter(Boolean).length}/${total}`} />
        ) : undefined
      }
    >
      <p className={estilos.cartelera}>
        <span>{config.categoria ?? 'En cartelera'}</span>
        {config.enunciado}
      </p>
      {total > 1 && (
        <div className={estilos.funciones} role="tablist" aria-label="Funciones">
          {peliculas.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === actual}
              className={[
                estilos.funcion,
                i === actual ? estilos.funcionActual : '',
                bien[i] ? estilos.funcionBien : textos[i].trim() ? estilos.funcionEscrita : '',
              ].join(' ')}
              style={{ '--i': i } as CSSProperties}
              onClick={() => irA(i)}
            >
              <span>Función {i + 1}</span>
              <small>{bien[i] ? '¡Esa sí!' : textos[i].trim() ? textos[i] : '???'}</small>
            </button>
          ))}
        </div>
      )}
      <div className={`${estilos.sala} ${estado?.tipo === 'bien' ? estilos.terminada : ''}`}>
        <span className={estilos.haz} aria-hidden="true" />
        <div
          key={`${estado?.tipo === 'mal' ? estado.n : 0}-${actual}`}
          className={`${estilos.pantalla} ${estado?.tipo === 'mal' ? estilos.interferencia : ''}`}
        >
          <span className={estilos.cinta} aria-hidden="true" />
          {estado?.tipo === 'bien' ? (
            <p className={estilos.fin}>Fin</p>
          ) : (
            <p className={estilos.emojis} aria-label={`Emojis: ${peli?.emojis ?? ''}`}>
              {lista.length ? (
                lista.map((e, i) => (
                  <span key={i} style={{ '--i': i } as CSSProperties}>
                    {e}
                  </span>
                ))
              ) : (
                <span className={estilos.todo}>TODO: emojis de la película</span>
              )}
            </p>
          )}
          <span className={`${estilos.cinta} ${estilos.cintaAbajo}`} aria-hidden="true" />
        </div>
        <span className={`${estilos.telon} ${estilos.izq}`} aria-hidden="true" />
        <span className={`${estilos.telon} ${estilos.der}`} aria-hidden="true" />
        <span className={estilos.cenefa} aria-hidden="true" />
        <span className={estilos.butacas} aria-hidden="true" />
      </div>
      {nota && (
        <p className={estilos.nota} role="status">
          {nota}
        </p>
      )}
      {bien[actual] && total > 1 ? (
        <p className={estilos.nota}>Esta ya la tienes. Elige otra función.</p>
      ) : (
        <EntradaRespuesta
          key={`${actual}-${ronda}`}
          variante="boleto"
          etiqueta={total > 1 ? `Película de la función ${actual + 1}` : 'Nombre de la película'}
          placeholder={peli?.placeholder ?? config.placeholder ?? 'nombre de la peli'}
          boton={total > 1 && quedaOtra ? 'Siguiente' : 'Probar'}
          enviar={enviarParte}
          onResultado={(r) => {
            // "Siguiente" no pasa por el servidor: solo cuenta el envío de verdad.
            if (total < 2 || r.intentos > 0 || r.vale || r.error) alResultado(r);
          }}
        />
      )}
    </Cabina>
  );
}
