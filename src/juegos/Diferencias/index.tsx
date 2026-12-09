import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { conPixeles } from '../../sprites/paleta';
import { spritePorNombre } from '../../sprites/dibujos';
import { tocar } from '../../hooks/useSonido';
import { Aviso, Enunciado, useEnvio } from '../comun';
import comun from '../comun.module.css';
import estilos from './Diferencias.module.css';

type Cambio = { x: number; y: number; c: string };
type Config = { enunciado: string; sprite: string; cambios: Cambio[] };

/** Dos dibujos casi iguales: toca las diferencias en el de la derecha. */
export default function Diferencias({ config, enviarPuntaje }: PropsJuego<Config>) {
  const base = spritePorNombre(config.sprite);
  const cambiado = useMemo(() => conPixeles(base, config.cambios.map((c) => [c.x, c.y, c.c])), [base, config.cambios]);
  const [halladas, setHalladas] = useState<number[]>([]);
  const [fallo, setFallo] = useState<{ x: number; y: number } | null>(null);
  const enviado = useRef(false);
  const { aviso, enviar } = useEnvio();
  const ancho = base[0].length;
  const alto = base.length;

  useEffect(() => {
    if (halladas.length !== config.cambios.length || enviado.current) return;
    enviado.current = true;
    void enviar(() => enviarPuntaje(halladas.length));
  }, [halladas, config.cambios.length, enviar, enviarPuntaje]);

  function tocarDibujo(e: MouseEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * ancho);
    const y = Math.floor(((e.clientY - r.top) / r.height) * alto);
    const i = config.cambios.findIndex((c, j) => !halladas.includes(j) && Math.abs(c.x - x) <= 1 && Math.abs(c.y - y) <= 1);
    if (i >= 0) {
      tocar('moneda');
      setHalladas((h) => [...h, i]);
    } else {
      tocar('error');
      setFallo({ x, y });
      window.setTimeout(() => setFallo(null), 400);
    }
  }

  const marcas = (
    <>
      {halladas.map((i) => {
        const c = config.cambios[i];
        return (
          <span
            key={i}
            className={estilos.marca}
            style={{ left: `${((c.x - 1) / ancho) * 100}%`, top: `${((c.y - 1) / alto) * 100}%`, width: `${(3 / ancho) * 100}%`, height: `${(3 / alto) * 100}%` }}
          />
        );
      })}
    </>
  );

  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      <p className={comun.marcador}>
        <span>
          Encontradas {halladas.length}/{config.cambios.length}
        </span>
      </p>
      <div className={estilos.pares}>
        <div className={estilos.cuadro}>
          <Sprite dibujo={base} className={estilos.dibujo} titulo="Dibujo original" />
          {marcas}
        </div>
        <div className={`${estilos.cuadro} ${estilos.tocable}`} onClick={tocarDibujo}>
          <Sprite dibujo={cambiado} className={estilos.dibujo} titulo="Dibujo con diferencias" />
          {marcas}
          {fallo && (
            <span
              className={estilos.fallo}
              style={{ left: `${(fallo.x / ancho) * 100}%`, top: `${(fallo.y / alto) * 100}%`, width: `${100 / ancho}%`, height: `${100 / alto}%` }}
            />
          )}
        </div>
      </div>
      <Aviso texto={aviso} />
    </div>
  );
}
