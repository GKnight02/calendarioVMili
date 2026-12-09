import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BotonPixel } from '../../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../../sprites/Sprite';
import { tocar } from '../../hooks/useSonido';
import { useSacudir } from '../comun';
import estilos from './Cabina.module.css';

/**
 * Cada minijuego tiene su propia "consola": un tema de color, un fondo de pantalla
 * y un personaje. Así ningún día se ve igual al anterior.
 */
export type Tema =
  | 'concurso'
  | 'bosque'
  | 'podio'
  | 'linea'
  | 'cartas'
  | 'sopa'
  | 'jardin'
  | 'dulceria'
  | 'taller'
  | 'raspadita'
  | 'feria'
  | 'laberinto'
  | 'detective'
  | 'boveda'
  | 'cine'
  | 'radio';

type Props = {
  tema: Tema;
  /** Nombre del minijuego, como el título de un cartucho. */
  nombre: string;
  /** Sprite que acompaña al nombre y protagoniza la pantalla de título. */
  icono: string;
  dia: number;
  /** Instrucción corta para la pantalla de título. */
  como?: string;
  /** Pregunta o consigna del día (viene de la config). */
  enunciado?: ReactNode;
  /** Marcador: usa <Dato> y <Barra>. */
  hud?: ReactNode;
  /** Sin pantalla de título (por defecto sí la hay). */
  sinIntro?: boolean;
  onEmpezar?: () => void;
  /** Cambia este número para sacudir la pantalla (un fallo, un golpe). */
  sacudida?: number;
  /** Algo encima del juego (cuenta regresiva, resultado). */
  capa?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function Cabina({
  tema,
  nombre,
  icono,
  dia,
  como,
  enunciado,
  hud,
  sinIntro,
  onEmpezar,
  sacudida = 0,
  capa,
  className,
  children,
}: Props) {
  const [jugando, setJugando] = useState(!!sinIntro);
  const pantalla = useRef<HTMLDivElement>(null);
  useSacudir(pantalla, sacudida);

  function empezar() {
    tocar('arranque');
    setJugando(true);
    onEmpezar?.();
  }

  return (
    <section className={`${estilos.cabina} ${className ?? ''}`} data-tema={tema} aria-label={nombre}>
      <header className={estilos.etiqueta}>
        <span className={estilos.ficha}>
          <Sprite dibujo={icono} className={estilos.iconoEtiqueta} />
        </span>
        <span className={estilos.nombre}>{nombre}</span>
        <span className={estilos.nivel}>
          <small>Nivel</small>
          {String(dia).padStart(2, '0')}
        </span>
      </header>

      <div ref={pantalla} className={estilos.pantalla}>
        <span className={estilos.reflejo} aria-hidden="true" />
        {jugando ? (
          <div className={estilos.juego}>
            {hud && <div className={estilos.hud}>{hud}</div>}
            {enunciado && <h2 className={estilos.enunciado}>{enunciado}</h2>}
            {children}
          </div>
        ) : (
          <PantallaTitulo nombre={nombre} icono={icono} como={como} dia={dia} onEmpezar={empezar} />
        )}
        {jugando && capa}
      </div>

      <div className={estilos.base} aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </section>
  );
}

function PantallaTitulo({
  nombre,
  icono,
  como,
  dia,
  onEmpezar,
}: {
  nombre: string;
  icono: string;
  como?: string;
  dia: number;
  onEmpezar: () => void;
}) {
  const chispas = [0, 1, 2, 3, 4, 5, 6, 7];
  return (
    <div className={estilos.titulo}>
      <div className={estilos.escenario} aria-hidden="true">
        {chispas.map((i) => (
          <span key={i} className={estilos.chispa} style={{ '--i': i } as CSSProperties} />
        ))}
        <span className={estilos.halo} />
        <Sprite dibujo={icono} className={estilos.heroe} />
        <span className={estilos.suelo} />
      </div>
      <p className={estilos.dia}>Día {dia}</p>
      <h2 className={estilos.nombreGrande}>
        {[...nombre].map((c, i) => (
          <span key={i} style={{ '--i': i } as CSSProperties}>
            {c === ' ' ? ' ' : c}
          </span>
        ))}
      </h2>
      {como && <p className={estilos.como}>{como}</p>}
      <BotonPixel tamano="grande" onClick={onEmpezar} sonido={false} className={estilos.jugar}>
        Jugar
      </BotonPixel>
    </div>
  );
}

/** Un valor del marcador. Al cambiar, el número salta. */
export function Dato({
  etiqueta,
  valor,
  icono,
  alerta,
}: {
  etiqueta: string;
  valor: ReactNode;
  icono?: string;
  alerta?: boolean;
}) {
  return (
    <span className={`${estilos.dato} ${alerta ? estilos.alerta : ''}`}>
      {icono && <Sprite dibujo={icono} className={estilos.iconoDato} />}
      <span className={estilos.etiquetaDato}>{etiqueta}</span>
      <b key={String(valor)} className={estilos.valor}>
        {valor}
      </b>
    </span>
  );
}

/** Barra en bloques (vida, progreso, tiempo). */
export function Barra({ valor, total, etiqueta }: { valor: number; total: number; etiqueta: string }) {
  const bloques = Math.max(1, Math.min(total, 20));
  const llenos = Math.round((Math.max(0, Math.min(valor, total)) / total) * bloques);
  return (
    <span className={estilos.barra} role="meter" aria-label={etiqueta} aria-valuemin={0} aria-valuemax={total} aria-valuenow={valor}>
      {Array.from({ length: bloques }, (_, i) => (
        <span key={i} className={i < llenos ? estilos.lleno : ''} />
      ))}
    </span>
  );
}
