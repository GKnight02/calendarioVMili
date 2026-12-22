import type { CSSProperties } from 'react';
import estilos from './Constelacion.module.css';

/** Ocho estrellas en forma de corazón, empezando por la punta de abajo. */
const CORAZON: [number, number][] = [
  [60, 62],
  [31, 43],
  [22, 22],
  [39, 8],
  [60, 21],
  [81, 8],
  [98, 22],
  [89, 43],
];

function puntos(total: number): [number, number][] {
  if (total === CORAZON.length) return CORAZON;
  return Array.from({ length: total }, (_, i) => {
    const t = Math.PI + (i * 2 * Math.PI) / total;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return [60 + 2.4 * 16 * Math.sin(t) ** 3, 30 - 1.9 * y];
  });
}

/** El avance de la carta: cada página leída enciende una estrella; al final dibujan un corazón. */
export function Constelacion({ pagina, total }: { pagina: number; total: number }) {
  const p = puntos(total);
  const completa = pagina === total - 1;
  return (
    <svg className={`${estilos.cielo} ${completa ? estilos.completa : ''}`} viewBox="0 0 120 70" role="img" aria-label={`Página ${pagina + 1} de ${total}`}>
      {p.map(([x, y], i) => {
        const [sx, sy] = p[(i + 1) % total];
        const trazada = i < pagina || completa;
        return trazada ? <line key={i} className={estilos.trazo} x1={x} y1={y} x2={sx} y2={sy} pathLength={1} /> : null;
      })}
      {p.map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <g className={i < pagina ? estilos.leida : i === pagina ? estilos.aqui : estilos.apagada} style={{ '--i': i } as CSSProperties}>
            <rect x={-1.5} y={-4.5} width={3} height={9} />
            <rect x={-4.5} y={-1.5} width={9} height={3} />
          </g>
        </g>
      ))}
    </svg>
  );
}
