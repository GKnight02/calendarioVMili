import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { PALETA, type Dibujo } from './paleta';
import { spritePorNombre } from './dibujos';
import estilos from './Sprite.module.css';

type Props = {
  /** Matriz de texto o nombre registrado en dibujos/index.ts */
  dibujo: Dibujo | string;
  /** Escala entera. Si no se pasa, usa la variable CSS --escala del contenedor. */
  escala?: number;
  /** Texto para lectores de pantalla. Sin título, el sprite es decorativo. */
  titulo?: string;
  className?: string;
  style?: CSSProperties;
};

/** Pinta la matriz a tamaño nativo en <canvas>; el CSS la agranda por enteros y nítida. */
export function Sprite({ dibujo, escala, titulo, className, style }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const matriz = typeof dibujo === 'string' ? spritePorNombre(dibujo) : dibujo;
  const alto = matriz.length;
  const ancho = matriz[0]?.length ?? 0;
  const clave = matriz.join('\n');

  useLayoutEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, ancho, alto);
    matriz.forEach((fila, y) => {
      for (let x = 0; x < fila.length; x++) {
        const color = PALETA[fila[x]];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    });
    // clave resume el contenido de la matriz
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, ancho, alto]);

  return (
    <canvas
      ref={ref}
      width={ancho}
      height={alto}
      className={`${estilos.sprite} ${className ?? ''}`}
      style={{ '--w': ancho, '--h': alto, ...(escala ? { '--escala': escala } : {}), ...style } as CSSProperties}
      role={titulo ? 'img' : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
    />
  );
}

/** Convierte un dibujo en data URL (para fondos CSS o piezas de rompecabezas). */
export function dibujoAUrl(dibujo: Dibujo, fondo?: string): string {
  const c = document.createElement('canvas');
  c.width = dibujo[0]?.length ?? 0;
  c.height = dibujo.length;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  if (fondo) {
    ctx.fillStyle = PALETA[fondo] ?? fondo;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  dibujo.forEach((fila, y) => {
    for (let x = 0; x < fila.length; x++) {
      const color = PALETA[fila[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  });
  return c.toDataURL();
}
