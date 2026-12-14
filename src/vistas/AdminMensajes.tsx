import { useState } from 'react';
import { api, mensajeDeError, type FilaAdmin } from '../api/cliente';
import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { Sprite } from '../sprites/Sprite';
import estilos from './Admin.module.css';

/** Igual que el límite del Worker (MAX_MENSAJE en worker/rutas/admin.ts). */
const MAX_MENSAJE = 600;

type Props = {
  dias: FilaAdmin[];
  /** Avisa al panel del mensaje guardado para no recargar todo. */
  onGuardado: (dia: number, mensaje: string | null) => void;
};

/** Editor de los mensajes del caballero G: uno por premio, se guardan en D1 al instante. */
export function AdminMensajes({ dias, onGuardado }: Props) {
  return (
    <>
      <p className={estilos.aviso}>
        Lo que guardes aquí es lo que ella lee en su vale, incluso en los vales que ya ganó. Si lo dejas vacío, verá
        un TODO. Ojo: si vuelves a aplicar una migración de contenido, se usan los mensajes de docs/CONTENIDO.md.
      </p>
      <ul className={estilos.mensajes}>
        {dias.map((d) => (
          <EditorMensaje key={d.dia} fila={d} onGuardado={onGuardado} />
        ))}
      </ul>
    </>
  );
}

type Estado = { tipo: 'nada' } | { tipo: 'guardando' } | { tipo: 'guardado' } | { tipo: 'error'; texto: string };

function EditorMensaje({ fila, onGuardado }: { fila: FilaAdmin; onGuardado: Props['onGuardado'] }) {
  const original = fila.mensaje ?? '';
  const [texto, setTexto] = useState(original);
  const [estado, setEstado] = useState<Estado>({ tipo: 'nada' });
  const cambiado = texto.trim() !== original.trim();
  const id = `mensaje-${fila.dia}`;

  function escribir(valor: string) {
    setTexto(valor);
    setEstado({ tipo: 'nada' });
  }

  async function guardar() {
    setEstado({ tipo: 'guardando' });
    try {
      const r = await api.guardarMensaje(fila.dia, texto);
      setTexto(r.mensaje ?? '');
      onGuardado(fila.dia, r.mensaje);
      setEstado({ tipo: 'guardado' });
    } catch (e) {
      setEstado({ tipo: 'error', texto: mensajeDeError(e) });
    }
  }

  const aviso =
    estado.tipo === 'guardado' && !cambiado
      ? 'Guardado'
      : estado.tipo === 'error'
        ? estado.texto
        : `${texto.trim().length}/${MAX_MENSAJE}`;

  return (
    <li className={`${estilos.mensaje} ${original.trim() ? '' : estilos.sinMensaje}`}>
      <Sprite dibujo={fila.premio_sprite} className={estilos.sprite} />
      <label className={estilos.info} htmlFor={id}>
        <span className={estilos.nombre}>
          <strong>Día {fila.dia}</strong> · {fila.premio}
        </span>
        <span className={estilos.meta}>{fila.titulo}</span>
      </label>
      <textarea
        id={id}
        className={estilos.texto}
        rows={4}
        maxLength={MAX_MENSAJE}
        value={texto}
        placeholder="TODO: tu mensaje"
        onChange={(e) => escribir(e.target.value)}
      />
      <div className={estilos.botones}>
        <span className={estilos.meta} role="status">
          {aviso}
        </span>
        {cambiado && (
          <BotonPixel tamano="chico" variante="noche" onClick={() => escribir(original)}>
            Deshacer
          </BotonPixel>
        )}
        <BotonPixel tamano="chico" disabled={!cambiado || estado.tipo === 'guardando'} onClick={guardar}>
          {estado.tipo === 'guardando' ? 'Guardando' : 'Guardar'}
        </BotonPixel>
      </div>
    </li>
  );
}
