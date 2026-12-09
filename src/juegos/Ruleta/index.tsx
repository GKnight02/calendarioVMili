import { useEffect, useRef, useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { tocar } from '../../hooks/useSonido';
import { Aviso, Enunciado, useEnvio } from '../comun';
import estilos from './Ruleta.module.css';

/** 8 opciones; "gana" es el índice donde siempre termina (el premio real es el del día). */
type Config = { enunciado: string; opciones: string[]; gana?: number };

// Recorrido en sentido horario por el borde de una grilla 3x3.
const ANILLO = [0, 1, 2, 5, 8, 7, 6, 3];
const CELDA_A_OPCION: Record<number, number> = { 0: 0, 1: 1, 2: 2, 5: 3, 8: 4, 7: 5, 6: 6, 3: 7 };

/** Ruleta de feria: una luz salta de casilla en casilla y frena sola. */
export default function Ruleta({ config, enviarPuntaje }: PropsJuego<Config>) {
  const opciones = config.opciones.slice(0, 8);
  while (opciones.length < 8) opciones.push('Sorpresa');
  const gana = Math.min(7, Math.max(0, config.gana ?? 0));
  const [luz, setLuz] = useState<number | null>(null);
  const [girando, setGirando] = useState(false);
  const [listo, setListo] = useState(false);
  const { aviso, enviar } = useEnvio();
  const temporizador = useRef<number>(0);

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  function girar() {
    if (girando || listo) return;
    setGirando(true);
    tocar('click');
    const vueltas = 3;
    const pasos = vueltas * 8 + gana + 1;
    let paso = 0;
    const siguiente = () => {
      setLuz(paso % 8);
      tocar('paso');
      paso++;
      if (paso >= pasos) {
        setGirando(false);
        setListo(true);
        tocar('premio');
        temporizador.current = window.setTimeout(() => void enviar(() => enviarPuntaje(1)), 1100);
        return;
      }
      const resto = pasos - paso;
      temporizador.current = window.setTimeout(siguiente, resto < 6 ? 120 + (6 - resto) * 70 : 60);
    };
    siguiente();
  }

  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      <div className={estilos.grilla}>
        {Array.from({ length: 9 }, (_, celda) => {
          if (celda === 4) {
            return (
              <button key="centro" type="button" className={estilos.centro} onClick={girar} disabled={girando || listo}>
                {listo ? '¡Listo!' : girando ? '...' : 'Girar'}
              </button>
            );
          }
          const i = CELDA_A_OPCION[celda];
          const encendida = luz !== null && ANILLO[luz] === celda;
          return (
            <div
              key={celda}
              className={`${estilos.casilla} ${encendida ? estilos.encendida : ''} ${listo && encendida ? estilos.ganadora : ''}`}
            >
              {opciones[i]}
            </div>
          );
        })}
      </div>
      <p className={estilos.resultado} aria-live="polite">
        {listo ? `Te tocó: ${opciones[gana]}` : ' '}
      </p>
      <Aviso texto={aviso} />
    </div>
  );
}
