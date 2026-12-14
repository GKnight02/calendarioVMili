import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ErrorApi, fechaCorta, fechaHora, fechaLarga, mensajeDeError, type ResumenAdmin } from '../api/cliente';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { Cargando, ErrorPixel } from '../componentes/Estados/Estados';
import { MarcoPixel } from '../componentes/MarcoPixel/MarcoPixel';
import { Sprite } from '../sprites/Sprite';
import { NOMBRES_JUEGO } from '../juegos/registro';
import { AdminMensajes } from './AdminMensajes';
import comun from './vistas.module.css';
import estilos from './Admin.module.css';

type Props = { onProbar: (n: number) => void; onSalir: () => void };

const EVENTOS: Record<string, string> = {
  entrada: 'Entró',
  entrada_fallida: 'Frase incorrecta',
  intento: 'Intento',
  completado: 'Completó',
  pedido: 'Pidió vale',
  entregado: 'Entregaste',
};

/** Panel solo para él: progreso, intentos, vales pedidos y vista previa de cualquier día. */
export function Admin({ onProbar, onSalir }: Props) {
  const [resumen, setResumen] = useState<ResumenAdmin | null>(null);
  const [necesitaClave, setNecesitaClave] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [frase, setFrase] = useState('');
  const [clave, setClave] = useState('');
  const [errorLogin, setErrorLogin] = useState<string | null>(null);
  const [entregando, setEntregando] = useState<number | null>(null);
  const [pestana, setPestana] = useState<'progreso' | 'mensajes'>('progreso');

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setResumen(await api.adminResumen());
      setNecesitaClave(false);
    } catch (e) {
      if (e instanceof ErrorApi && (e.estado === 401 || e.estado === 403)) setNecesitaClave(true);
      else setError(e);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setErrorLogin(null);
    try {
      await api.adminEntrar(frase, clave);
      setClave('');
      await cargar();
    } catch (err) {
      setErrorLogin(mensajeDeError(err));
    }
  }

  async function entregar(n: number) {
    setEntregando(n);
    try {
      await api.entregar(n);
      await cargar();
    } finally {
      setEntregando(null);
    }
  }

  function mensajeGuardado(dia: number, mensaje: string | null) {
    setResumen((r) => r && { ...r, dias: r.dias.map((d) => (d.dia === dia ? { ...d, mensaje } : d)) });
  }

  if (necesitaClave) {
    return (
      <main className={`${comun.pagina} ${estilos.login}`}>
        <MarcoPixel variante="noche" relleno="grande">
          <form className={estilos.formulario} onSubmit={entrar}>
            <h1 className={comun.titulo}>Panel</h1>
            <label>
              Frase de entrada
              <input value={frase} onChange={(e) => setFrase(e.target.value)} autoComplete="off" />
            </label>
            <label>
              Clave de admin
              <input type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" />
            </label>
            <BotonPixel type="submit" ancho disabled={!frase || !clave}>
              Entrar al panel
            </BotonPixel>
            <p className={estilos.errorLogin} role="alert">
              {errorLogin ?? ''}
            </p>
          </form>
        </MarcoPixel>
      </main>
    );
  }

  if (error) return <ErrorPixel mensaje={mensajeDeError(error)} onReintentar={cargar} />;
  if (!resumen) return <Cargando texto="Cargando el panel" />;

  const completados = resumen.dias.filter((d) => d.completado_en).length;
  const pedidos = resumen.dias.filter((d) => d.vale_estado === 'pedido');
  const intentos = resumen.dias.reduce((s, d) => s + (d.intentos ?? 0), 0);

  return (
    <main className={comun.pagina}>
      <header className={comun.encabezado}>
        <div className={comun.bloque}>
          <h1 className={comun.titulo}>Panel</h1>
          <p className={comun.subtitulo}>
            Hoy en Lima: {fechaLarga(resumen.hoy)} {resumen.simulada && <span className={comun.insignia}>Fecha simulada</span>}
          </p>
        </div>
        <BotonPixel variante="noche" tamano="chico" onClick={onSalir}>
          Ver su calendario
        </BotonPixel>
      </header>

      <nav className={estilos.pestanas} aria-label="Secciones del panel">
        {(['progreso', 'mensajes'] as const).map((p) => (
          <BotonPixel
            key={p}
            tamano="chico"
            variante={pestana === p ? 'primario' : 'noche'}
            aria-pressed={pestana === p}
            onClick={() => setPestana(p)}
          >
            {p === 'progreso' ? 'Progreso' : 'Mensajes'}
          </BotonPixel>
        ))}
      </nav>

      {pestana === 'mensajes' ? (
        <>
          <h2 className={estilos.seccion}>Mensajes de los vales</h2>
          <AdminMensajes dias={resumen.dias} onGuardado={mensajeGuardado} />
        </>
      ) : (
        <>
          <div className={estilos.cifras}>
            <MarcoPixel variante="noche" relleno="chico">
              <p className={estilos.cifra}>{completados}/25</p>
              <p>días completados</p>
            </MarcoPixel>
            <MarcoPixel variante="noche" relleno="chico">
              <p className={estilos.cifra}>{intentos}</p>
              <p>intentos en total</p>
            </MarcoPixel>
            <MarcoPixel variante={pedidos.length ? 'papel' : 'noche'} relleno="chico">
              <p className={estilos.cifra}>{pedidos.length}</p>
              <p>vales por entregar</p>
            </MarcoPixel>
          </div>

          <h2 className={estilos.seccion}>Los 25 días</h2>
          <ul className={estilos.dias}>
            {resumen.dias.map((d) => {
              const abierto = resumen.hoy >= d.abre;
              return (
                <li key={d.dia} className={`${estilos.dia} ${d.completado_en ? estilos.hecho : abierto ? estilos.abierto : ''}`}>
                  <Sprite dibujo={d.premio_sprite} className={estilos.sprite} />
                  <div className={estilos.info}>
                    <p className={estilos.nombre}>
                      <strong>Día {d.dia}</strong> · {d.titulo}
                    </p>
                    <p className={estilos.meta}>
                      {NOMBRES_JUEGO[d.tipo] ?? d.tipo} · abre {fechaCorta(d.abre)} · {d.intentos ?? 0} intentos
                    </p>
                    <p className={estilos.meta}>
                      {d.completado_en ? `Completado ${fechaHora(d.completado_en)}` : d.abierto_en ? `Lo vio ${fechaHora(d.abierto_en)}` : abierto ? 'Aún no lo abre' : 'Cerrado'}
                      {d.vale_estado && ` · vale ${d.vale_estado}`}
                    </p>
                  </div>
                  <div className={estilos.botones}>
                    <BotonPixel tamano="chico" variante="secundario" onClick={() => onProbar(d.dia)}>
                      Probar
                    </BotonPixel>
                    {(d.vale_estado === 'pedido' || d.vale_estado === 'disponible') && (
                      <BotonPixel
                        tamano="chico"
                        variante={d.vale_estado === 'pedido' ? 'primario' : 'noche'}
                        disabled={entregando === d.dia}
                        onClick={() => entregar(d.dia)}
                      >
                        Entregar
                      </BotonPixel>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <h2 className={estilos.seccion}>Últimos movimientos</h2>
          <MarcoPixel variante="noche" relleno="chico">
            {resumen.eventos.length === 0 ? (
              <p>Todavía nada.</p>
            ) : (
              <ul className={estilos.eventos}>
                {resumen.eventos.map((e) => (
                  <li key={e.id}>
                    <span className={estilos.hora}>{fechaHora(e.creado_en)}</span>
                    <span>
                      {EVENTOS[e.tipo] ?? e.tipo}
                      {e.dia ? ` · día ${e.dia}` : ''}
                      {e.detalle ? ` · “${e.detalle}”` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </MarcoPixel>
        </>
      )}
    </main>
  );
}
