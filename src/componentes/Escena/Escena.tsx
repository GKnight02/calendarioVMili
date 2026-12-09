import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { Sprite } from '../../sprites/Sprite';
import estilos from './Escena.module.css';

/** Generador simple con semilla: las estrellas quedan siempre en el mismo lugar. */
function aleatorio(semilla: number) {
  let s = semilla;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Silueta de colina en escalones: una línea de horizonte cuantizada
 * a "píxeles" grandes, convertida en clip-path. Bordes nítidos, sin curvas.
 */
function colina(semilla: number, base: number, amplitud: number, paso: number) {
  const r = aleatorio(semilla);
  const fase = r() * Math.PI * 2;
  const fase2 = r() * Math.PI * 2;
  const puntos: string[] = ['0% 100%'];
  for (let x = 0; x <= 100; x += paso) {
    const onda = Math.sin(x / 9 + fase) * 0.6 + Math.sin(x / 4 + fase2) * 0.3 + (r() - 0.5) * 0.25;
    const y = Math.round((base - onda * amplitud) / 2) * 2; // escalones de 2 %
    puntos.push(`${x}% ${y}%`, `${Math.min(100, x + paso)}% ${y}%`);
  }
  puntos.push('100% 100%');
  return `polygon(${puntos.join(', ')})`;
}

function sinMovimiento() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Cielo de noche por capas: estrellas, luna con halo, colinas con paralaje y luciérnagas. */
export function Escena() {
  const ref = useRef<HTMLDivElement>(null);

  const estrellas = useMemo(() => {
    const r = aleatorio(2208);
    return Array.from({ length: 70 }, (_, i) => ({
      x: r() * 100,
      y: r() * 64,
      grande: r() > 0.86,
      capa: r() > 0.5 ? 1 : 0,
      color: r() > 0.72 ? 'var(--girasol)' : r() > 0.4 ? 'var(--hueso)' : 'var(--azul-claro)',
      retraso: Math.floor(r() * 4000),
      duracion: 2200 + Math.floor(r() * 3200),
      id: i,
    }));
  }, []);

  const luciernagas = useMemo(() => {
    const r = aleatorio(1402);
    return Array.from({ length: 16 }, (_, i) => ({
      x: r() * 100,
      y: 58 + r() * 38,
      dx: Math.round((r() - 0.5) * 120),
      dy: Math.round(-20 - r() * 70),
      duracion: 6000 + Math.floor(r() * 7000),
      retraso: -Math.floor(r() * 9000),
      id: i,
    }));
  }, []);

  const colinas = useMemo(
    () => [colina(11, 46, 18, 4), colina(29, 58, 14, 3), colina(47, 72, 10, 2)],
    [],
  );

  // Paralaje: el puntero (o una deriva lenta) mueve cada capa a distinta profundidad.
  useEffect(() => {
    const el = ref.current;
    if (!el || sinMovimiento()) return;
    let objetivoX = 0;
    let objetivoY = 0;
    let x = 0;
    let y = 0;
    let marco = 0;
    let ultimoPuntero = 0;

    function mover(e: PointerEvent) {
      ultimoPuntero = performance.now();
      objetivoX = (e.clientX / window.innerWidth) * 2 - 1;
      objetivoY = (e.clientY / window.innerHeight) * 2 - 1;
    }

    function paso(t: number) {
      if (t - ultimoPuntero > 3000) {
        // sin puntero (celular): una deriva suave, como respirar
        objetivoX = Math.sin(t / 5200) * 0.5;
        objetivoY = Math.cos(t / 7100) * 0.3;
      }
      x += (objetivoX - x) * 0.05;
      y += (objetivoY - y) * 0.05;
      el!.style.setProperty('--mx', x.toFixed(4));
      el!.style.setProperty('--my', y.toFixed(4));
      marco = requestAnimationFrame(paso);
    }

    window.addEventListener('pointermove', mover, { passive: true });
    marco = requestAnimationFrame(paso);
    return () => {
      window.removeEventListener('pointermove', mover);
      cancelAnimationFrame(marco);
    };
  }, []);

  return (
    <div ref={ref} className={estilos.escena} aria-hidden="true">
      <div className={estilos.cielo} />

      {[0, 1].map((capa) => (
        <div key={capa} className={`${estilos.capa} ${estilos.estrellas}`} style={{ '--prof': capa ? 10 : 4 } as CSSProperties}>
          {estrellas
            .filter((e) => e.capa === capa)
            .map((e) => (
              <span
                key={e.id}
                className={e.grande ? estilos.grande : estilos.chica}
                style={
                  {
                    left: `${e.x}%`,
                    top: `${e.y}%`,
                    '--color': e.color,
                    animationDelay: `${e.retraso}ms`,
                    animationDuration: `${e.duracion}ms`,
                  } as CSSProperties
                }
              />
            ))}
        </div>
      ))}

      <div className={`${estilos.capa} ${estilos.lunaZona}`} style={{ '--prof': 6 } as CSSProperties}>
        <span className={estilos.halo} />
        <span className={`${estilos.halo} ${estilos.halo2}`} />
        <Sprite dibujo="luna" className={estilos.luna} />
      </div>

      <span className={estilos.fugaz} />

      {colinas.map((forma, i) => (
        <div
          key={i}
          className={`${estilos.capa} ${estilos.colina} ${estilos[`colina${i}`]}`}
          style={{ clipPath: forma, '--prof': 14 + i * 14 } as CSSProperties}
        />
      ))}

      <div className={`${estilos.capa} ${estilos.luciernagas}`} style={{ '--prof': 50 } as CSSProperties}>
        {luciernagas.map((l) => (
          <span
            key={l.id}
            style={
              {
                left: `${l.x}%`,
                top: `${l.y}%`,
                '--dx': `${l.dx}px`,
                '--dy': `${l.dy}px`,
                animationDuration: `${l.duracion}ms, ${Math.round(l.duracion / 3)}ms`,
                animationDelay: `${l.retraso}ms, ${l.retraso}ms`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <div className={estilos.bruma} />
    </div>
  );
}
