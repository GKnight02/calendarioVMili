import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BotonSonido } from './componentes/BotonSonido/BotonSonido';
import { Escena } from './componentes/Escena/Escena';
import { Cargando, ErrorPixel } from './componentes/Estados/Estados';
import { mensajeDeError } from './api/cliente';
import { useEstado } from './hooks/useEstado';
import { useMusica } from './hooks/useMusica';
import type { Vista } from './tipos';
import { Calendario } from './vistas/Calendario';
import { Dia } from './vistas/Dia';
import { Entrada } from './vistas/Entrada';
import { Vales } from './vistas/Vales';

// Vistas que ella no usa en el día a día: se descargan solo si se abren.
const Admin = lazy(() => import('./vistas/Admin').then((m) => ({ default: m.Admin })));
const Muestrario = lazy(() => import('./vistas/Muestrario').then((m) => ({ default: m.Muestrario })));
const Sala = lazy(() => import('./vistas/Sala').then((m) => ({ default: m.Sala })));

/** Sin librería de rutas: la vista es un estado, sincronizado con la URL para el botón "atrás". */
function rutaAVista(ruta: string): Vista {
  const prueba = ruta.match(/^\/admin\/dia\/(\d+)\/?$/);
  if (prueba) return { v: 'dia', n: Number(prueba[1]), prueba: true };
  if (/^\/admin\/?$/.test(ruta)) return { v: 'admin' };
  if (/^\/muestrario\/?$/.test(ruta)) return { v: 'muestrario' };
  const sala = ruta.match(/^\/sala(?:\/(\d+))?\/?$/);
  if (sala) return { v: 'sala', n: sala[1] ? Number(sala[1]) : undefined };
  if (/^\/vales\/?$/.test(ruta)) return { v: 'vales' };
  const dia = ruta.match(/^\/dia\/(\d+)\/?$/);
  if (dia) return { v: 'dia', n: Number(dia[1]) };
  return { v: 'calendario' };
}

function vistaARuta(v: Vista): string {
  switch (v.v) {
    case 'dia':
      return v.prueba ? `/admin/dia/${v.n}` : `/dia/${v.n}`;
    case 'vales':
      return '/vales';
    case 'admin':
      return '/admin';
    case 'muestrario':
      return '/muestrario';
    case 'sala':
      return v.n ? `/sala/${v.n}` : '/sala';
    default:
      return '/';
  }
}

const sinSesionNecesaria = (v: Vista) =>
  v.v === 'admin' || v.v === 'muestrario' || v.v === 'sala' || (v.v === 'dia' && v.prueba);

export function App() {
  useMusica();
  const [vista, setVista] = useState<Vista>(() => rutaAVista(window.location.pathname));
  const { estado, cargando, sinSesion, error, recargar } = useEstado(!sinSesionNecesaria(vista));

  const ir = useCallback((v: Vista) => {
    const ruta = vistaARuta(v);
    if (ruta !== window.location.pathname) window.history.pushState(null, '', ruta);
    setVista(v);
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const alVolver = () => setVista(rutaAVista(window.location.pathname));
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  const alCalendario = useCallback(() => ir({ v: 'calendario' }), [ir]);
  const alVales = useCallback(() => ir({ v: 'vales' }), [ir]);
  const alSinSesion = useCallback(() => void recargar(), [recargar]);

  let contenido;
  if (vista.v === 'muestrario') {
    contenido = <Muestrario />;
  } else if (vista.v === 'sala' && vista.n) {
    contenido = (
      <Dia
        n={vista.n}
        modo="demo"
        onVolver={() => ir({ v: 'sala' })}
        onVales={() => ir({ v: 'sala' })}
        onCompletado={() => {}}
        onSinSesion={() => ir({ v: 'sala' })}
      />
    );
  } else if (vista.v === 'sala') {
    contenido = <Sala onJugar={(n) => ir({ v: 'sala', n })} />;
  } else if (vista.v === 'admin') {
    contenido = <Admin onProbar={(n) => ir({ v: 'dia', n, prueba: true })} onSalir={alCalendario} />;
  } else if (vista.v === 'dia' && vista.prueba) {
    contenido = (
      <Dia
        n={vista.n}
        modo="prueba"
        onVolver={() => ir({ v: 'admin' })}
        onVales={alVales}
        onCompletado={() => {}}
        onSinSesion={() => ir({ v: 'admin' })}
      />
    );
  } else if (sinSesion) {
    contenido = <Entrada onEntrar={recargar} />;
  } else if (!estado) {
    contenido = error ? <ErrorPixel mensaje={mensajeDeError(error)} onReintentar={recargar} /> : <Cargando />;
  } else if (vista.v === 'dia') {
    contenido = (
      <Dia
        n={vista.n}
        modo="ella"
        onVolver={alCalendario}
        onVales={alVales}
        onCompletado={recargar}
        onSinSesion={alSinSesion}
      />
    );
  } else if (vista.v === 'vales') {
    contenido = <Vales onVolver={alCalendario} onSinSesion={alSinSesion} onCambio={recargar} />;
  } else {
    contenido = <Calendario estado={estado} onAbrir={(n) => ir({ v: 'dia', n })} onVales={alVales} />;
  }

  return (
    <>
      <Escena />
      <BotonSonido />
      <div key={sinSesion ? 'entrada' : vistaARuta(vista)} className="aparecer" aria-busy={cargando && !estado}>
        <Suspense fallback={<Cargando />}>{contenido}</Suspense>
      </div>
    </>
  );
}
