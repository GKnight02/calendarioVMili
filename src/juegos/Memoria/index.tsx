import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { por } from '../ambientes';
import { Aviso, barajar, useEnvio, useJuego } from '../comun';
import estilos from './Memoria.module.css';

/** cartas: sprites de las parejas (sprites: nombre antiguo). vistazo: false para no mostrarlas al inicio. */
type Config = { enunciado: string; cartas?: string[]; sprites?: string[]; vistazo?: boolean };
type Carta = { id: number; sprite: string };

/** Parejas: voltea dos cartas; si son iguales, se quedan. Encadenar aciertos suma racha. */
export default function Memoria({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const sprites = (config.cartas ?? config.sprites ?? []).filter(Boolean).slice(0, 16);
  const { dificultad } = useJuego();
  // Fácil: un buen vistazo; media: uno corto; difícil: ninguno.
  const vistazo = config.vistazo === false ? 0 : por(dificultad, [2500, 1200, config.vistazo ? 1200 : 0]);
  const [cartas] = useState<Carta[]>(() =>
    barajar(sprites.flatMap((s, i) => [{ id: i * 2, sprite: s }, { id: i * 2 + 1, sprite: s }])),
  );
  const [fase, setFase] = useState<'espera' | 'vistazo' | 'jugando' | 'fin'>('espera');
  const [abiertas, setAbiertas] = useState<number[]>([]);
  const [halladas, setHalladas] = useState<string[]>([]);
  const [error, setError] = useState<number[]>([]);
  const [movidas, setMovidas] = useState(0);
  const [racha, setRacha] = useState(0);
  const { aviso, enviar, reintentar } = useEnvio();
  const { efectos, lanzarEn } = useEfectos();
  const mesa = useRef<HTMLDivElement>(null);
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const total = sprites.length;

  useEffect(() => {
    if (fase !== 'vistazo') return;
    const t = window.setTimeout(() => {
      tocar('voltear');
      setFase('jugando');
    }, vistazo);
    return () => window.clearTimeout(t);
  }, [fase, vistazo]);

  useEffect(() => {
    if (abiertas.length !== 2) return;
    const [i, j] = abiertas;
    const iguales = cartas[i].sprite === cartas[j].sprite;
    const t = window.setTimeout(
      () => {
        if (iguales) {
          const nuevaRacha = racha + 1;
          tocar(nuevaRacha >= 2 ? 'combo' : 'moneda');
          setHalladas((h) => [...h, cartas[i].sprite]);
          setRacha(nuevaRacha);
          lanzarEn(botones.current[i], mesa.current, { texto: nuevaRacha >= 2 ? `Racha x${nuevaRacha}` : '+1' });
          lanzarEn(botones.current[j], mesa.current, { cantidad: 8 });
          setAbiertas([]);
        } else {
          tocar('error');
          setRacha(0);
          setError([i, j]);
          window.setTimeout(() => {
            setError([]);
            setAbiertas([]);
          }, 520);
        }
      },
      iguales ? 260 : 520,
    );
    return () => window.clearTimeout(t);
    // racha se lee al momento del acierto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abiertas, cartas, lanzarEn]);

  // Todas las parejas: se envía una sola vez. (Sin `fase` en las dependencias: si no,
  // el cambio a 'fin' limpiaba el temporizador y el puntaje nunca salía.)
  const enviado = useRef(false);
  useEffect(() => {
    if (halladas.length !== total || total === 0 || enviado.current) return;
    enviado.current = true;
    setFase('fin');
    const t = window.setTimeout(() => void enviar(() => enviarPuntaje(halladas.length)), 900);
    return () => window.clearTimeout(t);
  }, [halladas, total, enviar, enviarPuntaje]);

  function voltear(i: number) {
    if (fase !== 'jugando' || abiertas.length >= 2 || abiertas.includes(i) || halladas.includes(cartas[i].sprite)) return;
    tocar('voltear');
    if (abiertas.length === 1) setMovidas((m) => m + 1);
    setAbiertas((a) => [...a, i]);
  }

  // Con muchas cartas (más de 10 parejas) el CSS decide las columnas según el ancho.
  const muchas = cartas.length > 20;
  const columnas = cartas.length <= 6 ? 3 : cartas.length <= 16 ? 4 : 5;
  const estrellas = movidas <= total + 1 ? 3 : movidas <= total * 2 ? 2 : 1;

  return (
    <Cabina
      tema="cartas"
      nombre="Memoria"
      icono="corazon"
      dia={dia}
      como={
        vistazo
          ? 'Primero verás todas las cartas un momento. Memorízalas y encuentra las parejas.'
          : 'Las cartas empiezan boca abajo. Encuentra las parejas.'
      }
      onEmpezar={() => setFase(vistazo ? 'vistazo' : 'jugando')}
      enunciado={config.enunciado}
      hud={
        <>
          <Dato etiqueta="Parejas" valor={`${halladas.length}/${total}`} />
          <Barra valor={halladas.length} total={total} etiqueta="Parejas encontradas" />
          <Dato etiqueta="Movidas" valor={movidas} />
          <Dato etiqueta="Racha" valor={racha} alerta={racha >= 3} />
        </>
      }
    >
      {fase === 'vistazo' && <p className={estilos.vistazo}>¡Mira bien!</p>}
      <div
        ref={mesa}
        className={`${estilos.tablero} ${muchas ? estilos.muchas : ''} ${fase === 'fin' ? estilos.fin : ''}`}
        style={muchas ? undefined : { gridTemplateColumns: `repeat(${columnas}, 1fr)` }}
      >
        {cartas.map((c, i) => {
          const hallada = halladas.includes(c.sprite);
          const vista = fase === 'vistazo' || fase === 'fin' || abiertas.includes(i) || hallada;
          return (
            <button
              key={c.id}
              ref={(el) => {
                botones.current[i] = el;
              }}
              type="button"
              className={[
                estilos.carta,
                vista ? estilos.vista : '',
                hallada ? estilos.hallada : '',
                error.includes(i) ? estilos.error : '',
              ].join(' ')}
              style={{ '--i': i } as CSSProperties}
              onClick={() => voltear(i)}
              aria-label={vista ? c.sprite : `Carta ${i + 1}, boca abajo`}
            >
              <span className={estilos.giro}>
                <span className={`${estilos.cara} ${estilos.dorso}`} aria-hidden="true">
                  <span className={estilos.rombo} />
                </span>
                <span className={`${estilos.cara} ${estilos.frente}`}>
                  <Sprite dibujo={c.sprite} className={estilos.dibujo} />
                </span>
              </span>
            </button>
          );
        })}
        <CapaEfectos efectos={efectos} />
      </div>
      {fase === 'fin' && (
        <div className={estilos.resultado}>
          <span className={estilos.estrellas} aria-label={`${estrellas} de 3 estrellas`}>
            {[0, 1, 2].map((k) => (
              <Sprite
                key={k}
                dibujo="estrella"
                className={k < estrellas ? estilos.estrellaSi : estilos.estrellaNo}
                style={{ '--i': k } as CSSProperties}
              />
            ))}
          </span>
          <p>Todas en {movidas} movidas</p>
        </div>
      )}
      <Aviso texto={aviso} onReintentar={reintentar} />
    </Cabina>
  );
}
