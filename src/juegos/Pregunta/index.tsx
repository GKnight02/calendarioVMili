import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import type { PropsJuego, Resultado } from '../../tipos';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { ambienteDe, type Tarjeta } from '../ambientes';
import { Cabina, Dato } from '../Cabina/Cabina';
import { Aviso, EntradaRespuesta, Opciones, pendiente, rutaMedia, useEnvio, useJuego, useSacudir } from '../comun';
import estilos from './Pregunta.module.css';

type Parte = { enunciado: string; opciones?: string[]; placeholder?: string; audio?: string; inicio_seg?: number; duracion_seg?: number };
/** preguntas: una o más partes. (enunciado/opciones sueltos: formato antiguo de una sola parte) */
type Config = { preguntas?: Parte[]; enunciado?: string; placeholder?: string; opciones?: string[]; categoria?: string };

type Reaccion = { tipo: 'bien' | 'mal'; n: number } | null;

/** Colores que se reconocen en las opciones (tarjeta "paleta"). */
const COLORES: [RegExp, string][] = [
  [/negr/i, 'var(--noche)'],
  [/azul/i, 'var(--azul)'],
  [/marr[oó]n|caf[eé]/i, 'var(--madera)'],
  [/rosad|rosa\b/i, 'color-mix(in srgb, var(--fresa) 55%, var(--hueso))'],
  [/morad|lila|violeta/i, 'var(--violeta)'],
  [/blanc/i, 'var(--hueso)'],
  [/roj/i, 'var(--fresa)'],
  [/dorad/i, 'var(--girasol-oscuro)'],
  [/verde/i, 'var(--hoja)'],
  [/amarill/i, 'var(--girasol)'],
];

function muestras(opcion: string): ReactNode {
  const partes = opcion.split(/,|\by\b/).map((p) => p.trim()).filter(Boolean);
  const colores = partes.map((p) => COLORES.find(([re]) => re.test(p))?.[1]).filter(Boolean) as string[];
  if (!colores.length) return null;
  return (
    <span className={estilos.muestras} aria-hidden="true">
      {colores.map((c, i) => (
        <span key={i} style={{ background: c }} />
      ))}
    </span>
  );
}

/**
 * Pregunta del día. Una parte: se responde al toque. Varias partes: se muestran una por una
 * y al final se envía una sola respuesta con las partes unidas por "|".
 * La tarjeta cambia con el ambiente (calendario, menú, pizarra, expediente...).
 */
export default function Pregunta({ config, enviarRespuesta, dia }: PropsJuego<Config>) {
  const { ambiente } = useJuego();
  const amb = ambienteDe(ambiente);
  const tarjeta: Tarjeta = amb?.tarjeta ?? 'cartel';
  const partes: Parte[] = config.preguntas?.length
    ? config.preguntas
    : [{ enunciado: config.enunciado ?? '', opciones: config.opciones, placeholder: config.placeholder }];
  const [reaccion, setReaccion] = useState<Reaccion>(null);
  const rotulo = config.categoria ?? amb?.rotulo ?? (partes.length > 1 ? `${partes.length} preguntas` : 'Pregunta del día');

  function alResultado(r: Resultado) {
    if (r.error) return;
    setReaccion((p) => ({ tipo: r.correcto ? 'bien' : 'mal', n: (p?.n ?? 0) + 1 }));
  }

  const como =
    partes.length > 1
      ? `Son ${partes.length} preguntas. Respóndelas todas y al final revisamos.`
      : partes[0].opciones?.length
        ? 'Elige la respuesta correcta. Si fallas, puedes seguir probando.'
        : 'Escribe tu respuesta. Mayúsculas y tildes no importan.';

  return (
    <Cabina tema="concurso" nombre="Pregunta" icono="estrella" dia={dia} como={como} sacudida={reaccion?.tipo === 'mal' ? reaccion.n : 0}>
      {partes.length > 1 ? (
        <Cuestionario partes={partes} tarjeta={tarjeta} rotulo={rotulo} enviar={enviarRespuesta} onResultado={alResultado} reaccion={reaccion} />
      ) : (
        <>
          <TarjetaPregunta tarjeta={tarjeta} rotulo={rotulo} reaccion={reaccion}>
            {partes[0].enunciado || 'TODO: escribe la pregunta'}
          </TarjetaPregunta>
          <div className={estilos.respuestas}>
            {partes[0].opciones?.length ? (
              <Opciones
                opciones={partes[0].opciones}
                enviar={enviarRespuesta}
                onResultado={alResultado}
                compactas={partes[0].opciones.every((o) => o.length <= 12)}
                decorar={tarjeta === 'paleta' ? muestras : undefined}
              />
            ) : (
              <EntradaRespuesta
                placeholder={partes[0].placeholder}
                variante={tarjeta === 'papel' || tarjeta === 'calendario' ? 'papel' : 'pantalla'}
                enviar={enviarRespuesta}
                onResultado={alResultado}
              />
            )}
          </div>
        </>
      )}
    </Cabina>
  );
}

/** Fragmento de audio de una parte (adivinar por el sonido). */
function Fragmento({ ruta, inicio = 0, duracion }: { ruta: string; inicio?: number; duracion?: number }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [sonando, setSonando] = useState(false);
  const [avance, setAvance] = useState(0);
  const lista = !pendiente(ruta);

  useEffect(() => {
    const a = ref.current;
    return () => a?.pause();
  }, []);

  function alternar() {
    const a = ref.current;
    if (!a) return;
    tocar('click');
    if (a.paused) {
      // Recorte: arranca en `inicio` y, al terminar la ventana, vuelve a empezar.
      if (a.currentTime < inicio || (duracion && a.currentTime >= inicio + duracion)) a.currentTime = inicio;
      void a.play().then(() => setSonando(true)).catch(() => setSonando(false));
    } else {
      a.pause();
      setSonando(false);
    }
  }

  if (!lista) return <p className={`${estilos.fragmento} ${estilos.todo}`}>TODO: agrega el audio ({ruta})</p>;
  return (
    <div className={`${estilos.fragmento} ${sonando ? estilos.suena : ''}`}>
      <audio
        ref={ref}
        src={rutaMedia(ruta)}
        preload="auto"
        onLoadedMetadata={(e) => {
          e.currentTarget.currentTime = inicio;
        }}
        onEnded={() => {
          setSonando(false);
          setAvance(0);
        }}
        onTimeUpdate={(e) => {
          const a = e.currentTarget;
          if (!duracion) {
            if (a.duration) setAvance(a.currentTime / a.duration);
            return;
          }
          const t = a.currentTime - inicio;
          if (t >= duracion) {
            a.pause();
            a.currentTime = inicio;
            setSonando(false);
            setAvance(0);
          } else setAvance(Math.max(0, t) / duracion);
        }}
      />
      <button type="button" className={estilos.escuchar} onClick={alternar}>
        <Sprite dibujo="nota" className={estilos.notaAudio} />
        {sonando ? 'Pausa' : 'Escuchar'}
      </button>
      <span className={estilos.barra} aria-hidden="true">
        <span style={{ width: `${avance * 100}%` }} />
      </span>
    </div>
  );
}

function TarjetaPregunta({
  tarjeta,
  rotulo,
  reaccion,
  paso,
  children,
}: {
  tarjeta: Tarjeta;
  rotulo: string;
  reaccion: Reaccion;
  paso?: string;
  children: ReactNode;
}) {
  return (
    <div
      key={`${reaccion?.n ?? 0}-${paso ?? ''}`}
      className={`${estilos.tarjeta} ${estilos[tarjeta]} ${reaccion ? estilos[reaccion.tipo] : ''}`}
    >
      {tarjeta === 'cartel' && (
        <>
          <span className={`${estilos.focos} ${estilos.arriba}`} aria-hidden="true" />
          <span className={`${estilos.focos} ${estilos.abajo}`} aria-hidden="true" />
        </>
      )}
      {tarjeta === 'calendario' && <span className={estilos.anillas} aria-hidden="true" />}
      {tarjeta === 'expediente' && <span className={estilos.sello} aria-hidden="true">Secreto</span>}
      {tarjeta === 'papel' && <span className={estilos.cinta} aria-hidden="true" />}
      <p className={estilos.categoria}>
        {rotulo}
        {paso && <span className={estilos.paso}> · {paso}</span>}
      </p>
      <h2 className={`${estilos.pregunta} ${pendiente(children) ? estilos.todo : ''}`}>{children}</h2>
    </div>
  );
}

/** Varias partes: una por una, resumen editable y un solo envío. */
function Cuestionario({
  partes,
  tarjeta,
  rotulo,
  enviar: enviarRespuesta,
  onResultado,
  reaccion,
}: {
  partes: Parte[];
  tarjeta: Tarjeta;
  rotulo: string;
  enviar: (r: string) => Promise<Resultado>;
  onResultado: (r: Resultado) => void;
  reaccion: Reaccion;
}) {
  const [elegidas, setElegidas] = useState<string[]>(() => partes.map(() => ''));
  const [paso, setPaso] = useState(0);
  const [texto, setTexto] = useState('');
  const [bien, setBien] = useState(false);
  const { enviando, aviso, sacudida, enviar } = useEnvio();
  const resumen = useRef<HTMLDivElement>(null);
  useSacudir(resumen, sacudida);
  const total = partes.length;
  const enResumen = paso >= total;
  const actual = partes[paso];
  const respondidas = elegidas.filter(Boolean).length;

  function responder(valor: string) {
    if (!valor.trim()) return;
    tocar('moneda');
    const nuevas = elegidas.map((e, i) => (i === paso ? valor.trim() : e));
    setElegidas(nuevas);
    // Si ya estaba todo respondido (editando desde el resumen), vuelve al resumen.
    const siguiente = nuevas.every(Boolean) && elegidas.every(Boolean) ? total : paso + 1;
    setTexto(nuevas[siguiente] ?? '');
    setPaso(siguiente);
  }

  function irA(i: number) {
    if (bien) return;
    tocar('voltear');
    setTexto(elegidas[i] ?? '');
    setPaso(i);
  }

  async function probar() {
    const r = await enviar(() => enviarRespuesta(elegidas.join('|')));
    if (!r) return;
    onResultado(r);
    if (r.correcto) {
      setBien(true);
      tocar('combo');
    }
  }

  function alEscribir(e: FormEvent) {
    e.preventDefault();
    responder(texto);
  }

  return (
    <div className={estilos.cuestionario}>
      <div className={estilos.marcador}>
        <Dato etiqueta="Respondidas" valor={`${respondidas}/${total}`} />
        <ol className={estilos.puntos} aria-label="Preguntas">
          {partes.map((_, i) => (
            <li key={i}>
              <button
                type="button"
                className={[estilos.punto, elegidas[i] ? estilos.lleno : '', i === paso ? estilos.actual : ''].join(' ')}
                onClick={() => irA(i)}
                disabled={!elegidas[i] && i !== paso}
                aria-label={`Pregunta ${i + 1}${elegidas[i] ? `: ${elegidas[i]}` : ''}`}
              >
                {i + 1}
              </button>
            </li>
          ))}
        </ol>
      </div>

      {!enResumen && actual && (
        <>
          <TarjetaPregunta tarjeta={tarjeta} rotulo={rotulo} reaccion={null} paso={`${paso + 1} de ${total}`}>
            {actual.enunciado || 'TODO: escribe la pregunta'}
          </TarjetaPregunta>
          {actual.audio && <Fragmento key={`audio-${paso}`} ruta={actual.audio} inicio={actual.inicio_seg} duracion={actual.duracion_seg} />}
          {actual.opciones?.length ? (
            <div key={paso} className={`${estilos.eleccion} ${actual.opciones.every((o) => o.length <= 12) ? estilos.cortas : ''}`}>
              {actual.opciones.map((o, i) => (
                <button
                  key={`${o}-${i}`}
                  type="button"
                  className={`${estilos.boton} ${elegidas[paso] === o ? estilos.marcada : ''}`}
                  style={{ '--i': i } as CSSProperties}
                  onClick={() => responder(o)}
                >
                  <span className={estilos.letra}>{'ABCDEFGH'[i]}</span>
                  {tarjeta === 'paleta' && muestras(o)}
                  <span className={pendiente(o) ? estilos.todo : ''}>{o}</span>
                </button>
              ))}
            </div>
          ) : (
            <form className={estilos.escribir} onSubmit={alEscribir}>
              <input
                className={estilos.campo}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder={actual.placeholder ?? 'Escribe aquí'}
                aria-label={actual.enunciado}
                autoComplete="off"
                maxLength={120}
              />
              <BotonPixel type="submit" disabled={!texto.trim()} sonido={false}>
                Siguiente
              </BotonPixel>
            </form>
          )}
        </>
      )}

      {enResumen && (
        <div ref={resumen} className={`${estilos.resumen} ${estilos[tarjeta]} ${reaccion ? estilos[reaccion.tipo] : ''}`}>
          <p className={estilos.categoria}>{bien ? 'Todo bien' : 'Tus respuestas'}</p>
          <ol className={estilos.lista}>
            {partes.map((p, i) => (
              <li key={i} style={{ '--i': i } as CSSProperties}>
                <button type="button" className={estilos.fila} onClick={() => irA(i)} disabled={bien}>
                  <span className={estilos.numero}>{i + 1}</span>
                  <span className={estilos.enunciadoCorto}>{p.enunciado}</span>
                  <b className={estilos.elegida}>{elegidas[i]}</b>
                </button>
              </li>
            ))}
          </ol>
          {!bien && <p className={estilos.ayuda}>Toca una para cambiarla.</p>}
          <BotonPixel ancho tamano="grande" onClick={probar} disabled={enviando || bien} sonido={false}>
            {enviando ? 'Revisando...' : bien ? '¡Sí!' : 'Probar respuestas'}
          </BotonPixel>
        </div>
      )}
      <Aviso texto={aviso} />
    </div>
  );
}
