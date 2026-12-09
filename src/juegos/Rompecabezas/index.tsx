import { useEffect, useMemo, useRef, useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { dibujoAUrl } from '../../sprites/Sprite';
import { spritePorNombre } from '../../sprites/dibujos';
import { tocar } from '../../hooks/useSonido';
import { Aviso, barajar, Enunciado, useEnvio } from '../comun';
import estilos from './Rompecabezas.module.css';

/** imagen: ruta a una foto propia (public/media/...). Si no hay, usa un sprite. */
type Config = { enunciado: string; imagen?: string | null; sprite?: string };

const LADO = 3;

function desordenar(): number[] {
  const base = Array.from({ length: LADO * LADO }, (_, i) => i);
  let o = barajar(base);
  while (o.every((v, i) => v === i)) o = barajar(base);
  return o;
}

/** 9 piezas: toca dos para cambiarlas de lugar. */
export default function Rompecabezas({ config, enviarPuntaje }: PropsJuego<Config>) {
  const url = useMemo(
    () => config.imagen || dibujoAUrl(spritePorNombre(config.sprite ?? 'girasol'), 'C'),
    [config.imagen, config.sprite],
  );
  const [piezas, setPiezas] = useState<number[]>(desordenar);
  const [elegida, setElegida] = useState<number | null>(null);
  const { aviso, enviar } = useEnvio();
  const enviado = useRef(false);
  const lista = piezas.every((v, i) => v === i);

  useEffect(() => {
    if (!lista || enviado.current) return;
    enviado.current = true;
    tocar('exito');
    const t = window.setTimeout(() => void enviar(() => enviarPuntaje(1)), 700);
    return () => window.clearTimeout(t);
  }, [lista, enviar, enviarPuntaje]);

  function tocarPieza(pos: number) {
    if (lista) return;
    if (elegida === null) {
      tocar('paso');
      setElegida(pos);
      return;
    }
    if (elegida !== pos) {
      tocar('voltear');
      setPiezas((p) => {
        const n = [...p];
        [n[elegida], n[pos]] = [n[pos], n[elegida]];
        return n;
      });
    }
    setElegida(null);
  }

  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      <div className={estilos.zona}>
        <div className={`${estilos.tablero} ${lista ? estilos.lista : ''}`}>
          {piezas.map((pieza, pos) => (
            <button
              key={pos}
              type="button"
              className={`${estilos.pieza} ${elegida === pos ? estilos.elegida : ''} ${pieza === pos ? estilos.bien : ''}`}
              style={{
                backgroundImage: `url(${url})`,
                backgroundPosition: `${(pieza % LADO) * 50}% ${Math.floor(pieza / LADO) * 50}%`,
              }}
              onClick={() => tocarPieza(pos)}
              aria-label={`Pieza en posición ${pos + 1}`}
            />
          ))}
        </div>
        <figure className={estilos.guia}>
          <img src={url} alt="Imagen completa" />
          <figcaption>Así queda</figcaption>
        </figure>
      </div>
      <Aviso texto={aviso} />
    </div>
  );
}
