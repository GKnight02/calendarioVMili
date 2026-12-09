import { useCallback, useEffect, useState } from 'react';
import { api, ErrorApi, mensajeDeError } from '../api/cliente';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { Dialogo } from '../componentes/Dialogo/Dialogo';
import { Cargando, ErrorPixel } from '../componentes/Estados/Estados';
import { TarjetaVale } from '../componentes/TarjetaVale/TarjetaVale';
import { Sprite } from '../sprites/Sprite';
import { tocar } from '../hooks/useSonido';
import type { Vale } from '../tipos';
import comun from './vistas.module.css';
import estilos from './Vales.module.css';

type Props = { onVolver: () => void; onSinSesion: () => void; onCambio: () => void };

/** Inventario de premios. "Canjear" lo pasa a pedido y abre WhatsApp con el mensaje listo. */
export function Vales({ onVolver, onSinSesion, onCambio }: Props) {
  const [vales, setVales] = useState<Vale[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [pidiendo, setPidiendo] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setVales((await api.vales()).vales);
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 401) onSinSesion();
      else setError(e);
    }
  }, [onSinSesion]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function canjear(v: Vale) {
    setPidiendo(v.dia);
    setAviso(null);
    // Abrimos la pestaña antes del await para que el navegador no la bloquee.
    const pestana = window.open('', '_blank');
    try {
      const { vale, enlace } = await api.pedirVale(v.dia);
      tocar('moneda');
      setVales((lista) => lista?.map((x) => (x.dia === vale.dia ? vale : x)) ?? null);
      setAviso(`Listo. Tu vale de ${vale.premio.toLowerCase()} ya está pedido.`);
      onCambio();
      if (pestana) pestana.location.href = enlace;
      else window.location.href = enlace;
    } catch (e) {
      pestana?.close();
      tocar('error');
      setAviso(mensajeDeError(e));
    } finally {
      setPidiendo(null);
    }
  }

  const disponibles = vales?.filter((v) => v.estado === 'disponible').length ?? 0;

  return (
    <main className={`${comun.pagina} ${comun.angosta}`}>
      <header className={comun.encabezado}>
        <BotonPixel variante="noche" tamano="chico" onClick={onVolver} className={comun.volver}>
          ◀ Volver
        </BotonPixel>
        <div className={comun.bloque}>
          <h1 className={comun.titulo}>Mis vales</h1>
          {vales && vales.length > 0 && (
            <p className={comun.subtitulo}>
              {vales.length} {vales.length === 1 ? 'ganado' : 'ganados'} · {disponibles} por canjear
            </p>
          )}
        </div>
      </header>

      {error ? (
        <ErrorPixel mensaje={mensajeDeError(error)} onReintentar={cargar} />
      ) : !vales ? (
        <Cargando texto="Buscando tus vales" />
      ) : vales.length === 0 ? (
        <div className={estilos.vacio}>
          <Sprite dibujo="vale" className={estilos.vacioSprite} />
          <p>Todavía no tienes vales. Abre la cajita de hoy y gana el primero.</p>
          <BotonPixel onClick={onVolver}>Ir al calendario</BotonPixel>
        </div>
      ) : (
        <div className={comun.pila}>
          {aviso && <Dialogo key={aviso} texto={aviso} personaje="corazon" />}
          <ul className={estilos.lista}>
            {vales.map((v) => (
              <li key={v.dia}>
                <TarjetaVale vale={v}>
                  {v.estado === 'disponible' && (
                    <BotonPixel tamano="chico" onClick={() => canjear(v)} disabled={pidiendo !== null} sonido="abrir">
                      {pidiendo === v.dia ? '...' : 'Canjear'}
                    </BotonPixel>
                  )}
                  {v.estado === 'pedido' && (
                    <BotonPixel
                      tamano="chico"
                      variante="secundario"
                      onClick={() => canjear(v)}
                      disabled={pidiendo !== null}
                    >
                      Recordarle
                    </BotonPixel>
                  )}
                </TarjetaVale>
              </li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}
