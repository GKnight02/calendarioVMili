import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { BotonPixel } from '../../../componentes/BotonPixel/BotonPixel';
import { tocar } from '../../../hooks/useSonido';
import { Sprite } from '../../../sprites/Sprite';
import { FOTOS } from './fotos';
import { Imagen } from './Imagen';
import estilos from './Pizarra.module.css';

/** Cada cuánto cambia de foto el visor cuando pasan solas. */
const PASO_AUTO_MS = 4000;

/** El corcho con las fotos, cada una completa y en su proporción real (sin recortes). */
export function Pizarra({
  onAbrir,
  onRepetir,
  onTerminar,
  pantalla,
}: {
  onAbrir: (i: number) => void;
  onRepetir: () => void;
  onTerminar: () => void;
  /** Solo en celulares que permiten pantalla completa: botón para entrar o salir. */
  pantalla?: { activa: boolean; alternar: () => void };
}) {
  return (
    <section className={estilos.pizarra}>
      <header className={estilos.cabecera}>
        <h2>
          <Sprite dibujo="girasol" escala={2} />
          Tus recuerdos
        </h2>
        <div className={estilos.botones}>
          {pantalla && (
            <BotonPixel variante="noche" tamano="chico" onClick={pantalla.alternar} sonido={false}>
              {pantalla.activa ? 'Salir de pantalla completa' : 'Pantalla completa'}
            </BotonPixel>
          )}
          <BotonPixel variante="secundario" tamano="chico" onClick={onRepetir}>
            Ver de nuevo
          </BotonPixel>
          <BotonPixel variante="fresa" tamano="chico" onClick={onTerminar}>
            Continuar
          </BotonPixel>
        </div>
      </header>

      <div className={estilos.tablero}>
        <div className={estilos.luces} aria-hidden="true">
          {Array.from({ length: 24 }, (_, i) => (
            <i key={i} style={{ '--i': i } as CSSProperties} />
          ))}
        </div>
        <div className={estilos.muro}>
          {FOTOS.map((f, i) => (
            <button
              key={f.id}
              type="button"
              className={estilos.foto}
              style={{ '--giro': `${((i * 37) % 7) - 3}deg`, '--retraso': `${i * 90}ms` } as CSSProperties}
              onClick={() => {
                tocar('voltear');
                onAbrir(i);
              }}
              aria-label={f.texto ?? `Recuerdo ${i + 1}`}
            >
              <Imagen foto={f} />
              <span className={estilos.pie} aria-hidden="true">
                <Sprite dibujo="corazon" escala={1} />
              </span>
            </button>
          ))}
        </div>
      </div>

      <p className={estilos.pista}>Toca una foto para verla en grande</p>
    </section>
  );
}

/** Foto ampliada: se pasa con las flechas, deslizando, con las miniaturas o sola. */
export function Visor({ indice, onCerrar, onCambiar }: { indice: number; onCerrar: () => void; onCambiar: (i: number) => void }) {
  const foto = FOTOS[indice];
  const [auto, setAuto] = useState(false);
  const [sentido, setSentido] = useState<'sig' | 'ant'>('sig');
  const toque = useRef<{ x: number; y: number } | null>(null);
  const deslizo = useRef(false);
  const tira = useRef<HTMLDivElement>(null);

  const ir = (paso: number) => {
    setSentido(paso > 0 ? 'sig' : 'ant');
    onCambiar((indice + paso + FOTOS.length) % FOTOS.length);
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
      if (e.key === 'ArrowRight') ir(1);
      if (e.key === 'ArrowLeft') ir(-1);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  useEffect(() => {
    if (!auto) return;
    const t = window.setTimeout(() => ir(1), PASO_AUTO_MS);
    return () => window.clearTimeout(t);
  }, [auto, indice]);

  // La miniatura actual queda siempre a la vista (solo se mueve la tira).
  useEffect(() => {
    const t = tira.current;
    const m = t?.children[indice] as HTMLElement | undefined;
    if (t && m) t.scrollTo({ left: m.offsetLeft - (t.clientWidth - m.clientWidth) / 2, behavior: 'smooth' });
  }, [indice]);

  function soltar(e: PointerEvent) {
    const desde = toque.current;
    toque.current = null;
    if (!desde) return;
    const dx = e.clientX - desde.x;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - desde.y)) {
      deslizo.current = true;
      ir(dx < 0 ? 1 : -1);
    }
  }

  /** Tocar el fondo cierra, salvo que ese toque haya sido un deslizamiento. */
  function tocarFondo(e: MouseEvent) {
    if (!deslizo.current && e.target === e.currentTarget) onCerrar();
  }

  return (
    <div className={estilos.visor} role="dialog" aria-modal="true" aria-label="Foto ampliada">
      <div className={estilos.barra}>
        <span className={estilos.cuenta}>
          {indice + 1} / {FOTOS.length}
        </span>
        <button type="button" className={estilos.control} onClick={() => setAuto((a) => !a)} aria-pressed={auto}>
          {auto ? 'Parar' : 'Pasar solas'}
        </button>
        <button type="button" className={estilos.control} onClick={onCerrar} aria-label="Cerrar">
          X
        </button>
      </div>

      <div
        className={estilos.lienzo}
        onClick={tocarFondo}
        onPointerDown={(e) => {
          deslizo.current = false;
          toque.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={soltar}
      >
        <figure key={foto.id} className={estilos.ampliada} data-sentido={sentido}>
          <Imagen foto={foto} />
          {foto.src && foto.texto && <figcaption>{foto.texto}</figcaption>}
        </figure>
        <button type="button" className={`${estilos.control} ${estilos.flecha} ${estilos.anterior}`} onClick={() => ir(-1)} aria-label="Anterior">
          &lt;
        </button>
        <button type="button" className={`${estilos.control} ${estilos.flecha} ${estilos.siguiente}`} onClick={() => ir(1)} aria-label="Siguiente">
          &gt;
        </button>
      </div>

      <div ref={tira} className={estilos.tira}>
        {FOTOS.map((f, i) => (
          <button
            key={f.id}
            type="button"
            className={`${estilos.miniatura} ${i === indice ? estilos.actual : ''}`}
            onClick={() => {
              setSentido(i > indice ? 'sig' : 'ant');
              onCambiar(i);
            }}
            aria-label={`Ver foto ${i + 1}`}
            aria-current={i === indice}
          >
            <Imagen foto={f} />
          </button>
        ))}
      </div>
    </div>
  );
}
