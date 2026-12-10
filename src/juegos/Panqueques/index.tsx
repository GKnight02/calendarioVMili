import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego } from '../../tipos';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { Barra, Cabina, Dato } from '../Cabina/Cabina';
import { por } from '../ambientes';
import { Aviso, useEnvio, useJuego } from '../comun';
import estilos from './Panqueques.module.css';

/** meta: cuántos panqueques hay que servir en su punto. */
type Config = { enunciado: string; meta?: number };

type Pan = { fase: 'vacia' | 'lado1' | 'lado2' | 'quemada'; t: number; espera: number; enfria: number; vuelta: number };
type Partida = 'espera' | 'jugando' | 'perdido' | 'fin';

const ARRANQUE = [0.4, 1.9, 3.4];
const nuevaPan = (espera: number): Pan => ({ fase: 'vacia', t: 0, espera, enfria: 0, vuelta: 0 });

/**
 * Tres sartenes al fuego. Cada panqueque se cocina por un lado, hay que voltearlo cuando
 * está dorado y servirlo cuando la otra cara también lo está. Crudo o quemado cuesta una vida.
 */
export default function Panqueques({ config, enviarPuntaje, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const meta = Math.max(3, Math.min(config.meta ?? 8, 14));
  // Segundos de cocción: antes de `a` está crudo, entre `a` y `b` está en su punto, después de `b` se quema.
  const [a, b] = por<[number, number]>(dificultad, [[2.0, 5.2], [2.2, 4.6], [2.2, 4.0]]);
  const pausa = por(dificultad, [1.6, 1.3, 1.0]);
  const vidasMax = por(dificultad, [4, 3, 3]);
  const total = b * 1.15;

  const pansRef = useRef<Pan[]>(ARRANQUE.map(nuevaPan));
  const juego = useRef({ vidas: vidasMax, servidas: 0 });
  const [pans, setPans] = useState<Pan[]>(() => pansRef.current.map((p) => ({ ...p })));
  const [partida, setPartida] = useState<Partida>('espera');
  const [vidas, setVidas] = useState(vidasMax);
  const [servidas, setServidas] = useState(0);
  const [mensaje, setMensaje] = useState('');
  const [sacudir, setSacudir] = useState(0);
  const { aviso: avisoRed, enviar, reintentar } = useEnvio();
  const temporizadores = useRef<number[]>([]);
  const mensajeId = useRef<number | undefined>(undefined);

  const luego = useCallback((ms: number, f: () => void) => {
    temporizadores.current.push(window.setTimeout(f, ms));
  }, []);
  useEffect(() => {
    const t = temporizadores.current;
    return () => {
      t.forEach((id) => window.clearTimeout(id));
      window.clearTimeout(mensajeId.current);
    };
  }, []);

  const foto = useCallback(() => setPans(pansRef.current.map((p) => ({ ...p }))), []);

  const decir = useCallback((texto: string) => {
    setMensaje(texto);
    window.clearTimeout(mensajeId.current);
    mensajeId.current = window.setTimeout(() => setMensaje(''), 1500);
  }, []);

  const perder = useCallback(
    (aviso: string) => {
      if (juego.current.vidas <= 0) return;
      juego.current.vidas -= 1;
      setVidas(juego.current.vidas);
      setSacudir((n) => n + 1);
      tocar('error');
      if (juego.current.vidas <= 0) {
        setPartida('perdido');
        setMensaje('');
      } else decir(aviso);
    },
    [decir],
  );

  function empezar() {
    pansRef.current = ARRANQUE.map(nuevaPan);
    juego.current = { vidas: vidasMax, servidas: 0 };
    setVidas(vidasMax);
    setServidas(0);
    setMensaje('');
    foto();
    setPartida('jugando');
  }

  // El reloj de la cocina: avanza la cocción de cada sartén.
  useEffect(() => {
    if (partida !== 'jugando') return;
    let ultimo = performance.now();
    const id = window.setInterval(() => {
      const ahora = performance.now();
      const dt = Math.min(0.25, (ahora - ultimo) / 1000);
      ultimo = ahora;
      let quemadas = 0;
      for (const p of pansRef.current) {
        if (p.enfria > 0) p.enfria = Math.max(0, p.enfria - dt);
        if (p.fase === 'vacia') {
          p.espera -= dt;
          if (p.espera <= 0) {
            p.fase = 'lado1';
            p.t = 0;
            p.vuelta += 1;
          }
        } else if (p.fase === 'quemada') {
          p.t += dt;
          if (p.t > 1.5) Object.assign(p, nuevaPan(pausa), { vuelta: p.vuelta });
        } else {
          p.t += dt;
          if (p.t > b) {
            p.fase = 'quemada';
            p.t = 0;
            quemadas += 1;
          }
        }
      }
      foto();
      for (let i = 0; i < quemadas; i++) perder('Se quemó uno');
    }, 50);
    return () => window.clearInterval(id);
  }, [partida, b, pausa, foto, perder]);

  function tocarSarten(i: number) {
    if (partida !== 'jugando') return;
    const p = pansRef.current[i];
    if (p.enfria > 0) return;
    if (p.fase === 'quemada') {
      Object.assign(p, nuevaPan(pausa), { vuelta: p.vuelta });
      tocar('click');
      foto();
      return;
    }
    if (p.fase === 'vacia') return;
    if (p.t < a) {
      p.enfria = 0.5;
      foto();
      perder('Aún está cruda');
      return;
    }
    if (p.fase === 'lado1') {
      p.fase = 'lado2';
      p.t = 0;
      p.vuelta += 1;
      tocar('voltear');
      decir('¡Vuelta!');
      foto();
      return;
    }
    // Segunda cara lista: al plato.
    Object.assign(p, nuevaPan(pausa), { vuelta: p.vuelta });
    juego.current.servidas += 1;
    setServidas(juego.current.servidas);
    foto();
    if (juego.current.servidas >= meta) {
      setPartida('fin');
      setMensaje('');
      tocar('premio');
      luego(900, () => void enviar(() => enviarPuntaje(meta)));
      return;
    }
    tocar('moneda');
    decir('¡Al plato!');
  }

  const guia =
    partida === 'fin'
      ? '¡Desayuno listo!'
      : mensaje ||
        (servidas === 0 ? 'Voltea cuando esté dorado' : `Faltan ${meta - servidas} para el desayuno`);

  return (
    <Cabina
      tema="cocina"
      nombre="Desayuno"
      icono="crepe"
      dia={dia}
      como="Cada panqueque se cocina por los dos lados. Tócalo cuando esté dorado para voltearlo y luego para servirlo. Crudo o quemado te cuesta una vida."
      onEmpezar={empezar}
      enunciado={config.enunciado}
      sacudida={sacudir}
      hud={
        <>
          <Dato etiqueta="Platos" valor={`${servidas}/${meta}`} />
          <Barra valor={servidas} total={meta} etiqueta="Panqueques servidos" />
          <Dato etiqueta="Vidas" valor={vidas} icono="corazon" alerta={vidas <= 1} />
        </>
      }
    >
      <div className={estilos.cocina} data-partida={partida}>
        <div className={estilos.campana} aria-hidden="true">
          <span className={estilos.luz} />
          <span className={estilos.luz} />
        </div>

        <div className={estilos.atencion}>
          <span className={estilos.cocinero} aria-hidden="true">
            <Sprite dibujo="gorro" className={estilos.gorro} />
            <Sprite dibujo="buho" className={estilos.buho} />
          </span>
          <p className={estilos.globo} role="status" aria-live="polite">
            {guia}
          </p>
        </div>

        <div className={estilos.estufa} role="group" aria-label="Sartenes">
          {pans.map((p, i) => {
            const cocinando = p.fase === 'lado1' || p.fase === 'lado2';
            const lista = cocinando && p.t >= a;
            const dibujo = p.fase === 'quemada' ? 'torta_quemada' : lista ? 'torta_dorada' : 'torta_cruda';
            const accion =
              p.fase === 'vacia' ? 'Esperando masa' : p.fase === 'quemada' ? 'Quemado: retirar' : !lista ? 'Cruda' : p.fase === 'lado1' ? 'Voltear' : 'Servir';
            return (
              <button
                key={i}
                type="button"
                className={`${estilos.celda} ${lista ? estilos.lista : ''} ${p.fase === 'quemada' ? estilos.quemada : ''}`}
                data-pan={i}
                data-fase={p.fase}
                data-lista={lista ? 'si' : 'no'}
                style={{ '--i': i } as CSSProperties}
                onClick={() => tocarSarten(i)}
                disabled={partida !== 'jugando'}
                aria-label={`Sartén ${i + 1}: ${accion}`}
              >
                <span className={estilos.humo} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className={estilos.fogon} aria-hidden="true">
                  <Sprite dibujo="sarten" className={estilos.sarten} />
                  {p.fase !== 'vacia' && (
                    <Sprite key={p.vuelta} dibujo={dibujo} className={`${estilos.torta} ${p.fase === 'lado2' ? estilos.vuelta : ''}`} />
                  )}
                  {p.fase === 'vacia' && p.espera < 0.5 && <span className={estilos.masa} />}
                </span>
                <span className={estilos.fuego} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </span>
                <span className={estilos.termometro} aria-hidden="true">
                  <span className={estilos.crudo} style={{ width: `${(a / total) * 100}%` }} />
                  <span className={estilos.punto} style={{ width: `${((b - a) / total) * 100}%` }} />
                  <span className={estilos.marca} style={{ left: `${cocinando ? Math.min(100, (p.t / total) * 100) : 0}%` }} data-visible={cocinando} />
                </span>
                <span className={estilos.accion}>{accion}</span>
              </button>
            );
          })}
        </div>

        <div className={estilos.mesa}>
          <div className={estilos.pila} aria-hidden="true" style={{ '--n': servidas } as CSSProperties}>
            <Sprite dibujo="plato" className={estilos.plato} />
            {Array.from({ length: servidas }, (_, n) => (
              <Sprite key={n} dibujo="torta_lado" className={estilos.tortita} style={{ '--k': n } as CSSProperties} />
            ))}
            {servidas > 0 && <Sprite dibujo="mantequilla" className={estilos.mantequilla} />}
          </div>
          <div className={estilos.nota} aria-hidden="true">
            <b>Pedido</b>
            <span>{meta} panqueques</span>
            <span>dorados por los dos lados</span>
          </div>
        </div>

        {partida === 'perdido' && (
          <div className={estilos.quemado}>
            <Sprite dibujo="torta_quemada" className={estilos.cuadro} />
            <p>¡Se quemó el desayuno!</p>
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
