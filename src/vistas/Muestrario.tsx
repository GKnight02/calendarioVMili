import { BotonPixel } from '../componentes/BotonPixel/BotonPixel';
import { CajaRegalo } from '../componentes/CajaRegalo/CajaRegalo';
import { NotasCaballero } from '../componentes/NotasCaballero/NotasCaballero';
import { Dialogo } from '../componentes/Dialogo/Dialogo';
import { Cargando } from '../componentes/Estados/Estados';
import { Estante } from '../componentes/Estante/Estante';
import { Girasol } from '../componentes/Girasol/Girasol';
import { MarcoPixel } from '../componentes/MarcoPixel/MarcoPixel';
import { TarjetaVale } from '../componentes/TarjetaVale/TarjetaVale';
import { Sprite } from '../sprites/Sprite';
import { SPRITES } from '../sprites/dibujos';
import { ETAPAS_MUESTRA } from '../sprites/dibujos/girasol';
import { PALETA } from '../sprites/paleta';
import { DISENOS_REGALO } from '../sprites/dibujos/caja';

const NOMBRES_DISENO = Object.keys(DISENOS_REGALO);
import type { DiaResumen } from '../tipos';
import comun from './vistas.module.css';
import estilos from './Muestrario.module.css';

const nada = () => {};

const PREMIOS = ['bombon', 'chocolate', 'corazon', 'pollo', 'crepe', 'gomitas', 'hamburguesa', 'rosa', 'nota', 'estrella'];

/** 25 días de prueba: 10 completados, 3 por abrir y el resto bloqueados. */
const DIAS_PRUEBA: DiaResumen[] = Array.from({ length: 25 }, (_, i) => {
  const n = i + 1;
  return {
    dia: n,
    abre: `2026-12-${String(n).padStart(2, '0')}`,
    estado: n <= 10 ? 'completado' : n <= 13 ? 'disponible' : 'bloqueado',
    titulo: n <= 13 ? 'x' : null,
    tipo: n <= 13 ? 'pregunta' : null,
    premio_sprite: n <= 10 ? PREMIOS[i % PREMIOS.length] : null,
  };
});

/** Página temporal (/muestrario) para revisar sprites y componentes en el celular. */
export function Muestrario() {
  return (
    <main className={comun.pagina}>
      <header className={comun.encabezado}>
        <h1 className={comun.titulo}>Muestrario</h1>
      </header>

      <section className={estilos.seccion}>
        <h2>Paleta</h2>
        <div className={estilos.paleta}>
          {Object.entries(PALETA).map(([letra, color]) => (
            <div key={letra} className={estilos.color}>
              <span style={{ background: color }} />
              <code>
                {letra} {color}
              </code>
            </div>
          ))}
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Sprites</h2>
        <div className={estilos.sprites}>
          {Object.keys(SPRITES).map((n) => (
            <figure key={n}>
              <Sprite dibujo={n} />
              <figcaption>{n}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Estante</h2>
        <Estante dias={DIAS_PRUEBA} manana="2026-12-14" onAbrir={nada} onBloqueada={nada} onSecreto={nada} />
      </section>

      <section className={estilos.seccion}>
        <h2>Diseños de regalo</h2>
        <div className={estilos.cajas}>
          {NOMBRES_DISENO.map((d, i) => (
            <CajaRegalo key={d} diseno={d} dia={{ ...DIAS_PRUEBA[10], dia: 11 + i }} manana="" onAbrir={nada} onBloqueada={nada} />
          ))}
          {NOMBRES_DISENO.map((d, i) => (
            <CajaRegalo key={`c-${d}`} diseno={d} dia={{ ...DIAS_PRUEBA[i] }} manana="" onAbrir={nada} onBloqueada={nada} />
          ))}
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Notas del caballero G</h2>
        <div style={{ maxWidth: 320 }}>
          <NotasCaballero notas={[{ dia: 1, mensaje: 'Primer mensaje de prueba.' }, { dia: 3, mensaje: 'Este es más largo, para ver cómo se parte el texto en la notita.' }, { dia: 2, mensaje: null }, { dia: 4, mensaje: 'El último va arriba.' }]} />
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Cajitas</h2>
        <div className={estilos.cajas}>
          <CajaRegalo dia={{ dia: 1, abre: '2026-12-01', estado: 'completado', titulo: 'x', tipo: 'pregunta', premio_sprite: 'bombon' }} manana="" onAbrir={nada} onBloqueada={nada} />
          <CajaRegalo dia={{ dia: 2, abre: '2026-12-02', estado: 'disponible', titulo: 'x', tipo: 'pregunta', premio_sprite: null }} manana="" onAbrir={nada} onBloqueada={nada} />
          <CajaRegalo dia={{ dia: 3, abre: '2026-12-03', estado: 'disponible', titulo: 'x', tipo: 'pregunta', premio_sprite: null }} manana="" onAbrir={nada} onBloqueada={nada} />
          <CajaRegalo dia={{ dia: 9, abre: '2026-12-09', estado: 'bloqueado', titulo: null, tipo: null, premio_sprite: null }} manana="2026-12-09" onAbrir={nada} onBloqueada={nada} />
          <CajaRegalo dia={{ dia: 12, abre: '2026-12-12', estado: 'bloqueado', titulo: null, tipo: null, premio_sprite: null }} manana="" onAbrir={nada} onBloqueada={nada} />
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Girasol en 6 etapas</h2>
        <div className={estilos.girasoles}>
          {ETAPAS_MUESTRA.map((d) => (
            <Girasol key={d} completados={d} />
          ))}
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Botones</h2>
        <div className={estilos.fila}>
          <BotonPixel>Abrir</BotonPixel>
          <BotonPixel variante="secundario">Probar</BotonPixel>
          <BotonPixel variante="fresa" icono="corazon">
            Canjear
          </BotonPixel>
          <BotonPixel variante="hoja">Escuchar</BotonPixel>
          <BotonPixel variante="noche" tamano="chico">
            ◀ Volver
          </BotonPixel>
          <BotonPixel disabled>Cerrado</BotonPixel>
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Marcos y diálogo</h2>
        <div className={estilos.marcos}>
          <MarcoPixel variante="papel">Papel: aquí van los juegos.</MarcoPixel>
          <MarcoPixel variante="noche">Noche: paneles oscuros.</MarcoPixel>
          <MarcoPixel variante="madera">Madera: como el estante.</MarcoPixel>
          <MarcoPixel variante="cielo">Cielo: para avisos.</MarcoPixel>
        </div>
        <Dialogo texto="Hola. Este texto aparece letra por letra, como en un juego de antes." personaje="buho" nombre="Búho sabio" />
        <Dialogo texto="Y esta es la versión en papel." variante="papel" />
      </section>

      <section className={estilos.seccion}>
        <h2>Vales</h2>
        <div className={estilos.vales}>
          {/* un vale por modelo (boleto, postal, sobre, cupón) y por estado */}
          <TarjetaVale vale={{ dia: 1, premio: 'Vale por un bombón', premio_sprite: 'bombon', mensaje: 'Ya fue.', estado: 'canjeado' }} />
          <TarjetaVale vale={{ dia: 2, premio: 'Vale por un pollo a la brasa', premio_sprite: 'pollo', mensaje: 'Para comer juntos un domingo, sin apuro y con papitas.', estado: 'pedido' }} />
          <TarjetaVale vale={{ dia: 3, premio: 'Vale por un chocolate', premio_sprite: 'chocolate', mensaje: 'TODO', estado: 'disponible' }}>
            <BotonPixel tamano="chico">Canjear</BotonPixel>
          </TarjetaVale>
          <TarjetaVale vale={{ dia: 4, premio: 'Vale por unas gomitas', premio_sprite: 'gomitas', mensaje: 'Texto de prueba para ver cómo se ve una nota de dos o tres renglones dentro del cupón.', estado: 'disponible' }} />
          <TarjetaVale nueva vale={{ dia: 5, premio: 'Vale por una crepe', premio_sprite: 'crepe', mensaje: 'Este recién llega: la nota se escribe sola.', estado: 'disponible' }} />
        </div>
      </section>

      <section className={estilos.seccion}>
        <h2>Cargando</h2>
        <Cargando />
      </section>
    </main>
  );
}
