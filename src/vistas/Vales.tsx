import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { api, ErrorApi, mensajeDeError } from '../api/cliente';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { Dialogo } from '../componentes/Dialogo/Dialogo';
import { Cargando, ErrorPixel } from '../componentes/Estados/Estados';
import { TarjetaVale, disenoDe } from '../componentes/TarjetaVale/TarjetaVale';
import { Sprite } from '../sprites/Sprite';
import { tocar } from '../hooks/useSonido';
import type { Vale } from '../tipos';
import comun from './vistas.module.css';
import estilos from './Vales.module.css';

type Props = { onVolver: () => void; onSinSesion: () => void; onCambio: () => void };

type Filtro = 'todos' | Vale['estado'];
const FILTROS: { id: Filtro; texto: string }[] = [
  { id: 'todos', texto: 'Todos' },
  { id: 'disponible', texto: 'Por canjear' },
  { id: 'pedido', texto: 'Pedidos' },
  { id: 'canjeado', texto: 'Canjeados' },
];
const ETIQUETA: Record<Vale['estado'], string> = { disponible: 'Por canjear', pedido: 'Pedido', canjeado: 'Canjeado' };

/** Inventario de premios. "Canjear" lo pasa a pedido y abre WhatsApp con el mensaje listo. */
export function Vales({ onVolver, onSinSesion, onCambio }: Props) {
  const [vales, setVales] = useState<Vale[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [pidiendo, setPidiendo] = useState<number | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [abierto, setAbierto] = useState<number | null>(null);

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
  const cuenta = (f: Filtro) => (f === 'todos' ? (vales?.length ?? 0) : (vales?.filter((v) => v.estado === f).length ?? 0));
  const visibles = (vales ?? []).filter((v) => filtro === 'todos' || v.estado === filtro);
  const detalle = vales?.find((v) => v.dia === abierto) ?? null;

  function acciones(v: Vale) {
    return (
      <>
        {v.estado === 'disponible' && (
          <BotonPixel tamano="chico" onClick={() => canjear(v)} disabled={pidiendo !== null} sonido="abrir">
            {pidiendo === v.dia ? '...' : 'Canjear'}
          </BotonPixel>
        )}
        {v.estado === 'pedido' && (
          <BotonPixel tamano="chico" variante="secundario" onClick={() => canjear(v)} disabled={pidiendo !== null}>
            Recordarle
          </BotonPixel>
        )}
      </>
    );
  }

  return (
    <main className={estilos.pantalla}>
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
        <>
          {aviso && <Dialogo key={aviso} texto={aviso} personaje="corazon" />}
          <nav className={estilos.filtros} aria-label="Filtrar vales">
            {FILTROS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`${estilos.filtro} ${filtro === f.id ? estilos.activo : ''}`}
                onClick={() => setFiltro(f.id)}
                aria-pressed={filtro === f.id}
              >
                {f.texto}
                <span className={estilos.cuenta}>{cuenta(f.id)}</span>
              </button>
            ))}
          </nav>

          <ul className={estilos.rejilla}>
            {visibles.length === 0 && <li className={estilos.nada}>No hay vales en esta pestaña.</li>}
            {visibles.map((v, i) => (
              <li key={v.dia} style={{ '--i': i } as CSSProperties}>
                <button
                  type="button"
                  className={`${estilos.ficha} ${estilos[v.estado]}`}
                  data-modelo={disenoDe(v.dia).modelo}
                  onClick={() => setAbierto(v.dia)}
                  aria-label={`Vale del día ${v.dia}: ${v.premio}. ${ETIQUETA[v.estado]}`}
                >
                  <span className={estilos.dia}>Día {v.dia}</span>
                  <Sprite dibujo={v.premio_sprite} className={estilos.icono} />
                  <span className={estilos.nombre}>{v.premio}</span>
                  <span className={estilos.sello}>{ETIQUETA[v.estado]}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {detalle && (
        <div className={estilos.velo} onClick={() => setAbierto(null)}>
          <div className={estilos.hoja} role="dialog" aria-modal="true" aria-label={`Vale del día ${detalle.dia}`} onClick={(e) => e.stopPropagation()}>
            <div className={estilos.hojaCuerpo}>
              <TarjetaVale vale={detalle}>{acciones(detalle)}</TarjetaVale>
            </div>
            <BotonPixel variante="secundario" onClick={() => setAbierto(null)} ancho>
              Cerrar
            </BotonPixel>
          </div>
        </div>
      )}
    </main>
  );
}
