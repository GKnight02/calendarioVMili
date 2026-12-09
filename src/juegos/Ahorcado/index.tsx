import { useCallback, useEffect, useState } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { tocar } from '../../hooks/useSonido';
import { Aviso, Enunciado, useEnvio } from '../comun';
import estilos from './Ahorcado.module.css';

/** mascara llega del servidor ("___ ____"): nunca la palabra. */
type Config = { enunciado: string; mascara: string; vidas?: number };

const TECLADO = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

/** Adivina letra por letra. El servidor solo dice dónde está cada letra pedida. */
export default function Ahorcado({ config, enviarRespuesta, probarLetra }: PropsJuego<Config>) {
  const vidasMax = config.vidas ?? 6;
  const [letras, setLetras] = useState<string[]>(() => [...config.mascara]);
  const [usadas, setUsadas] = useState<Record<string, 'si' | 'no'>>({});
  const [vidas, setVidas] = useState(vidasMax);
  const [ocupado, setOcupado] = useState(false);
  const { aviso, setAviso, enviar } = useEnvio();
  const completa = !letras.includes('_');

  useEffect(() => {
    if (completa) void enviar(() => enviarRespuesta(letras.join('')));
  }, [completa, letras, enviar, enviarRespuesta]);

  const probar = useCallback(
    async (l: string) => {
      const letra = l.toLowerCase();
      if (ocupado || usadas[letra] || vidas <= 0 || completa) return;
      setOcupado(true);
      try {
        const pos = await probarLetra(letra);
        if (pos.length) {
          tocar('moneda');
          setLetras((ls) => ls.map((c, i) => (pos.includes(i) ? letra : c)));
          setUsadas((u) => ({ ...u, [letra]: 'si' }));
        } else {
          tocar('error');
          setUsadas((u) => ({ ...u, [letra]: 'no' }));
          setVidas((v) => v - 1);
        }
      } catch {
        setAviso('No pude revisar esa letra. Prueba otra vez.');
      } finally {
        setOcupado(false);
      }
    },
    [ocupado, usadas, vidas, completa, probarLetra, setAviso],
  );

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (/^[a-zñ]$/i.test(e.key)) void probar(e.key === 'ñ' || e.key === 'Ñ' ? 'n' : e.key);
    }
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [probar]);

  function reiniciar() {
    tocar('click');
    setLetras([...config.mascara]);
    setUsadas({});
    setVidas(vidasMax);
  }

  return (
    <div>
      <Enunciado>{config.enunciado}</Enunciado>
      <div className={estilos.vidas} aria-label={`${vidas} corazones`}>
        {Array.from({ length: vidasMax }, (_, i) => (
          <Sprite key={i} dibujo="corazon" className={i < vidas ? '' : estilos.perdida} />
        ))}
      </div>
      <p className={estilos.palabra} aria-label={letras.map((c) => (c === '_' ? 'hueco' : c === ' ' ? 'espacio' : c)).join(', ')}>
        {letras.map((c, i) => (
          <span key={i} className={c === ' ' ? estilos.espacio : c === '_' ? estilos.hueco : estilos.letra}>
            {c === '_' || c === ' ' ? '' : c.toUpperCase()}
          </span>
        ))}
      </p>

      {vidas <= 0 ? (
        <div className={estilos.perdio}>
          <p>Se acabaron los corazones. No pasa nada: otra vez.</p>
          <BotonPixel onClick={reiniciar}>Probar otra vez</BotonPixel>
        </div>
      ) : (
        <div className={estilos.teclado}>
          {TECLADO.map((fila) => (
            <div key={fila} className={estilos.fila}>
              {[...fila].map((t) => {
                const estado = usadas[t.toLowerCase()];
                return (
                  <button
                    key={t}
                    type="button"
                    className={`${estilos.tecla} ${estado ? estilos[estado] : ''}`}
                    disabled={!!estado || ocupado || completa}
                    onClick={() => probar(t)}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
      <Aviso texto={aviso} />
    </div>
  );
}
