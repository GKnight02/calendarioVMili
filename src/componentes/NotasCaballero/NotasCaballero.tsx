import { Caballero } from '../Caballero/Caballero';
import estilos from './NotasCaballero.module.css';

export type Nota = { dia: number; mensaje: string | null };

type Props = {
  notas: Nota[];
  /** Ocupa todo el alto que le den (la lista se desliza dentro) en vez de un máximo fijo. */
  ajustada?: boolean;
};

/**
 * Los mensajes del caballero G de las cajitas ya superadas, del último al primero.
 * Cada nota aparece cuando se gana el vale de ese día; no revela nada de los días que faltan.
 */
export function NotasCaballero({ notas, ajustada }: Props) {
  const ordenadas = [...notas].sort((a, b) => b.dia - a.dia);
  return (
    <section className={`${estilos.panel} ${ajustada ? estilos.ajustada : ''}`} aria-label="Mensajes del caballero G">
      <header className={estilos.cabecera}>
        <Caballero escala={2} />
        <div>
          <h2 className={estilos.titulo}>El caballero G dice</h2>
          <p className={estilos.cuenta}>
            {ordenadas.length === 0
              ? 'Aún no tiene nada que contarte'
              : ordenadas.length === 1
                ? '1 mensaje guardado'
                : `${ordenadas.length} mensajes guardados`}
          </p>
        </div>
      </header>

      {ordenadas.length === 0 ? (
        <p className={estilos.vacio}>Abre tu primera cajita y aquí aparecerá su mensaje.</p>
      ) : (
        <ol className={estilos.lista}>
          {ordenadas.map((n, i) => {
            const texto = n.mensaje?.trim() || `TODO: mensaje del día ${n.dia}`;
            return (
              <li key={n.dia} className={`${estilos.nota} ${i === 0 ? estilos.reciente : ''}`} style={{ '--i': i } as React.CSSProperties}>
                <span className={estilos.dia}>Dic {n.dia}</span>
                <p className={estilos.texto}>{texto}</p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
