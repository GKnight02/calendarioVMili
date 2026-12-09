import { useState, type CSSProperties } from 'react';
import type { PropsJuego, Resultado } from '../../tipos';
import { Cabina } from '../Cabina/Cabina';
import { EntradaRespuesta, pendiente } from '../comun';
import estilos from './Emojis.module.css';

type Config = { enunciado: string; emojis: string; placeholder?: string; categoria?: string };

/** Separa en grafemas (un emoji con tono o con ZWJ cuenta como uno). */
function grafemas(texto: string): string[] {
  const S = (Intl as unknown as { Segmenter?: new (l: string, o: object) => { segment: (t: string) => Iterable<{ segment: string }> } }).Segmenter;
  if (S) return [...new S('es', { granularity: 'grapheme' }).segment(texto)].map((s) => s.segment).filter((s) => s.trim());
  return [...texto].filter((s) => s.trim());
}

/** Cine: se abre el telón y los emojis aparecen en la pantalla. Los emojis son contenido, no interfaz. */
export default function Emojis({ config, enviarRespuesta, dia }: PropsJuego<Config>) {
  const [estado, setEstado] = useState<{ tipo: 'bien' | 'mal'; n: number } | null>(null);
  const lista = pendiente(config.emojis) ? [] : grafemas(config.emojis ?? '');

  function alResultado(r: Resultado) {
    if (r.error) return;
    setEstado((e) => ({ tipo: r.correcto ? 'bien' : 'mal', n: (e?.n ?? 0) + 1 }));
  }

  return (
    <Cabina
      tema="cine"
      nombre="Función de cine"
      icono="estrella"
      dia={dia}
      como="Mira los emojis en la pantalla y adivina de qué se trata."
    >
      <p className={estilos.cartelera}>
        <span>{config.categoria ?? 'En cartelera'}</span>
        {config.enunciado}
      </p>
      <div className={`${estilos.sala} ${estado?.tipo === 'bien' ? estilos.terminada : ''}`}>
        <span className={estilos.haz} aria-hidden="true" />
        <div key={estado?.tipo === 'mal' ? estado.n : 0} className={`${estilos.pantalla} ${estado?.tipo === 'mal' ? estilos.interferencia : ''}`}>
          <span className={estilos.cinta} aria-hidden="true" />
          {estado?.tipo === 'bien' ? (
            <p className={estilos.fin}>Fin</p>
          ) : (
            <p className={estilos.emojis} aria-label={`Emojis: ${config.emojis}`}>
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
      <EntradaRespuesta
        variante="boleto"
        etiqueta="Nombre de la película"
        placeholder={config.placeholder ?? 'nombre de la peli'}
        enviar={enviarRespuesta}
        onResultado={alResultado}
      />
    </Cabina>
  );
}
