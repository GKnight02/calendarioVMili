import { useCallback, useEffect, useState } from 'react';
import { api, ErrorApi } from '../api/cliente';
import type { Estado } from '../tipos';

type Resultado = {
  estado: Estado | null;
  cargando: boolean;
  sinSesion: boolean;
  error: unknown;
  recargar: () => Promise<void>;
};

export function useEstado(activo: boolean): Resultado {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [cargando, setCargando] = useState(activo);
  const [sinSesion, setSinSesion] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      setEstado(await api.estado());
      setSinSesion(false);
      setError(null);
    } catch (e) {
      if (e instanceof ErrorApi && e.estado === 401) setSinSesion(true);
      else setError(e);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (activo) void recargar();
  }, [activo, recargar]);

  return { estado, cargando, sinSesion, error, recargar };
}
