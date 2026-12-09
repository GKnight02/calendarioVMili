import { useEffect, useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Aviso, barajar, Enunciado, useEnvio } from '../comun';
import estilos from './Memoria.module.css';

type Config = { enunciado: string; sprites: string[] };
type Carta = { id: number; sprite: string };

/** Parejas: voltea dos cartas; si son iguales, se quedan. */
export default function Memoria({ config, enviarPuntaje }: PropsJuego<Config>) {
  const [cartas] = useState<Carta[]>(() =>
    barajar(config.sprites.flatMap((s, i) => [{ id: i * 2, sprite: s }, { id: i * 2 + 1, sprite: s }])),
  );
  const [abiertas, setAbiertas] = useState<number[]>([]);
  const [halladas, setHalladas] = useState<string[]>([]);
  const [movidas, setMovidas] = useState(0);
  const { aviso, enviar } = useEnvio();
  const total = config.sprites.length;

  useEffect(() => {
    if (abiertas.length !== 2) return;
    const [a, b] = abiertas.map((i) => cartas[i]);
    const t = window.setTimeout(
      () => {
        if (a.sprite === b.sprite) {
          tocar('moneda');
          setHalladas((h) => [...h, a.sprite]);
        }
        setAbiertas([]);
      },
      a.sprite === b.sprite ? 250 : 750,
    );
    return () => window.clearTimeout(t);
  }, [abiertas, cartas]);

  useEffect(() => {
    if (halladas.length === total && total > 0) void enviar(() => enviarPuntaje(halladas.length));
  }, [halladas, total, enviar, enviarPuntaje]);

  function voltear(i: number) {
    if (abiertas.length >= 2 || abiertas.includes(i) || halladas.includes(cartas[i].sprite)) return;
    tocar('voltear');
    if (abiertas.length === 1) setMovidas((m) => m + 1);
    setAbiertas((a) => [...a, i]);
  }

  const columnas = cartas.length > 12 ? 4 : cartas.length > 8 ? 4 : 3;

  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      <p className={estilos.marcador}>
        <span>
          Parejas {halladas.length}/{total}
        </span>
        <span>Movidas {movidas}</span>
      </p>
      <div className={estilos.tablero} style={{ gridTemplateColumns: `repeat(${columnas}, 1fr)` }}>
        {cartas.map((c, i) => {
          const vista = abiertas.includes(i) || halladas.includes(c.sprite);
          return (
            <button
              key={c.id}
              type="button"
              className={`${estilos.carta} ${vista ? estilos.vista : ''} ${halladas.includes(c.sprite) ? estilos.hallada : ''}`}
              onClick={() => voltear(i)}
              aria-label={vista ? c.sprite : `Carta ${i + 1}, boca abajo`}
            >
              {vista ? <Sprite dibujo={c.sprite} /> : <span className={estilos.dorso} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
      <Aviso texto={aviso} />
    </div>
  );
}
