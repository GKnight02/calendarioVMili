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
    for (const d of dias) expect(registro, `día ${d.dia}: ${d.tipo}`).toMatch(new RegExp(`\\n  ${d.tipo}: (?:[A-Z]|lazy\\()`));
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
    // (el revisor de diferencias sigue ahí aunque ningún día lo use hoy)
    malos[22] = {
      ...malos[22],
      tipo: 'diferencias',
      respuestas: null,
      puntaje_min: 4,
      config: { enunciado: 'x', imagen_a: 'media/a.webp', imagen_b: 'media/b.webp', zonas: Array.from({ length: 4 }, () => ({ x: 50, y: 50, r: 6 })) },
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
    const cambios = [{ x: 18, y: 6, c: 'K', w: 2, h: 2 }, { x: 1, y: 12, c: 'H' }, { x: 27, y: 22, c: 'H', h: 4 }];
    malos[22] = { ...malos[22], tipo: 'diferencias', respuestas: null, puntaje_min: 3, config: { enunciado: 'x', sprite: 'casita_jardin', cambios: [...cambios, { x: 18, y: 7, c: 'R' }] } };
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

  it('el revisor detecta nonogramas mal formados o que hay que adivinar', () => {
    const malos = structuredClone(dias);
    const papas = '0101001010/0101101010/0111101110/0111111111/1111111111/0111111110/0110000110/0111111110/0011111100/0011111100';
    malos[18] = { ...malos[18], tipo: 'nonograma', config: { ambiente: 'polleria', enunciado: 'Pinta', nombres: ['a', 'b'] } };
    // una fila más corta
    malos[18].respuestas = [`${papas}|0000/1111/0000/1111/0000`];
    let errores = revisar(malos).errores.filter((e) => e.startsWith('Día 19'));
    expect(errores.some((e) => e.includes('va de 5×5 a 10×10'))).toBe(true);
    malos[18].respuestas = [`${papas.slice(1)}`];
    errores = revisar(malos).errores.filter((e) => e.startsWith('Día 19'));
    expect(errores.some((e) => e.includes('mismo largo'))).toBe(true);
    expect(errores.some((e) => e.includes('"nombres" debe tener 1'))).toBe(true);
    // dos casillas en diagonal: los números también valen para la otra diagonal, hay que adivinar
    malos[18].respuestas = [`${papas}|10000/01000/00000/00000/00000`];
    errores = revisar(malos).errores.filter((e) => e.startsWith('Día 19'));
    expect(errores.some((e) => e.includes('parte 2 no se puede resolver solo con lógica'))).toBe(true);
  });

  it('el revisor detecta fotos con respuestas que no son opciones o mal contadas', () => {
    const malos = structuredClone(dias);
    const errores = () => revisar(malos).errores.filter((e) => e.startsWith('Día 23'));
    expect(errores()).toEqual([]);
    const [uno, dos] = dias[22].respuestas![0].split('|');
    malos[22].respuestas = [`${uno.replace('Roja', 'Morada')}|${dos}`];
    expect(errores().some((e) => e.includes('escena 1, pregunta 2') && e.includes('"Morada" no es una de sus opciones'))).toBe(true);
    malos[22].respuestas = [`${uno} / 3|${dos}`];
    expect(errores().some((e) => e.includes('escena 1: la respuesta tiene 5 respuestas'))).toBe(true);
    malos[22].respuestas = [uno];
    expect(errores().some((e) => e.includes('2 partes unidas por |'))).toBe(true);
    malos[22].respuestas = dias[22].respuestas;
    const escena = (malos[22].config.escenas as { segundos: number; preguntas: { opciones: string[] }[] }[])[1];
    escena.segundos = 30;
    escena.preguntas[0].opciones = ['1', '2', '2.', '4'];
    expect(errores().some((e) => e.includes('"segundos" va de 4 a 15'))).toBe(true);
    expect(errores().some((e) => e.includes('opciones que el servidor vería iguales'))).toBe(true);
  });

  it('el revisor detecta tuberías que no se pueden resolver o que no alcanzan los giros', () => {
    const malos = structuredClone(dias);
    const errores = () => revisar(malos).errores.filter((e) => e.startsWith('Día 19'));
    expect(errores()).toEqual([]);
    const [uno, dos] = dias[18].respuestas![0].split('|');
    const partes = malos[18].config.partes as { tablero: string; giros?: number }[];
    // una pieza de la respuesta que no es la del tablero girada
    malos[18].respuestas = [`${uno.replace(/^./, (c) => (c === 'f' ? 'e' : 'f'))}|${dos}`];
    expect(errores().some((e) => e.includes('parte 1') && e.includes('no es la del tablero girada'))).toBe(true);
    // la respuesta igual al tablero revuelto: el gas no llega
    malos[18].respuestas = [`${partes[0].tablero}|${dos}`];
    expect(errores().some((e) => e.includes('parte 1: en la respuesta el gas no llega'))).toBe(true);
    // pocos giros
    malos[18].respuestas = dias[18].respuestas;
    partes[1].giros = 5;
    expect(errores().some((e) => e.includes('parte 2: la respuesta necesita 21 giros'))).toBe(true);
    // un tablero que ya está resuelto
    partes[1].giros = 32;
    partes[0].tablero = uno;
    expect(errores().some((e) => e.includes('ya llega al horno'))).toBe(true);
    // falta un tablero en la respuesta
    malos[18].respuestas = [uno];
    expect(errores().some((e) => e.includes('2 tableros unidos por |'))).toBe(true);
  });

  it('acepta la respuesta aunque cambien tildes y mayúsculas respecto a la opción', () => {
    const otros = structuredClone(dias);
    otros[4].respuestas = ['QUÉ LO NUESTRO SE QUEDE NUESTRO|CIELO ROJO|ME MUERO'];
    expect(revisar(otros).errores).toEqual([]);
  });
});
