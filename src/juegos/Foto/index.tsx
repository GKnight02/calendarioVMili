import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { PropsJuego, Resultado } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../../sprites/Sprite';
import { PALETA, recolorear } from '../../sprites/paleta';
import { spritePorNombre } from '../../sprites/dibujos';
import { tocar } from '../../hooks/useSonido';
import { Cabina, Dato } from '../Cabina/Cabina';
import { CapaEfectos, useEfectos } from '../efectos/Efectos';
import { Aviso, useJuego } from '../comun';
import { envioDe, estadoEn, respuestaDe, segundosDe, type Escena } from './escena';
import estilos from './Foto.module.css';

/**
 * escenas: lo que se ve (es público: hay que verlo) y las preguntas con sus opciones.
 * Las respuestas viven en el servidor; cada escena se revisa entera, sin decir qué pregunta falló.
 * Si falla, vuelve a mirar la misma escena y responde todo otra vez.
 */
type Config = { enunciado: string; escenas: Escena[] };
type Fase = 'lista' | 'cuenta' | 'mirando' | 'preguntas' | 'enviando' | 'acertada' | 'fallada';

const FALLOS = [
  'Algo no cuadró. Mira otra vez con calma.',
  'Casi... hay un detalle que se te escapó.',
  'Una respuesta no está bien. ¿Viste lo que pasó al final?',
];

export default function Foto({ config, enviarRespuesta, pista, dia }: PropsJuego<Config>) {
  const { dificultad } = useJuego();
  const escenas = config.escenas ?? [];
  const total = escenas.length;
  const [parte, setParte] = useState(0);
  const [fase, setFase] = useState<Fase>('lista');
  const [cuenta, setCuenta] = useState(3);
  const [t, setT] = useState(0);
  const [pregunta, setPregunta] = useState(0);
  const [elegidas, setElegidas] = useState<string[]>([]);
  /** Respuestas de las escenas ya aprobadas por el servidor (se reenvían junto a la actual). */
  const [aprobadas, setAprobadas] = useState<string[]>([]);
  const [completo, setCompleto] = useState(false);
  const [vistazos, setVistazos] = useState(0);
  const [fallos, setFallos] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  const [pendiente, setPendiente] = useState<string | null>(null);
  const [sacudida, setSacudida] = useState(0);
  const zona = useRef<HTMLDivElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const { efectos, lanzarEn } = useEfectos();

  const e = escenas[parte];
  const segundos = e ? segundosDe(e, dificultad) : 0;

  // Cuenta regresiva antes de mirar.
  useEffect(() => {
    if (fase !== 'cuenta') return;
    if (cuenta === 0) {
      setFase('mirando');
      return;
    }
    const id = window.setTimeout(() => {
      setCuenta((c) => c - 1);
      tocar('tic');
    }, 650);
    return () => window.clearTimeout(id);
  }, [fase, cuenta]);

  // El reloj de la escena: al acabarse, ¡clic! y la foto desaparece.
  useEffect(() => {
    if (fase !== 'mirando') return;
    let cuadro = 0;
    const inicio = performance.now();
    const paso = (ahora: number) => {
      const s = (ahora - inicio) / 1000;
      if (s >= segundos) {
        setT(segundos);
        setFase('preguntas');
        tocar('voltear');
        return;
      }
      setT(s);
      cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [fase, segundos]);

  if (!e) return <p>TODO: la foto no tiene escenas.</p>;

  function mirar() {
    setT(0);
    setCuenta(3);
    setPregunta(0);
    setElegidas([]);
    setAviso(null);
    setVistazos((v) => v + 1);
    setFase('cuenta');
    tocar('click');
  }

  async function revisar(actual: string) {
    setFase('enviando');
    setAviso(null);
    setPendiente(null);
    let r: Resultado;
    try {
      r = await enviarRespuesta(envioDe(total, aprobadas, actual));
    } catch {
      r = { correcto: false, intentos: 0, pistas: [], vale: null, error: 'Algo se enredó. Prueba otra vez.' };
    }
    if (r.error) {
      setAviso(r.error);
      setPendiente(actual);
      setFase('fallada');
      tocar('error');
      return;
    }
    if (r.correcto || r.partes?.[parte]) {
      setAprobadas((a) => [...a, actual]);
      if (r.correcto) setCompleto(true);
      setFase('acertada');
      tocar('exito');
      for (let k = 0; k < 3; k++)
        window.setTimeout(() => lanzarEn(marco.current, zona.current, { cantidad: 12, color: k % 2 ? 'var(--fresa)' : 'var(--girasol)', grande: k === 0 }), k * 180);
      return;
    }
    setAviso(FALLOS[fallos % FALLOS.length]);
    setFallos((f) => f + 1);
    setSacudida((s) => s + 1);
    setFase('fallada');
    tocar('error');
  }

  function elegir(opcion: string) {
    if (fase !== 'preguntas') return;
    const nuevas = [...elegidas, opcion];
    setElegidas(nuevas);
    tocar('click');
    if (nuevas.length < e.preguntas.length) setPregunta((p) => p + 1);
    else void revisar(respuestaDe(nuevas));
  }

  function siguiente() {
    setParte((p) => p + 1);
    setFase('lista');
    setT(0);
    setPregunta(0);
    setElegidas([]);
    setAviso(null);
    tocar('nivel');
  }

  /** La escena a los `tiempo` segundos (no es un componente: se pinta en cada cuadro). */
  function escenario(tiempo: number) {
    return (
      <div className={estilos.escenario} aria-hidden="true">
        <span className={estilos.ventana} />
        <span className={estilos.repisa} />
        {e.objetos.map((o, i) => {
          const s = estadoEn(o, tiempo);
          if (!s.visible) return null;
          const dibujo = o.tono ? recolorear(spritePorNombre(s.sprite), { R: o.tono }) : s.sprite;
          return (
            <span
              key={i}
              className={[estilos.objeto, o.grande ? estilos.grande : '', o.flota ? estilos.flota : '', s.voltea ? estilos.voltea : ''].join(' ')}
              style={{ left: `${s.x}%`, top: `${s.y}%`, '--i': i } as CSSProperties}
            >
              <Sprite dibujo={dibujo} className={estilos.sprite} />
            </span>
          );
        })}
      </div>
    );
  }

  const q = e.preguntas[pregunta];
  const restante = Math.max(0, Math.ceil(segundos - t));
  const como =
    `Vas a ver una foto del spa por ${segundos} segundos: fíjate en todo, en lo que hay y en lo que pasa. ` +
    `Después desaparece y te pregunto los detalles. Son ${total} fotos; si una respuesta falla, miras otra vez.`;

  return (
    <Cabina
      tema="spa"
      nombre="Foto en un parpadeo"
      icono="camara"
      dia={dia}
      como={como}
      enunciado={config.enunciado}
      sacudida={sacudida}
      hud={
        <>
          <Dato etiqueta="Foto" valor={`${parte + 1}/${total}`} />
          {fase === 'mirando' ? (
            <Dato etiqueta="Segundos" valor={restante} />
          ) : (
            <Dato etiqueta="Pregunta" valor={fase === 'preguntas' || fase === 'enviando' ? `${Math.min(pregunta + 1, e.preguntas.length)}/${e.preguntas.length}` : '-'} />
          )}
          <Dato etiqueta="Vistazos" valor={vistazos} />
        </>
      }
    >
      <div ref={zona} className={estilos.zona}>
        <div ref={marco} className={`${estilos.marco} ${fase === 'acertada' ? estilos.revelada : ''}`}>
          {fase === 'mirando' || fase === 'acertada' ? (
            <>
              {escenario(fase === 'acertada' ? segundos : t)}
              {fase === 'mirando' && (
                <>
                  <span className={estilos.visor} aria-hidden="true" />
                  <span className={estilos.rec} aria-hidden="true">
                    REC
                  </span>
                  <span className={estilos.reloj} style={{ '--avance': t / segundos } as CSSProperties} aria-hidden="true" />
                  <p className={estilos.oculto} role="status">
                    Mirando la foto {parte + 1}: quedan {restante} segundos
                  </p>
                </>
              )}
            </>
          ) : fase === 'preguntas' || fase === 'enviando' ? (
            <div key={pregunta} className={estilos.preguntaCaja}>
              <span className={estilos.flash} aria-hidden="true" />
              <p className={estilos.numero}>
                Pregunta {pregunta + 1} de {e.preguntas.length}
              </p>
              <p className={estilos.textoPregunta} aria-live="polite">
                {q.texto}
              </p>
              <div className={estilos.opciones}>
                {q.opciones.map((op, k) => (
                  <button key={op} type="button" className={estilos.opcion} onClick={() => elegir(op)} disabled={fase !== 'preguntas'} style={{ '--i': k } as CSSProperties}>
                    {q.colores?.[k] && <span className={estilos.muestra} style={{ background: PALETA[q.colores[k]] }} aria-hidden="true" />}
                    {op}
                  </button>
                ))}
              </div>
              <span className={estilos.puntos} aria-hidden="true">
                {e.preguntas.map((_, k) => (
                  <span key={k} className={k < elegidas.length ? estilos.lleno : k === pregunta ? estilos.actual : ''} />
                ))}
              </span>
            </div>
          ) : (
            <div className={estilos.tapa}>
              {fase === 'cuenta' ? (
                <span key={cuenta} className={estilos.cuenta} aria-live="assertive">
                  {cuenta || '¡Mira!'}
                </span>
              ) : (
                <>
                  <Sprite dibujo="camara" className={estilos.camara} />
                  <p className={estilos.titulo}>
                    Foto {parte + 1} de {total}
                  </p>
                  <p className={estilos.detalle}>
                    {fase === 'fallada'
                      ? 'Vuelve a mirar la misma foto y responde todo otra vez.'
                      : `Tendrás ${segundos} segundos. Fíjate en los colores, en cuántas cosas hay y en lo que pasa.`}
                  </p>
                </>
              )}
            </div>
          )}
        </div>

        <div className={estilos.lado}>
          {fase === 'acertada' && <p className={estilos.bien}>{completo ? '¡Memoria de fotógrafa!' : '¡Todo bien! Así era la foto.'}</p>}
          {fase === 'lista' && (
            <BotonPixel onClick={mirar} variante="primario" sonido={false}>
              ¡Lista!
            </BotonPixel>
          )}
          {fase === 'fallada' && (
            <BotonPixel onClick={mirar} variante="primario" sonido={false}>
              Mirar otra vez
            </BotonPixel>
          )}
          {fase === 'acertada' && !completo && (
            <BotonPixel onClick={siguiente} variante="primario">
              Siguiente foto
            </BotonPixel>
          )}
          <Aviso texto={aviso} onReintentar={pendiente && fase === 'fallada' ? () => void revisar(pendiente) : undefined} />
          {pista && (
            <p className={estilos.pistaExtra}>
              <b>Pista:</b> {pista}
            </p>
          )}
        </div>
        <CapaEfectos efectos={efectos} />
      </div>
    </Cabina>
  );
}
