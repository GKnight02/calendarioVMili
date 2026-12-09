import { useEffect, useState, type CSSProperties } from 'react';
import { Cargando } from '../componentes/Estados/Estados';
import { Sprite } from '../sprites/Sprite';
import { CARTUCHOS, NOMBRES_JUEGO } from '../juegos/registro';
import comun from './vistas.module.css';
import estilos from './Sala.module.css';

type Item = { tipo: string; titulo: string };

/** Sala de juegos (/sala): cada minijuego con contenido de prueba, sin base de datos ni fechas. */
export function Sala({ onJugar }: { onJugar: (n: number) => void }) {
  const [juegos, setJuegos] = useState<Item[] | null>(null);

  useEffect(() => {
    void import('../juegos/demo').then((m) => setJuegos(m.DIAS_DEMO.map((d) => ({ tipo: d.tipo, titulo: d.titulo }))));
  }, []);

  return (
    <main className={comun.pagina}>
      <header className={comun.encabezado}>
        <div className={comun.bloque}>
          <h1 className={comun.titulo}>
            Sala de <em>juegos</em>
          </h1>
          <p className={comun.subtitulo}>Prueba cada minijuego con contenido de ejemplo. Nada se guarda.</p>
        </div>
      </header>
      {!juegos ? (
        <Cargando texto="Sacando los cartuchos" />
      ) : (
        <ul className={estilos.repisa}>
          {juegos.map((j, i) => {
            const c = CARTUCHOS[j.tipo] ?? { icono: 'regalo', color: 'var(--azul)' };
            return (
              <li key={i} style={{ '--i': i, '--color': c.color } as CSSProperties}>
                <button type="button" className={estilos.cartucho} onClick={() => onJugar(i + 1)}>
                  <span className={estilos.muescas} aria-hidden="true" />
                  <span className={estilos.etiqueta}>
                    <Sprite dibujo={c.icono} className={estilos.icono} />
                    <span className={estilos.nombre}>{NOMBRES_JUEGO[j.tipo] ?? j.tipo}</span>
                    <span className={estilos.titulo}>{j.titulo}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
