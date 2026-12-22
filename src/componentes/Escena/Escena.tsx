import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { esCelular } from '../../hooks/celular';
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

export type Fase = 'dia' | 'tarde' | 'noche';

/** Fase según la hora del dispositivo. Para probar: agrega ?fase=dia|tarde|noche a la dirección. */
export function faseDeHora(ahora = new Date()): Fase {
  const pedida = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('fase') : null;
  if (pedida === 'dia' || pedida === 'tarde' || pedida === 'noche') return pedida;
  const h = ahora.getHours() + ahora.getMinutes() / 60;
  return h >= 6 && h < 17 ? 'dia' : h < 19.5 && h >= 17 ? 'tarde' : 'noche';
}

function sinMovimiento() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Taller de Santa en el Polo: cambia de día, tarde y noche con la hora; renos, regalos, luces y nieve. */
export function Escena() {
  const ref = useRef<HTMLDivElement>(null);
  const [fase, setFase] = useState<Fase>(() => faseDeHora());

  useEffect(() => {
    const id = window.setInterval(() => setFase(faseDeHora()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const estrellas = useMemo(() => {
    const r = aleatorio(2208);
    return Array.from({ length: 70 }, (_, i) => ({
      x: r() * 100,
      y: r() * 52,
      grande: r() > 0.86,
      capa: r() > 0.5 ? 1 : 0,
      color: r() > 0.72 ? 'var(--girasol)' : r() > 0.4 ? 'var(--hueso)' : 'var(--azul-claro)',
      retraso: Math.floor(r() * 4000),
      duracion: 2200 + Math.floor(r() * 3200),
      id: i,
    }));
  }, []);

  const copos = useMemo(() => {
    const r = aleatorio(777);
    return Array.from({ length: 46 }, (_, i) => ({
      x: r() * 100,
      grande: r() > 0.7,
      dur: 9 + r() * 10,
      retraso: -r() * 18,
      vaiven: 10 + r() * 30,
      id: i,
    }));
  }, []);

  const pinosLejos = useMemo(() => {
    const r = aleatorio(4242);
    return Array.from({ length: 16 }, (_, i) => ({ x: (i / 16) * 100 + r() * 4, y: r() * 3, id: i }));
  }, []);

  // Paralaje: el puntero (o una deriva lenta) mueve cada capa a distinta profundidad.
  useEffect(() => {
    const el = ref.current;
    if (!el || sinMovimiento() || esCelular()) return;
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
    <div ref={ref} className={estilos.escena} data-fase={fase} aria-hidden="true">
      <div className={estilos.cielo} />
      <div className={estilos.tapaTitulo} />

      {[0, 1].map((c) => (
        <div key={c} className={`${estilos.capa} ${estilos.estrellas}`} style={{ '--prof': c ? 10 : 4 } as CSSProperties}>
          {estrellas
            .filter((e) => e.capa === c)
            .map((e) => (
              <span
                key={e.id}
                className={e.grande ? estilos.grande : estilos.chica}
                style={{ left: `${e.x}%`, top: `${e.y}%`, '--color': e.color, animationDelay: `${e.retraso}ms`, animationDuration: `${e.duracion}ms` } as CSSProperties}
              />
            ))}
        </div>
      ))}

      <div className={`${estilos.capa} ${estilos.aurora}`} style={{ '--prof': 8 } as CSSProperties}>
        <span className={estilos.cinta1} />
        <span className={estilos.cinta2} />
        <span className={estilos.cinta3} />
      </div>

      <div className={`${estilos.capa} ${estilos.astroZona}`} style={{ '--prof': 6 } as CSSProperties}>
        <span className={estilos.halo} />
        <span className={`${estilos.halo} ${estilos.halo2}`} />
        <span className={estilos.sol} />
        <Sprite dibujo="luna" className={estilos.luna} />
      </div>

      <span className={estilos.fugaz} />

      <div className={estilos.vuelo} aria-hidden="true">
        <div className={estilos.tiro}>
          <Sprite dibujo="reno" className={estilos.renoVuela} />
          <Sprite dibujo="reno" className={`${estilos.renoVuela} ${estilos.renoVuela2}`} />
          <Sprite dibujo="trineo" className={estilos.trineo} />
          <span className={estilos.estela} />
        </div>
      </div>

      <div className={`${estilos.capa} ${estilos.nubes}`} style={{ '--prof': 12 } as CSSProperties}>
        <span className={estilos.nube1} />
        <span className={estilos.nube2} />
        <span className={estilos.nube3} />
      </div>

      <div className={`${estilos.capa} ${estilos.montana} ${estilos.montanaLejos}`} style={{ '--prof': 16 } as CSSProperties} />
      <div className={`${estilos.capa} ${estilos.montana} ${estilos.montanaCerca}`} style={{ '--prof': 26 } as CSSProperties} />

      <div className={`${estilos.capa} ${estilos.pinosLejos}`} style={{ '--prof': 34 } as CSSProperties}>
        {pinosLejos.map((p) => (
          <Sprite key={p.id} dibujo="arbolito" className={estilos.pinoLejos} style={{ left: `${p.x}%`, bottom: `${p.y}%` }} />
        ))}
      </div>

      <div className={`${estilos.capa} ${estilos.mundo}`} style={{ '--prof': 46 } as CSSProperties}>
        <div className={estilos.taller}>
          <span className={estilos.estrellaTecho}>
            <Sprite dibujo="estrella" className={estilos.estrellaSprite} />
          </span>
          <span className={estilos.chimenea}>
            <i />
            <i />
            <i />
          </span>
          <div className={estilos.techo} />
          <div className={estilos.muro}>
            <span className={estilos.guirnalda} />
            <span className={`${estilos.ventana} ${estilos.ventanaA}`} />
            <span className={`${estilos.ventana} ${estilos.ventanaB}`} />
            <span className={estilos.puerta} />
            <span className={estilos.cartelTaller} />
          </div>
          <div className={estilos.regalos}>
            <Sprite dibujo="regalo" className={estilos.regaloA} />
            <Sprite dibujo="regalo" className={estilos.regaloB} />
            <Sprite dibujo="regalo" className={estilos.regaloC} />
          </div>
        </div>

        <Sprite dibujo="muneco" className={estilos.muneco} />
        <div className={`${estilos.farola} ${estilos.farolaA}`}>
          <Sprite dibujo="baston" className={estilos.baston} />
        </div>
        <div className={`${estilos.farola} ${estilos.farolaB}`}>
          <Sprite dibujo="baston" className={estilos.baston} />
        </div>

        <div className={estilos.arbolGrande}>
          <Sprite dibujo="arbolito" className={estilos.arbolSprite} />
          <Sprite dibujo="arbolito_b" className={`${estilos.arbolSprite} ${estilos.arbolB}`} />
        </div>

        <div className={estilos.corral}>
          <Sprite dibujo="reno" className={`${estilos.reno} ${estilos.reno1}`} />
          <Sprite dibujo="reno" className={`${estilos.reno} ${estilos.reno2}`} />
          <Sprite dibujo="reno" className={`${estilos.reno} ${estilos.reno3}`} />
          <span className={estilos.valla} />
        </div>
      </div>

      <div className={estilos.tinte} />
      <div className={estilos.suelo} />

      <div className={estilos.copos}>
        {copos.map((c) => (
          <span
            key={c.id}
            className={c.grande ? estilos.copoGrande : undefined}
            style={{ left: `${c.x}%`, '--dur': `${c.dur}s`, '--retraso': `${c.retraso}s`, '--vaiven': `${c.vaiven}px` } as CSSProperties}
          />
        ))}
      </div>

      <div className={estilos.bruma} />
    </div>
  );
}
