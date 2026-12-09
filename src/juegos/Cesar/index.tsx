import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { Aviso, EntradaRespuesta, useEnvio, useJuego } from '../comun';
import { ABC, descifrar } from './clave';
import estilos from './Cesar.module.css';

/**
 * desplazamiento: cuánto se corrió cada letra. Fácil: el disco marca ese giro.
 * Media: el disco descifra en vivo. Difícil: el disco solo ayuda; el mensaje se escribe.
 */
type Config = { enunciado: string; cifrado: string; desplazamiento?: number; placeholder?: string };

const PASO = 360 / 26;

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
  const { dificultad } = useJuego();
  const escribir = dificultad === 'dificil';
  const marcarGiro = dificultad === 'facil' && config.desplazamiento !== undefined;
  const [fallos, setFallos] = useState(0);
  const g = ((giro % 26) + 26) % 26;
  // En difícil el tablero muestra siempre el mensaje cifrado: el disco es la tabla para traducir.
  const mensaje = descifrar(config.cifrado ?? '', escribir ? 0 : g);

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
    } else if (r && !r.error) setFallos((f) => f + 1);
  }

  return (
    <Cabina
      tema="boveda"
      nombre="Mensaje en clave"
      icono="candado"
      dia={dia}
      como={
        escribir
          ? 'Gira el disco para ver qué letra es cuál y escribe el mensaje descifrado.'
          : marcarGiro
            ? 'Gira el disco hasta que su A dorada quede bajo la letra dorada de afuera. Luego prueba el mensaje.'
            : 'Gira el disco de adentro con el dedo. Cuando el mensaje tenga sentido, pruébalo.'
      }
      enunciado={config.enunciado}
      sacudida={sacudida + fallos}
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
            <span
              key={c}
              className={`${estilos.letraAro} ${marcarGiro && i === (((config.desplazamiento ?? 0) % 26) + 26) % 26 ? estilos.guia : ''}`}
              style={{ '--a': `${i * PASO}deg` } as CSSProperties}
            >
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
            <span
              key={c}
              className={`${estilos.letraDisco} ${marcarGiro && i === 0 ? estilos.guia : ''}`}
              style={{ '--a': `${i * PASO}deg` } as CSSProperties}
            >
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
        {!escribir && (
          <BotonPixel disabled={enviando || abierto} onClick={probar} sonido={false}>
            {enviando ? 'Probando...' : 'Probar mensaje'}
          </BotonPixel>
        )}
        <BotonPixel variante="noche" onClick={() => fijar(giro + 1)} aria-label="Girar a la derecha" sonido={false} disabled={abierto}>
          1 ▶
        </BotonPixel>
      </div>
      {escribir && (
        <div className={estilos.escribir}>
          <EntradaRespuesta
            placeholder={config.placeholder ?? 'el mensaje'}
            enviar={enviarRespuesta}
            onResultado={(r) => {
              if (r.correcto) {
                setAbierto(true);
                tocar('combo');
              } else if (!r.error) setFallos((f) => f + 1);
            }}
          />
        </div>
      )}
      <Aviso texto={aviso} />
    </Cabina>
  );
}
