import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { Aviso, useEnvio } from '../comun';
import estilos from './Cesar.module.css';

type Config = { enunciado: string; cifrado: string };

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const PASO = 360 / 26;

function sinTildes(t: string) {
  return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
}

function descifrar(texto: string, giro: number) {
  return [...sinTildes(texto)]
    .map((c) => {
      const i = ABC.indexOf(c);
      return i < 0 ? c : ABC[(((i - giro) % 26) + 26) % 26];
    })
    .join('');
}

function anguloDe(e: PointerEvent, el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI;
}

/** Disco de César: gira el disco interior hasta que el mensaje tenga sentido y envíalo. */
export default function Cesar({ config, enviarRespuesta, dia }: PropsJuego<Config>) {
  /** giro acumulado (puede pasar de 26: así el disco no "salta" al dar la vuelta) */
  const [giro, setGiro] = useState(0);
  const [abierto, setAbierto] = useState(false);
  const arrastre = useRef<{ angulo: number; giro: number } | null>(null);
  const disco = useRef<HTMLDivElement>(null);
  const { enviando, aviso, sacudida, enviar } = useEnvio();
  const g = ((giro % 26) + 26) % 26;
  const mensaje = descifrar(config.cifrado ?? '', g);

  function fijar(nuevo: number) {
    if (nuevo === giro) return;
    tocar('tic');
    setGiro(nuevo);
  }

  function alBajar(e: PointerEvent<HTMLDivElement>) {
    if (!disco.current || abierto) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastre.current = { angulo: anguloDe(e, disco.current), giro };
  }

  function alMover(e: PointerEvent<HTMLDivElement>) {
    if (!arrastre.current || !disco.current) return;
    let delta = anguloDe(e, disco.current) - arrastre.current.angulo;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const nuevo = arrastre.current.giro + Math.round(delta / PASO);
    if (Math.abs(delta) > 150) arrastre.current = { angulo: anguloDe(e, disco.current), giro: nuevo };
    fijar(nuevo);
  }

  async function probar() {
    const r = await enviar(() => enviarRespuesta(mensaje));
    if (r?.correcto) {
      setAbierto(true);
      tocar('combo');
    }
  }

  return (
    <Cabina
      tema="boveda"
      nombre="Mensaje en clave"
      icono="candado"
      dia={dia}
      como="Gira el disco de adentro con el dedo. Cuando el mensaje tenga sentido, pruébalo."
      enunciado={config.enunciado}
      sacudida={sacudida}
      hud={
        <>
          <Dato etiqueta="Giro" valor={g} />
          <span className={`${estilos.lampara} ${abierto ? estilos.verde : sacudida ? estilos.roja : ''}`} aria-hidden="true" />
          <Dato etiqueta="Estado" valor={abierto ? 'Abierto' : 'Cerrado'} />
        </>
      }
    >
      <div className={estilos.tablero} aria-live="polite" aria-label={`Mensaje: ${mensaje}`}>
        {[...mensaje].map((c, i) =>
          c === ' ' ? (
            <span key={i} className={estilos.hueco} />
          ) : (
            <span key={`${i}-${c}`} className={`${estilos.ficha} ${abierto ? estilos.fichaBien : ''}`} style={{ '--i': i } as CSSProperties}>
              {c}
            </span>
          ),
        )}
      </div>

      <div className={estilos.maquina}>
        <div className={estilos.aro} aria-hidden="true">
          {[...ABC].map((c, i) => (
            <span key={c} className={estilos.letraAro} style={{ '--a': `${i * PASO}deg` } as CSSProperties}>
              {c}
            </span>
          ))}
        </div>
        <div
          ref={disco}
          className={`${estilos.disco} ${arrastre.current ? estilos.girando : ''}`}
          style={{ transform: `rotate(${giro * PASO}deg)` }}
          onPointerDown={alBajar}
          onPointerMove={alMover}
          onPointerUp={() => (arrastre.current = null)}
          onPointerCancel={() => (arrastre.current = null)}
          role="slider"
          aria-label="Disco de letras"
          aria-valuemin={0}
          aria-valuemax={25}
          aria-valuenow={g}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') fijar(giro + 1);
            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') fijar(giro - 1);
          }}
        >
          {[...ABC].map((c, i) => (
            <span key={c} className={estilos.letraDisco} style={{ '--a': `${i * PASO}deg` } as CSSProperties}>
              {c}
            </span>
          ))}
          <span className={estilos.agarradera} aria-hidden="true" />
        </div>
        <div className={`${estilos.candado} ${abierto ? estilos.abierto : ''}`}>
          <Sprite dibujo={abierto ? 'corazon' : 'candado'} />
        </div>
        <span className={estilos.marca} aria-hidden="true" />
      </div>

      <div className={estilos.controles}>
        <BotonPixel variante="noche" onClick={() => fijar(giro - 1)} aria-label="Girar a la izquierda" sonido={false} disabled={abierto}>
          ◀ 1
        </BotonPixel>
        <BotonPixel disabled={enviando || abierto} onClick={probar} sonido={false}>
          {enviando ? 'Probando...' : 'Probar mensaje'}
        </BotonPixel>
        <BotonPixel variante="noche" onClick={() => fijar(giro + 1)} aria-label="Girar a la derecha" sonido={false} disabled={abierto}>
          1 ▶
        </BotonPixel>
      </div>
      <Aviso texto={aviso} />
    </Cabina>
  );
}
