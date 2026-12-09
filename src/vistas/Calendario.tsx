import { useEffect, useRef, useState } from 'react';
import { fechaLarga } from '../api/cliente';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { Dialogo } from '../componentes/Dialogo/Dialogo';
import { Estante } from '../componentes/Estante/Estante';
import { Girasol } from '../componentes/Girasol/Girasol';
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
  const temporizador = useRef(0);
  const manana = sumarUnDia(estado.hoy);
  const porAbrir = estado.dias.filter((d) => d.estado === 'disponible').length;

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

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
    <main className={comun.pagina}>
      <header className={comun.encabezado}>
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
          <Estante dias={estado.dias} manana={manana} onAbrir={onAbrir} onBloqueada={bloqueada} onSecreto={jugo} />
        </section>

        <aside className={estilos.lado}>
          <Girasol completados={estado.completados} />
          <div className={estilos.botones}>
            <BotonPixel icono="vale" variante="secundario" onClick={onVales} ancho>
              Mis vales
              {estado.valesSinPedir > 0 && <span className={estilos.contador}>{estado.valesSinPedir}</span>}
            </BotonPixel>
            {estado.dias[24]?.estado === 'completado' && (
              <BotonPixel icono="sobre" variante="fresa" onClick={() => onAbrir(25)} ancho>
                Leer la carta
              </BotonPixel>
            )}
          </div>
        </aside>
      </div>

      {aviso && (
        <div className={estilos.aviso} key={aviso.id} onClick={() => setAviso(null)}>
          <Dialogo texto={aviso.texto} personaje="buho" />
        </div>
      )}
    </main>
  );
}
