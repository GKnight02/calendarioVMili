import { useEffect, useRef, useState } from 'react';
import { api, fechaLarga } from '../api/cliente';
import { Ajustar } from '../componentes/Ajustar/Ajustar';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { Dialogo } from '../componentes/Dialogo/Dialogo';
import { Estante } from '../componentes/Estante/Estante';
import { Trasfondo } from '../componentes/Trasfondo/Trasfondo';
import { Girasol } from '../componentes/Girasol/Girasol';
import { NotasCaballero, type Nota } from '../componentes/NotasCaballero/NotasCaballero';
import { usePuntero } from '../hooks/usePuntero';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { tocar } from '../hooks/useSonido';
import type { DiaResumen, Estado } from '../tipos';
import comun from './vistas.module.css';
import estilos from './Calendario.module.css';

type Props = {
  estado: Estado;
  onAbrir: (n: number) => void;
  onVales: () => void;
};

function sumarUnDia(iso: string) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** El estante 3D con las 25 cajitas (forma en componentes/Estante/diseno.ts) y el girasol. */
export function Calendario({ estado, onAbrir, onVales }: Props) {
  const [aviso, setAviso] = useState<{ texto: string; id: number } | null>(null);
  const [notas, setNotas] = useState<Nota[]>([]);
  const [verNotas, setVerNotas] = useState(false);
  const movil = useMediaQuery('(max-width: 599px)');
  const compacto = !useMediaQuery('(min-width: 900px) and (min-height: 620px)');
  const tamano = compacto ? 'chico' : 'normal';
  const temporizador = useRef(0);
  const raiz = useRef<HTMLElement>(null);
  usePuntero(raiz);
  const manana = sumarUnDia(estado.hoy);
  const porAbrir = estado.dias.filter((d) => d.estado === 'disponible').length;

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  useEffect(() => {
    if (!verNotas) return;
    const cerrar = (e: KeyboardEvent) => e.key === 'Escape' && setVerNotas(false);
    window.addEventListener('keydown', cerrar);
    return () => window.removeEventListener('keydown', cerrar);
  }, [verNotas]);

  // los mensajes del caballero G llegan con los vales ganados; se recargan al superar un día
  useEffect(() => {
    let vivo = true;
    api
      .vales()
      .then(({ vales }) => vivo && setNotas(vales.map((v) => ({ dia: v.dia, mensaje: v.mensaje }))))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [estado.completados]);

  function avisar(texto: string) {
    window.clearTimeout(temporizador.current);
    setAviso({ texto, id: Date.now() });
    temporizador.current = window.setTimeout(() => setAviso(null), 4200);
  }

  function bloqueada(d: DiaResumen) {
    avisar(d.abre === manana ? `Esta cajita abre mañana a medianoche. Ya falta poco.` : `Esta cajita abre el ${fechaLarga(d.abre)}. Paciencia.`);
  }

  function jugo() {
    tocar('moneda');
    avisar('TODO: un mensaje escondido para cuando encuentre la cajita de jugo.');
  }

  const subtitulo =
    estado.completados >= 25
      ? 'Abriste las 25. El girasol floreció.'
      : porAbrir === 0
        ? 'Hoy ya abriste todo. Mañana hay más.'
        : porAbrir === 1
          ? 'Tienes 1 cajita por abrir'
          : `Tienes ${porAbrir} cajitas por abrir`;

  return (
    <main ref={raiz} className={estilos.pantalla}>
      <header className={estilos.cabecera}>
        <div className={comun.bloque}>
          <h1 className={comun.titulo}>
            Para <em>Milagros</em>
          </h1>
          <p className={comun.subtitulo}>
            {fechaLarga(estado.hoy)} · {subtitulo}
          </p>
        </div>
      </header>

      <div className={estilos.escena}>
        <section className={estilos.estanteZona} aria-label="Estante con 25 cajitas">
          <Trasfondo />
          <Ajustar ancho={movil ? 340 : 620}>
            <Estante dias={estado.dias} manana={manana} onAbrir={onAbrir} onBloqueada={bloqueada} onSecreto={jugo} />
          </Ajustar>
        </section>

        <aside className={estilos.lado}>
          <Girasol completados={estado.completados} className={estilos.girasol} />
          <div className={estilos.botones}>
            <BotonPixel icono="vale" variante="secundario" tamano={tamano} onClick={onVales} ancho>
              Mis vales
              {estado.valesSinPedir > 0 && <span className={estilos.contador}>{estado.valesSinPedir}</span>}
            </BotonPixel>
            <BotonPixel icono="sobre" variante="noche" tamano={tamano} onClick={() => setVerNotas(true)} ancho className={estilos.soloCompacto}>
              Mensajes
              {notas.length > 0 && <span className={estilos.contador}>{notas.length}</span>}
            </BotonPixel>
            {estado.dias[24]?.estado === 'completado' && (
              <BotonPixel icono="sobre" variante="fresa" tamano={tamano} onClick={() => onAbrir(25)} ancho>
                Leer la carta
              </BotonPixel>
            )}
          </div>
          <div className={estilos.notasLado}>
            <NotasCaballero notas={notas} ajustada />
          </div>
        </aside>
      </div>

      {verNotas && (
        <div className={estilos.velo} onClick={() => setVerNotas(false)}>
          <div className={estilos.hoja} role="dialog" aria-modal="true" aria-label="Mensajes del caballero G" onClick={(e) => e.stopPropagation()}>
            <NotasCaballero notas={notas} ajustada />
            <BotonPixel variante="secundario" onClick={() => setVerNotas(false)} ancho>
              Cerrar
            </BotonPixel>
          </div>
        </div>
      )}

      {aviso && (
        <div className={estilos.aviso} key={aviso.id} onClick={() => setAviso(null)}>
          <Dialogo texto={aviso.texto} personaje="buho" />
        </div>
      )}
    </main>
  );
}
