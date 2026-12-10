import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { tocar, type NombreSonido } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { por } from '../ambientes';
import { Aviso, useEnvio, useJuego } from '../comun';
import estilos from './Heladero.module.css';

/** rondas: cuántos pedidos hay que completar (cada pedido es un sabor más largo que el anterior). */
type Config = { enunciado: string; rondas?: number };

const SABORES: { nombre: string; color: string; oscuro: string; sonido: NombreSonido; bola: string }[] = [
  { nombre: 'Fresa', color: 'var(--fresa)', oscuro: 'color-mix(in srgb, var(--fresa) 60%, var(--noche))', sonido: 'sabor0', bola: 'bola_fresa' },
  { nombre: 'Vainilla', color: 'var(--hueso)', oscuro: 'var(--crema)', sonido: 'sabor1', bola: 'bola_vainilla' },
  { nombre: 'Chocolate', color: 'var(--madera)', oscuro: 'color-mix(in srgb, var(--madera) 60%, var(--noche))', sonido: 'sabor2', bola: 'bola_chocolate' },
  { nombre: 'Maracuyá', color: 'var(--girasol)', oscuro: 'var(--girasol-oscuro)', sonido: 'sabor3', bola: 'bola_maracuya' },
];

type Fase = 'espera' | 'mostrando' | 'turno' | 'pausa' | 'perdido' | 'fin';

/**
 * El heladero dicta un pedido de sabores (se iluminan de a uno) y hay que repetirlo en el mismo orden.
 * Cada ronda suma un sabor. Con 3 errores se derrite el pedido y se empieza de cero.
 */
export default function Heladero({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const rondas = Math.max(2, Math.min(config.rondas ?? 8, 12));
  const paso = por(dificultad, [800, 650, 500]);
  const vidasMax = por(dificultad, [4, 3, 3]);

  const [secuencia, setSecuencia] = useState<number[]>([]);
  const [fase, setFase] = useState<Fase>('espera');
  const [pos, setPos] = useState(0);
  const [vidas, setVidas] = useState(vidasMax);
  const [encendido, setEncendido] = useState<number | null>(null);
  const [repeticion, setRepeticion] = useState(0);
  const [sacudir, setSacudir] = useState(0);
  /** Cuántos sabores del pedido ya dictó el heladero (se ven en la comanda). */
  const [dictado, setDictado] = useState(0);
  const [aviso, setAviso] = useState('');
  const { aviso: avisoRed, enviar, reintentar } = useEnvio();
  const temporizadores = useRef<number[]>([]);
  const ronda = Math.max(1, secuencia.length - 1);

  function luego(ms: number, f: () => void) {
    temporizadores.current.push(window.setTimeout(f, ms));
  }
  useEffect(() => {
    const t = temporizadores.current;
    return () => t.forEach((id) => window.clearTimeout(id));
  }, []);

  function sabor() {
    return Math.floor(Math.random() * SABORES.length);
  }

  function empezar() {
    setVidas(vidasMax);
    setPos(0);
    setAviso('');
    setSecuencia([sabor(), sabor()]);
    setRepeticion((n) => n + 1);
    setFase('mostrando');
  }

  // El heladero dicta el pedido: se enciende cada sabor, uno tras otro.
  useEffect(() => {
    if (fase !== 'mostrando') return;
    const ids: number[] = [];
    setDictado(0);
    secuencia.forEach((s, i) => {
      ids.push(
        window.setTimeout(() => {
          setEncendido(s);
          setDictado(i + 1);
          tocar(SABORES[s].sonido);
        }, 700 + i * paso),
        window.setTimeout(() => setEncendido(null), 700 + i * paso + paso * 0.65),
      );
    });
    ids.push(
      window.setTimeout(() => {
        setPos(0);
        setFase('turno');
      }, 700 + secuencia.length * paso),
    );
    return () => ids.forEach((id) => window.clearTimeout(id));
    // la secuencia solo cambia junto con `repeticion`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase, repeticion]);

  function tocarSabor(i: number) {
    if (fase !== 'turno') return;
    tocar(SABORES[i].sonido);
    setEncendido(i);
    luego(180, () => setEncendido(null));
    if (i === secuencia[pos]) {
      const siguiente = pos + 1;
      setPos(siguiente);
      if (siguiente < secuencia.length) return;
      // Pedido completo.
      if (ronda >= rondas) {
        setFase('fin');
        tocar('premio');
        luego(900, () => void enviar(() => enviarPuntaje(rondas)));
        return;
      }
      setFase('pausa');
      setAviso('¡Pedido listo!');
      luego(500, () => tocar('moneda'));
      luego(1100, () => {
        setAviso('');
        setSecuencia((s) => [...s, sabor()]);
        setRepeticion((n) => n + 1);
        setFase('mostrando');
      });
      return;
    }
    // Sabor equivocado.
    tocar('error');
    setSacudir((n) => n + 1);
    const quedan = vidas - 1;
    setVidas(quedan);
    if (quedan <= 0) {
      setFase('perdido');
      return;
    }
    setFase('pausa');
    setAviso('Ese no era. Escucha otra vez.');
    luego(1100, () => {
      setAviso('');
      setRepeticion((n) => n + 1);
      setFase('mostrando');
    });
  }

  const mensaje =
    fase === 'mostrando'
      ? 'Mira el pedido...'
      : fase === 'turno'
        ? `Tu turno: ${pos}/${secuencia.length}`
        : fase === 'fin'
          ? '¡Pedido completo!'
          : aviso;

  // Qué se ve en el cono: lo que ya va acertando (vacío mientras el heladero dicta).
  const enCono = fase === 'mostrando' || fase === 'espera' || fase === 'perdido' ? 0 : pos;
  const escala = secuencia.length > 6 ? 2 : 3;
  const derrumbe = fase === 'pausa' && aviso.startsWith('Ese');
  const servido = fase === 'pausa' && aviso.startsWith('¡Pedido');

  return (
    <Cabina
      tema="heladeria"
      nombre="Helados"
      icono="helado"
      dia={dia}
      como="El heladero dicta un pedido de sabores. Míralo bien y repítelo en el mismo orden para armar el helado. Cada ronda se agrega un sabor."
      onEmpezar={empezar}
      enunciado={config.enunciado}
      sacudida={sacudir}
      hud={
        <>
          <Dato etiqueta="Pedido" valor={`${Math.min(ronda, rondas)}/${rondas}`} />
          <Barra valor={fase === 'fin' ? rondas : ronda - 1} total={rondas} etiqueta="Pedidos completados" />
          <Dato etiqueta="Vidas" valor={vidas} icono="corazon" alerta={vidas <= 1} />
        </>
      }
    >
      <div className={estilos.mostrador} data-fase={fase} data-secuencia={secuencia.join(',')}>
        <div className={estilos.toldo} aria-hidden="true" />

        <div className={estilos.atencion}>
          <span className={estilos.heladero} aria-hidden="true">
            <Sprite dibujo="gorro" className={estilos.gorro} />
            <Sprite dibujo="buho" className={estilos.buho} />
          </span>
          <p className={estilos.globo} role="status" aria-live="polite">
            {mensaje}
          </p>
        </div>

        <div className={estilos.escena}>
          <div className={estilos.comanda} aria-hidden="true">
            <b className={estilos.titularComanda}>Comanda</b>
            <div className={estilos.espacios}>
              {secuencia.map((s, i) => {
                const visible = fase === 'mostrando' ? i < dictado : fase === 'perdido' ? false : i < pos || fase === 'fin';
                return (
                  <span
                    key={i}
                    className={`${estilos.espacio} ${visible ? estilos.visto : ''}`}
                    style={{ '--c': SABORES[s].color, '--oscuro': SABORES[s].oscuro } as CSSProperties}
                  />
                );
              })}
            </div>
          </div>

          <div
            className={`${estilos.servicio} ${derrumbe ? estilos.derrumbe : ''} ${servido ? estilos.servido : ''}`}
            style={{ '--z': escala } as CSSProperties}
            aria-hidden="true"
          >
            <Sprite dibujo="cono" className={estilos.cono} />
            {secuencia.slice(0, enCono).map((s, i) => (
              <Sprite
                key={i}
                dibujo={SABORES[s].bola}
                className={estilos.bolaCono}
                style={{ '--n': i } as CSSProperties}
              />
            ))}
          </div>
        </div>

        <div className={estilos.vitrina}>
          <div className={estilos.sabores} role="group" aria-label="Sabores">
            {SABORES.map((s, i) => (
              <button
                key={s.nombre}
                type="button"
                className={`${estilos.sabor} ${encendido === i ? estilos.encendido : ''}`}
                style={{ '--c': s.color, '--oscuro': s.oscuro, '--i': i } as CSSProperties}
                onClick={() => tocarSabor(i)}
                disabled={fase !== 'turno'}
                aria-label={s.nombre}
                aria-pressed={encendido === i}
              >
                <Sprite dibujo={s.bola} className={estilos.bola} />
                <span className={estilos.bandeja} aria-hidden="true" />
                <span className={estilos.nombreSabor}>{s.nombre}</span>
              </button>
            ))}
          </div>
          <span className={estilos.vidrio} aria-hidden="true" />
        </div>
        <div className={estilos.meson} aria-hidden="true" />

        {fase === 'perdido' && (
          <div className={estilos.derretido}>
            <Sprite dibujo="helado" className={estilos.cuadro} />
            <p>¡Se derritió el pedido!</p>
            <button type="button" className={estilos.otra} onClick={empezar}>
              Otra vez
            </button>
          </div>
        )}
      </div>
      <Aviso texto={avisoRed} onReintentar={reintentar} />
    </Cabina>
  );
}
