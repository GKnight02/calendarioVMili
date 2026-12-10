import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { PALETA } from '../../sprites/paleta';
import { spritePorNombre } from '../../sprites/dibujos';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, useEnvio, useJuego } from '../comun';
import { prepararDibujo } from './dibujo';
import estilos from './Colorear.module.css';

/**
 * Pintar por números. dibujo: nombre de un sprite (cada letra es un color de la paleta).
 * nombres: cómo se llama cada color en la paleta de pintura ({ "N": "Negro" }); su orden da los números.
 */
type Config = { enunciado: string; dibujo: string; nombres?: Record<string, string> };

export default function Colorear({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const filas = spritePorNombre(config.dibujo);
  const { colores, celdas, ancho, alto } = useMemo(() => prepararDibujo(filas, config.nombres), [filas, config.nombres]);
  const [elegido, setElegido] = useState(colores[0] ?? 'N');
  /** "x,y" → letra pintada */
  const [pintado, setPintado] = useState<Record<string, string>>({});
  const pintadoRef = useRef<Record<string, string>>({});
  const pintando = useRef(false);
  const lienzo = useRef<HTMLDivElement>(null);
  const enviado = useRef(false);
  const { aviso, enviar, reintentar } = useEnvio();
  const { efectos, lanzar } = useEfectos();
  const objetivo = useMemo(() => new Map(celdas.map((k) => [`${k.x},${k.y}`, k.c])), [celdas]);
  const bien = celdas.filter((k) => pintado[`${k.x},${k.y}`] === k.c).length;
  const total = celdas.length;
  const listo = total > 0 && bien === total;
  // En fácil, un color equivocado no pinta (la celda tiembla); en media y difícil sí, y hay que corregirlo.
  const corrige = dificultad === 'facil';

  useEffect(() => {
    if (!listo || enviado.current) return;
    enviado.current = true;
    tocar('nivel');
    const r = lienzo.current?.getBoundingClientRect();
    if (r) lanzar(r.width / 2, r.height / 2, { texto: '¡Quedó lindo!', cantidad: 24, grande: true });
    const t = window.setTimeout(() => void enviar(() => enviarPuntaje(1)), 1400);
    return () => window.clearTimeout(t);
  }, [listo, enviar, enviarPuntaje, lanzar]);

  function celdaEn(e: PointerEvent): string | null {
    const r = lienzo.current?.getBoundingClientRect();
    if (!r) return null;
    const x = Math.floor(((e.clientX - r.left) / r.width) * ancho);
    const y = Math.floor(((e.clientY - r.top) / r.height) * alto);
    const clave = `${x},${y}`;
    return objetivo.has(clave) ? clave : null;
  }

  function pintar(clave: string | null) {
    if (!clave || listo) return;
    const correcto = objetivo.get(clave) === elegido;
    if (pintadoRef.current[clave] === elegido) return;
    if (!correcto && corrige) {
      tocar('error');
      return;
    }
    pintadoRef.current = { ...pintadoRef.current, [clave]: elegido };
    setPintado(pintadoRef.current);
    tocar(correcto ? 'letra' : 'golpe');
  }

  function alBajar(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pintando.current = true;
    pintar(celdaEn(e));
  }

  const faltanDe = (c: string) => celdas.filter((k) => k.c === c && pintado[`${k.x},${k.y}`] !== c).length;

  return (
    <Cabina
      tema="taller"
      nombre="Pinta por números"
      icono="estrella"
      dia={dia}
      como={`Elige un color de la paleta y pinta cada cuadrito que tenga su número. Puedes arrastrar el dedo para pintar varios.${corrige ? '' : ' Si te equivocas de color, pinta encima con el bueno.'}`}
      enunciado={config.enunciado}
      hud={
        <>
          <Dato etiqueta="Pintados" valor={`${bien}/${total}`} />
          <Barra valor={bien} total={total} etiqueta="Cuadritos bien pintados" />
        </>
      }
    >
      <div className={`${estilos.atril} ${listo ? estilos.listo : ''}`}>
        <div
          ref={lienzo}
          className={estilos.lienzo}
          style={{ gridTemplateColumns: `repeat(${ancho}, 1fr)`, aspectRatio: `${ancho} / ${alto}` } as CSSProperties}
          onPointerDown={alBajar}
          onPointerMove={(e) => pintando.current && pintar(celdaEn(e))}
          onPointerUp={() => (pintando.current = false)}
          onPointerCancel={() => (pintando.current = false)}
          role="img"
          aria-label={`Dibujo para pintar: ${bien} de ${total} cuadritos listos`}
        >
          {filas.flatMap((f, y) =>
            [...f].map((c, x) => {
              if (c === '.') return <span key={`${x},${y}`} className={estilos.vacia} />;
              const p = pintado[`${x},${y}`];
              const ok = p === c;
              const numero = colores.indexOf(c) + 1;
              return (
                <span
                  key={`${x},${y}`}
                  className={[
                    estilos.celda,
                    p ? estilos.pintada : '',
                    p && !ok ? estilos.mal : '',
                    !p && c === elegido ? estilos.resaltada : '',
                  ].join(' ')}
                  style={p ? ({ '--color': PALETA[p] } as CSSProperties) : undefined}
                >
                  {ok ? '' : numero}
                </span>
              );
            }),
          )}
          <CapaEfectos efectos={efectos} />
        </div>
      </div>

      <div className={estilos.paleta} role="radiogroup" aria-label="Colores">
        {colores.map((c, i) => {
          const faltan = faltanDe(c);
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={elegido === c}
              className={`${estilos.color} ${elegido === c ? estilos.elegido : ''} ${faltan === 0 ? estilos.completo : ''}`}
              style={{ '--color': PALETA[c], '--i': i } as CSSProperties}
              onClick={() => {
                tocar('click');
                setElegido(c);
              }}
            >
              <span className={estilos.muestra} aria-hidden="true">
                {i + 1}
              </span>
              <span className={estilos.nombreColor}>{config.nombres?.[c] ?? `Color ${i + 1}`}</span>
              <small>{faltan === 0 ? 'Listo' : `Faltan ${faltan}`}</small>
            </button>
          );
        })}
      </div>
      <Aviso texto={aviso} onReintentar={reintentar} />
    </Cabina>
  );
}
