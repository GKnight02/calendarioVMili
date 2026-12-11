import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Caballero } from '../../componentes/Caballero/Caballero';
import { Confeti } from '../../componentes/Confeti/Confeti';
import { Dialogo } from '../../componentes/Dialogo/Dialogo';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import estilos from './Revelacion.module.css';

const sinMovimiento = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

type Fase = 'cortina' | 'abre' | 'tambor' | 'puf' | 'nombre' | 'listo';

/** El nombre sobre una placa de madera. Con `hasta` se escribe letra por letra; sin él, completo. */
function Placa({ nombre, hasta = nombre.length, visible = true }: { nombre: string; hasta?: number; visible?: boolean }) {
  return (
    <div className={estilos.placa} data-visible={visible ? 'si' : 'no'} aria-label={nombre}>
      <span className={estilos.clavo} aria-hidden="true" />
      <span className={`${estilos.clavo} ${estilos.clavoDer}`} aria-hidden="true" />
      <p className={estilos.nombre} aria-hidden="true">
        {[...nombre].map((c, i) => (
          <span key={i} className={i < hasta ? estilos.letra : estilos.oculta} style={{ '--i': i } as CSSProperties}>
            {c === ' ' ? ' ' : c}
          </span>
        ))}
      </p>
    </div>
  );
}

/** El caballero sin yelmo: parpadea entre dos poses saludando. */
function SinYelmo() {
  const [b, setB] = useState(false);
  useEffect(() => {
    if (sinMovimiento()) return;
    const id = window.setInterval(() => setB((x) => !x), 520);
    return () => window.clearInterval(id);
  }, []);
  return <Sprite dibujo={b ? 'caballero_sin_yelmo2' : 'caballero_sin_yelmo'} className={estilos.sinYelmo} />;
}

/** La revelación ya hecha (cuando vuelve a abrir la carta): sin teatro, solo quién es G. */
export function Identidad({ nombre, apodo }: { nombre: string; apodo: string }) {
  return (
    <div className={estilos.identidad}>
      <div className={estilos.retrato}>
        <SinYelmo />
      </div>
      <Placa nombre={nombre} />
      <p className={estilos.apodo}>{apodo}</p>
    </div>
  );
}

type Props = { nombre: string; apodo: string; lineas: string[]; onListo: () => void };

/**
 * El final de la carta: se abre un telón, el caballero G redobla tambores y, entre humo, se quita el yelmo
 * y aparece su nombre sobre una placa. Cada paso suena distinto; con movimiento reducido salta al final.
 */
export function Revelacion({ nombre, apodo, lineas, onListo }: Props) {
  const [fase, setFase] = useState<Fase>(() => (sinMovimiento() ? 'listo' : 'cortina'));
  const [linea, setLinea] = useState(0);
  const [letras, setLetras] = useState(() => (sinMovimiento() ? nombre.length : 0));
  const [golpe, setGolpe] = useState(0);
  const avisar = useRef(onListo);
  avisar.current = onListo;
  const lineaHecha = useRef(-1);

  // La línea de arriba termina de escribirse: se espera un momento y pasa la siguiente (o se abre el telón).
  function terminoLinea(i: number) {
    if (lineaHecha.current >= i) return;
    lineaHecha.current = i;
    window.setTimeout(() => (i + 1 < lineas.length ? setLinea(i + 1) : setFase('abre')), 1100);
  }

  useEffect(() => {
    if (fase === 'cortina' && lineas.length === 0) setFase('abre');
  }, [fase, lineas.length]);

  useEffect(() => {
    const ids: number[] = [];
    const luego = (ms: number, f: () => void) => ids.push(window.setTimeout(f, ms));
    if (fase === 'abre') {
      tocar('abrir');
      luego(1300, () => setFase('tambor'));
    } else if (fase === 'tambor') {
      [0, 650, 1300].forEach((ms, i) =>
        luego(ms, () => {
          setGolpe(i + 1);
          tocar('cuenta');
        }),
      );
      luego(2100, () => setFase('puf'));
    } else if (fase === 'puf') {
      tocar('bonus');
      luego(1100, () => setFase('nombre'));
    } else if (fase === 'nombre') {
      for (let i = 1; i <= nombre.length; i++)
        luego(i * 170, () => {
          setLetras(i);
          if (nombre[i - 1] !== ' ') tocar('moneda');
        });
      luego(nombre.length * 170 + 800, () => setFase('listo'));
    } else if (fase === 'listo') {
      tocar('premio');
      avisar.current();
    }
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [fase, nombre]);

  const abierta = fase !== 'cortina';
  const quitado = fase === 'nombre' || fase === 'listo';
  return (
    <section className={estilos.telon} data-revelacion={fase} aria-label="Quién es el caballero G">
      <div className={estilos.tarima}>
        <span className={estilos.rayos} data-on={quitado || fase === 'puf' ? 'si' : 'no'} aria-hidden="true" />
        <span className={`${estilos.antorcha} ${estilos.izqA}`} aria-hidden="true" />
        <span className={`${estilos.antorcha} ${estilos.derA}`} aria-hidden="true" />

        <div className={estilos.escenario}>
          {quitado ? (
            <div className={estilos.aparece}>
              <SinYelmo />
            </div>
          ) : (
            <div key={golpe} className={`${estilos.cuerpo} ${fase === 'tambor' || fase === 'puf' ? estilos.redoble : ''}`} data-golpe={golpe}>
              {fase === 'puf' ? <Sprite dibujo="caballero_sin_yelmo_a" className={estilos.sinYelmo} /> : <Caballero guion="reposo" escala={6} />}
            </div>
          )}
          {fase === 'puf' && (
            <>
              <span className={estilos.destello} aria-hidden="true" />
              <span className={estilos.humo} aria-hidden="true">
                {Array.from({ length: 14 }, (_, i) => (
                  <i key={i} style={{ '--a': `${(i * 360) / 14}deg`, '--d': `${70 + (i % 3) * 26}px`, '--t': i % 2 ? '8px' : '12px' } as CSSProperties} />
                ))}
              </span>
            </>
          )}
        </div>

        <span className={`${estilos.cortina} ${estilos.cortinaIzq}`} data-abierta={abierta ? 'si' : 'no'} aria-hidden="true" />
        <span className={`${estilos.cortina} ${estilos.cortinaDer}`} data-abierta={abierta ? 'si' : 'no'} aria-hidden="true" />
        <span className={estilos.tablas} aria-hidden="true" />
      </div>

      {fase === 'cortina' && lineas[linea] && (
        <Dialogo key={linea} texto={lineas[linea]} variante="noche" velocidad={46} className={estilos.habla} onTerminar={() => terminoLinea(linea)} />
      )}
      <Placa nombre={nombre} hasta={letras} visible={quitado} />
      {fase === 'listo' && <p className={estilos.apodo}>{apodo}</p>}
      {fase === 'listo' && <Confeti cantidad={90} />}
    </section>
  );
}
