import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { aSql, leerContenido, revisar } from '../../scripts/contenido';
import { SPRITES } from '../../src/sprites/dibujos';
import { AMBIENTES } from '../../src/juegos/ambientes';

const raiz = join(import.meta.dirname, '..', '..');
const dias = leerContenido(readFileSync(join(raiz, 'docs/CONTENIDO.md'), 'utf8'));

describe('docs/CONTENIDO.md', () => {
  it('tiene los 25 días y cada config cumple el contrato de su juego', () => {
    expect(dias).toHaveLength(25);
    expect(revisar(dias).errores).toEqual([]);
  });

  it('cada tipo existe en registro.ts', () => {
    const registro = readFileSync(join(raiz, 'src/juegos/registro.ts'), 'utf8');
    for (const d of dias) expect(registro, `día ${d.dia}: ${d.tipo}`).toMatch(new RegExp(`\\n  ${d.tipo}: [A-Z]`));
  });

  it('los sprites de premio, cartas y dulces existen', () => {
    for (const d of dias) {
      expect(SPRITES[d.premio_sprite], `día ${d.dia}: ${d.premio_sprite}`).toBeDefined();
      const extra = [...((d.config.cartas as string[]) ?? []), ...((d.config.dulces as string[]) ?? [])];
      for (const s of extra) expect(SPRITES[s], `día ${d.dia}: ${s}`).toBeDefined();
    }
  });

  it('cada ambiente existe', () => {
    for (const d of dias) if (d.config.ambiente) expect(AMBIENTES[d.config.ambiente as string], `día ${d.dia}`).toBeDefined();
  });

  it('la migración generada está al día con CONTENIDO.md', () => {
    const migracion = readFileSync(join(raiz, 'migrations/0004_dias_reales.sql'), 'utf8');
    expect(migracion.replace(/\r\n/g, '\n')).toBe(aSql(dias));
  });

  it('el revisor detecta campos que sobran y cifrados que no coinciden', () => {
    const malos = structuredClone(dias);
    malos[16].config.cifrado = 'XX';
    malos[3].config.sprites = ['rosa'];
    const { errores } = revisar(malos);
    expect(errores.some((e) => e.startsWith('Día 17') && e.includes('cifrado'))).toBe(true);
    expect(errores.some((e) => e.startsWith('Día 4') && e.includes('"sprites"'))).toBe(true);
  });

  it('el revisor detecta días que no se pueden ganar', () => {
    const malos = structuredClone(dias);
    // pregunta con opciones donde la respuesta no es ninguna
    malos[4].respuestas = ['Orquídeas'];
    // ítems y palabras repetidos
    (malos[2].config.items as string[])[1] = 'Sublime';
    (malos[5].config.palabras as string[])[1] = 'fresa';
    // zonas encimadas con fotos ya puestas
    malos[22].config = {
      enunciado: 'x',
      imagen_a: 'media/a.webp',
      imagen_b: 'media/b.webp',
      zonas: Array.from({ length: malos[22].puntaje_min! }, () => ({ x: 50, y: 50, r: 6 })),
    };
    const { errores } = revisar(malos);
    expect(errores.some((e) => e.startsWith('Día 5') && e.includes('ninguna respuesta coincide'))).toBe(true);
    expect(errores.some((e) => e.startsWith('Día 3') && e.includes('repetidos'))).toBe(true);
    expect(errores.some((e) => e.startsWith('Día 6') && e.includes('repetidas'))).toBe(true);
    expect(errores.some((e) => e.startsWith('Día 23') && e.includes('encimadas'))).toBe(true);
  });

  it('el revisor detecta ahorcados y películas mal armados', () => {
    const malos = structuredClone(dias);
    // el revisor del ahorcado sigue ahí aunque ningún día lo use hoy
    malos[14] = {
      ...malos[14],
      tipo: 'ahorcado',
      config: { enunciado: 'x', pistas_palabras: ['una', 'dos'] },
      respuestas: ['GIRASOL|FERRERO|CREPE'],
    };
    // el revisor de películas sigue ahí aunque ningún día lo use hoy
    malos[15] = {
      ...malos[15],
      tipo: 'emojis',
      config: { enunciado: 'x', peliculas: [{ emojis: 'a' }, { emojis: 'b' }, { emojis: 'c' }] },
      respuestas: ['Titanic|Up'],
      puntaje_min: null,
    };
    malos[22].config.cambios = [...(malos[22].config.cambios as object[]), { x: 18, y: 7, c: 'R' }];
    const { errores } = revisar(malos);
    expect(errores.some((e) => e.startsWith('Día 15') && e.includes('pistas_palabras'))).toBe(true);
    expect(errores.some((e) => e.startsWith('Día 16') && e.includes('3 partes'))).toBe(true);
    expect(errores.some((e) => e.startsWith('Día 23') && e.includes('puntaje_min'))).toBe(true);
    expect(errores.some((e) => e.startsWith('Día 23') && e.includes('demasiado juntos'))).toBe(true);
  });

  it('el revisor detecta crucigramas que no se pueden llenar', () => {
    const malos = structuredClone(dias);
    const palabras = malos[14].config.palabras as { col: number; largo: number }[];
    // PIZZA → PIZZO: deja de cruzar bien con BRASA (A)
    malos[14].respuestas = [malos[14].respuestas![0].replace('PIZZA', 'PIZZO')];
    let errores = revisar(malos).errores.filter((e) => e.startsWith('Día 15'));
    expect(errores.some((e) => e.includes('se cruzan'))).toBe(true);
    // una palabra de otro largo y otra que se sale de la grilla
    malos[14].respuestas = [dias[14].respuestas![0]];
    palabras[0].largo = 7;
    palabras[2].col = 10;
    errores = revisar(malos).errores.filter((e) => e.startsWith('Día 15'));
    expect(errores.some((e) => e.includes('"largo": 7'))).toBe(true);
    expect(errores.some((e) => e.includes('se sale de la grilla'))).toBe(true);
    // menos palabras en la respuesta que en la grilla
    const otros = structuredClone(dias);
    otros[14].respuestas = ['RIVERA|BONOBON'];
    expect(revisar(otros).errores.some((e) => e.startsWith('Día 15') && e.includes('10 palabras'))).toBe(true);
  });

  it('el revisor pide el puntaje justo en la caja fuerte y la escapada', () => {
    const malos = structuredClone(dias);
    malos[16].puntaje_min = 2;
    malos[17].puntaje_min = 1;
    malos[17].config.antojos = ['pizza', 'helado'];
    malos[16].config.simbolos = ['corazon', 'corazon', 'luna', 'nota'];
    const { errores } = revisar(malos);
    expect(errores.some((e) => e.startsWith('Día 17') && e.includes('"puntaje_min" debe ser 1'))).toBe(true);
    expect(errores.some((e) => e.startsWith('Día 17') && e.includes('símbolos repetidos'))).toBe(true);
    expect(errores.some((e) => e.startsWith('Día 18') && e.includes('"puntaje_min" debe ser 2'))).toBe(true);
  });

  it('el revisor detecta pedidos del combo con piezas que no existen', () => {
    const malos = structuredClone(dias);
    malos[15].config.pedidos = { palomitas: 5, pizza: 3, boleto: 0 };
    const { errores } = revisar(malos);
    expect(errores.some((e) => e.startsWith('Día 16') && e.includes('"pizza"'))).toBe(true);
    expect(errores.some((e) => e.startsWith('Día 16') && e.includes('"boleto"'))).toBe(true);
  });

  it('acepta la respuesta aunque cambien tildes y mayúsculas respecto a la opción', () => {
    const otros = structuredClone(dias);
    otros[4].respuestas = ['QUÉ LO NUESTRO SE QUEDE NUESTRO|CIELO ROJO|ME MUERO'];
    expect(revisar(otros).errores).toEqual([]);
  });
});
