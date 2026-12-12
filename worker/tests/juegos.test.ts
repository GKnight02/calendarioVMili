import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { leerContenido, letrasCrucigrama, revisarCrucigrama, type DiaContenido } from '../../scripts/contenido';
import { armarGrilla, clave, respuestaDe, type Palabra } from '../../src/juegos/Crucigrama/grilla';
import { aleatorio, barajar, semillaDe } from '../../src/juegos/azar';
import { dificultadDe, type Dificultad } from '../../src/juegos/ambientes';
import { descifrar } from '../../src/juegos/Cesar/clave';
import { armarMapa, avanzar, generar as generarLaberinto, libre, recorrido, type Mapa, type Punto } from '../../src/juegos/Laberinto/mapa';
import { anguloFinal, gajoBajo } from '../../src/juegos/Ruleta/giro';
import { direccionesDe, generar as generarSopa, limpiar, linea, type Direccion } from '../../src/juegos/SopaLetras/tablero';
import { prepararDibujo } from '../../src/juegos/Colorear/dibujo';
import { SPRITES } from '../../src/sprites/dibujos';
import { PALETA } from '../../src/sprites/paleta';

/**
 * Lógica de cada juego con el contenido real (docs/CONTENIDO.md):
 * que cada tablero se pueda armar y cada juego se pueda ganar.
 */
const raiz = join(import.meta.dirname, '..', '..');
const dias = leerContenido(readFileSync(join(raiz, 'docs/CONTENIDO.md'), 'utf8'));
const delTipo = (tipo: string) => dias.filter((d) => d.tipo === tipo);
const nivelDe = (d: DiaContenido) => dificultadDe(d.config, d.dia);
const NIVELES: Dificultad[] = ['facil', 'medio', 'dificil'];

describe('azar', () => {
  it('con la misma semilla da la misma secuencia', () => {
    const a = aleatorio(42);
    const b = aleatorio(42);
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
  });

  it('siempre da números en [0, 1)', () => {
    for (const s of [0, 1, -5, 2147483646, 1e12]) {
      const r = aleatorio(s);
      for (let i = 0; i < 200; i++) {
        const v = r();
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(1);
      }
    }
  });

  it('barajar no pierde ni repite elementos', () => {
    const lista = Array.from({ length: 16 }, (_, i) => i);
    expect([...barajar(lista, aleatorio(3))].sort((a, b) => a - b)).toEqual(lista);
  });

  it('semillaDe es estable', () => {
    expect(semillaDe('FRESA')).toBe(semillaDe('FRESA'));
    expect(semillaDe('FRESA')).not.toBe(semillaDe('PAPAYA'));
  });
});

/** ¿Está la palabra en el tablero siguiendo alguno de los pasos dados? */
function buscar(letras: string[], tamano: number, palabra: string, pasos: [number, number][]): number[] | null {
  for (let i = 0; i < letras.length; i++) {
    for (const [dx, dy] of pasos) {
      const x0 = i % tamano;
      const y0 = Math.floor(i / tamano);
      const celdas = [...palabra].map((_, k) => (y0 + dy * k) * tamano + x0 + dx * k);
      const dentro = [...palabra].every((_, k) => {
        const x = x0 + dx * k;
        const y = y0 + dy * k;
        return x >= 0 && y >= 0 && x < tamano && y < tamano;
      });
      if (dentro && celdas.every((c, k) => letras[c] === palabra[k])) return celdas;
    }
  }
  return null;
}

describe('sopa de letras', () => {
  it('limpia tildes, espacios y signos', () => {
    expect(limpiar('Tulipán')).toBe('TULIPAN');
    expect(limpiar('ferrero rocher!')).toBe('FERREROROCHER');
  });

  it('las direcciones salen de la dificultad o de la config', () => {
    expect(direccionesDe(undefined, 'facil')).toEqual([[1, 0], [0, 1]]);
    expect(direccionesDe(undefined, 'medio')).toHaveLength(4);
    expect(direccionesDe(undefined, 'dificil')).toHaveLength(8);
    expect(direccionesDe(['horizontal', 'reves'], 'dificil')).toEqual([[1, 0], [-1, 0]]);
    expect(direccionesDe(['reves'], 'facil')).toEqual([[1, 0]]);
  });

  it('linea solo acepta rectas y diagonales', () => {
    expect(linea(0, 3, 5)).toEqual([0, 1, 2, 3]);
    expect(linea(0, 12, 5)).toEqual([0, 6, 12]);
    expect(linea(0, 7, 5)).toBeNull();
    expect(linea(4, 0, 5)).toEqual([4, 3, 2, 1, 0]);
  });

  for (const d of delTipo('sopaletras')) {
    it(`día ${d.dia}: todas las palabras caben, en las direcciones permitidas, en cualquier dificultad`, () => {
      const palabras = (d.config.palabras as string[]).map(limpiar);
      const tamano = Math.max((d.config.tamano as number) ?? 9, ...palabras.map((p) => p.length));
      for (const nivel of [nivelDe(d), ...NIVELES]) {
        const pasos = direccionesDe(d.config.direcciones as Direccion[] | undefined, nivel);
        const letras = generarSopa(palabras, tamano, (d.config.semilla as number) ?? semillaDe(palabras.join()) + d.dia, pasos);
        expect(letras, `nivel ${nivel}`).not.toBeNull();
        expect(letras).toHaveLength(tamano * tamano);
        for (const p of palabras) expect(buscar(letras!, tamano, p, pasos), `${p} (${nivel})`).not.toBeNull();
        expect(letras!.every((c) => /^[A-Z]$/.test(c))).toBe(true);
      }
    });
  }

  it('devuelve null si las palabras no caben (el juego agranda el tablero)', () => {
    expect(generarSopa(['ABCDEFGHIJ'], 5, 1, [[1, 0]])).toBeNull();
  });
});

/** Camino más corto en baldosas, de (1,1) a la meta. */
function bfs(muros: boolean[][], meta: Punto): Punto[] | null {
  const previo = new Map<string, string | null>([['1,1', null]]);
  const cola: Punto[] = [{ x: 1, y: 1 }];
  while (cola.length) {
    const p = cola.shift()!;
    if (p.x === meta.x && p.y === meta.y) {
      const camino: Punto[] = [];
      for (let k: string | null = `${p.x},${p.y}`; k; k = previo.get(k)!) {
        const [x, y] = k.split(',').map(Number);
        camino.unshift({ x, y });
      }
      return camino;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const q = { x: p.x + dx, y: p.y + dy };
      const k = `${q.x},${q.y}`;
      if (libre(muros, q.x, q.y) && !previo.has(k)) {
        previo.set(k, `${p.x},${p.y}`);
        cola.push(q);
      }
    }
  }
  return null;
}

/**
 * Con gotas: sigue el recorrido completo (salida → gotas → meta) deslizando. Cada deslizamiento
 * tiene que recorrer justo las baldosas que siguen en el recorrido (para en cruces y callejones).
 */
function jugarConLlaves(mapa: Mapa): number {
  const ruta = recorrido(mapa);
  const juntadas = new Set<string>();
  let i = 0;
  let movidas = 0;
  while (i < ruta.length - 1) {
    const pos = ruta[i];
    const sig = ruta[i + 1];
    const tramo = avanzar(mapa.muros, pos, sig.x - pos.x, sig.y - pos.y, mapa.meta);
    expect(tramo.length).toBeGreaterThan(0);
    tramo.forEach((t, k) => {
      expect(t).toEqual(ruta[i + 1 + k]);
      if (mapa.llaves.some((g) => g.x === t.x && g.y === t.y)) juntadas.add(`${t.x},${t.y}`);
    });
    i += tramo.length;
    if (++movidas > 2000) throw new Error('no llega');
  }
  expect(ruta[ruta.length - 1]).toEqual(mapa.meta);
  expect(juntadas.size).toBe(mapa.llaves.length);
  return movidas;
}

/** Juega como ella: en cada cruce desliza hacia donde sigue el camino. Devuelve cuántos deslizamientos. */
function resolver(muros: boolean[][], meta: Punto): number {
  const camino = bfs(muros, meta)!;
  const indice = new Map(camino.map((p, i) => [`${p.x},${p.y}`, i]));
  let pos: Punto = { x: 1, y: 1 };
  let movidas = 0;
  while (pos.x !== meta.x || pos.y !== meta.y) {
    const i = indice.get(`${pos.x},${pos.y}`)!;
    const sig = camino[i + 1];
    const tramo = avanzar(muros, pos, sig.x - pos.x, sig.y - pos.y, meta);
    expect(tramo.length).toBeGreaterThan(0);
    // nunca se sale del camino bueno
    for (const t of tramo) expect(indice.has(`${t.x},${t.y}`)).toBe(true);
    pos = tramo[tramo.length - 1];
    if (++movidas > 500) throw new Error('no llega');
  }
  return movidas;
}

describe('laberinto', () => {
  it('es perfecto: todas las celdas se alcanzan desde la salida', () => {
    for (const lado of [3, 7, 9, 11, 14]) {
      const muros = generarLaberinto(lado, lado, 5);
      let celdas = 0;
      for (let y = 1; y < muros.length; y += 2) for (let x = 1; x < muros[0].length; x += 2) if (bfs(muros, { x, y })) celdas++;
      expect(celdas).toBe(lado * lado);
    }
  });

  it('el borde es todo pared (la ficha no se escapa)', () => {
    const m = generarLaberinto(9, 9, 1);
    const W = m[0].length;
    const H = m.length;
    for (let x = 0; x < W; x++) expect(m[0][x] && m[H - 1][x]).toBe(true);
    for (let y = 0; y < H; y++) expect(m[y][0] && m[y][W - 1]).toBe(true);
  });

  it('chocar con una pared no mueve la ficha', () => {
    const m = generarLaberinto(7, 7, 7);
    expect(avanzar(m, { x: 1, y: 1 }, -1, 0, { x: 13, y: 13 })).toEqual([]);
    expect(avanzar(m, { x: 1, y: 1 }, 0, -1, { x: 13, y: 13 })).toEqual([]);
  });

  it('cada deslizamiento para en una celda, nunca en medio de un pasillo', () => {
    const m = generarLaberinto(9, 9, 3);
    const meta = { x: 17, y: 17 };
    for (let y = 1; y < 18; y += 2) {
      for (let x = 1; x < 18; x += 2) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const t = avanzar(m, { x, y }, dx, dy, meta);
          if (!t.length) continue;
          const fin = t[t.length - 1];
          expect(fin.x % 2 === 1 && fin.y % 2 === 1).toBe(true);
        }
      }
    }
  });

  for (const d of delTipo('laberinto')) {
    it(`día ${d.dia}: se puede llegar a la meta deslizando`, () => {
      const lado = (d.config.tamano as number) ?? { facil: 7, medio: 9, dificil: 11 }[nivelDe(d)];
      const mapa = armarMapa(lado, lado, (d.config.semilla as number) ?? 7, {
        llaves: d.config.llaves as number | undefined,
        ramas: d.config.ramas as number | undefined,
      });
      expect(mapa.llaves).toHaveLength((d.config.llaves as number | undefined) ?? 0);
      expect(jugarConLlaves(mapa)).toBeGreaterThan(3);
    });
  }

  it('con ramas sigue siendo perfecto y tiene más cruces que sin ramas', () => {
    const cruces = (m: boolean[][]) => {
      let n = 0;
      for (let y = 1; y < m.length; y += 2)
        for (let x = 1; x < m[0].length; x += 2) if ([[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => !m[y + dy][x + dx]).length >= 3) n++;
      return n;
    };
    for (const lado of [14, 24, 30]) {
      const m = generarLaberinto(lado, lado, 315, 0.3);
      let celdas = 0;
      for (let y = 1; y < m.length; y += 2) for (let x = 1; x < m[0].length; x += 2) if (bfs(m, { x, y })) celdas++;
      expect(celdas).toBe(lado * lado);
      expect(cruces(m)).toBeGreaterThan(cruces(generarLaberinto(lado, lado, 315)));
    }
  });

  it('sin ramas el laberinto es el mismo de antes (los días ya jugados no cambian)', () => {
    expect(armarMapa(9, 9, 5).muros).toEqual(generarLaberinto(9, 9, 5));
    expect(armarMapa(9, 9, 5).meta).toEqual({ x: 17, y: 17 });
  });

  it('las gotas van en callejones sin salida, separadas, y la meta queda lejos', () => {
    for (let semilla = 1; semilla <= 15; semilla++) {
      const m = armarMapa(24, 24, semilla, { llaves: 3, ramas: 0.3 });
      expect(m.llaves).toHaveLength(3);
      const claves = new Set(m.llaves.map((k) => `${k.x},${k.y}`));
      expect(claves.size).toBe(3);
      for (const k of m.llaves) {
        const salidas = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => libre(m.muros, k.x + dx, k.y + dy)).length;
        expect(salidas, 'callejón sin salida').toBe(1);
        expect(`${k.x},${k.y}`).not.toBe(`${m.meta.x},${m.meta.y}`);
      }
      expect(m.meta.x + m.meta.y).toBeGreaterThan(4);
      jugarConLlaves(m);
    }
  });

  it('también con los tamaños por dificultad y otras semillas', () => {
    for (const lado of [7, 9, 11])
      for (let semilla = 1; semilla <= 20; semilla++) {
        const muros = generarLaberinto(lado, lado, semilla);
        resolver(muros, { x: muros[0].length - 2, y: muros.length - 2 });
      }
  });
});

describe('ruleta', () => {
  it('la rueda para en el gajo que eligió el servidor (con cualquier temblor)', () => {
    for (let n = 2; n <= 12; n++) {
      const gajo = 360 / n;
      for (let gana = 0; gana < n; gana++) {
        for (const temblor of [-0.3, -0.1, 0, 0.1, 0.3]) {
          expect(gajoBajo(anguloFinal(gana, n, temblor * gajo), n), `n=${n} gana=${gana}`).toBe(gana);
        }
      }
    }
  });

  it('el día de la ruleta tiene sus segmentos', () => {
    for (const d of delTipo('ruleta')) {
      const s = d.config.segmentos as string[];
      expect(s.length).toBeGreaterThanOrEqual(2);
      expect(s.length).toBeLessThanOrEqual(12);
      expect(new Set(s).size, 'sin segmentos repetidos').toBe(s.length);
    }
  });
});

describe('mensaje en clave', () => {
  it('descifra conservando espacios y signos', () => {
    expect(descifrar('UF RVJFSP', 1)).toBe('TE QUIERO');
    expect(descifrar('A, b!', 1)).toBe('Z, A!');
    expect(descifrar('Ñandú', 0)).toBe('NANDU');
    expect(descifrar('ABC', 27)).toBe('ZAB');
  });

  for (const d of delTipo('cesar')) {
    it(`día ${d.dia}: girando el disco ${d.config.desplazamiento} sale la respuesta`, () => {
      const texto = descifrar(d.config.cifrado as string, d.config.desplazamiento as number);
      const normal = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
      expect(d.respuestas!.map(normal)).toContain(normal(texto));
    });
  }
});

describe('diferencias', () => {
  it('día con fotos: zonas dentro de la foto y sin encimarse', () => {
    for (const d of delTipo('diferencias')) {
      // Sin fotos (o con fotos TODO) el juego usa un dibujo: eso se prueba abajo.
      if (!d.config.imagen_a || `${d.config.imagen_a}${d.config.imagen_b}`.includes('TODO')) continue;
      const zonas = (d.config.zonas as { x: number; y: number; r?: number }[]) ?? [];
      expect(zonas.length).toBe(d.puntaje_min);
      for (const z of zonas) {
        expect(z.x).toBeGreaterThanOrEqual(0);
        expect(z.x).toBeLessThanOrEqual(100);
        expect(z.y).toBeGreaterThanOrEqual(0);
        expect(z.y).toBeLessThanOrEqual(100);
      }
      for (let i = 0; i < zonas.length; i++)
        for (let j = i + 1; j < zonas.length; j++) {
          const r = (zonas[i].r ?? 8) + (zonas[j].r ?? 8);
          expect(Math.hypot(zonas[i].x - zonas[j].x, zonas[i].y - zonas[j].y), `zonas ${i} y ${j}`).toBeGreaterThan(r * 0.8);
        }
    }
  });

  it('día con dibujo: cada cambio cae dentro del sprite y cambia de verdad su color', () => {
    for (const d of delTipo('diferencias')) {
      if (d.config.imagen_a) continue;
      const base = SPRITES[d.config.sprite as string];
      expect(base, `sprite ${d.config.sprite}`).toBeDefined();
      const cambios = d.config.cambios as { x: number; y: number; c: string; w?: number; h?: number }[];
      expect(cambios.length).toBe(d.puntaje_min);
      for (const c of cambios) {
        expect(c.c in PALETA, `color ${c.c}`).toBe(true);
        let distintos = 0;
        for (let dy = 0; dy < (c.h ?? 1); dy++)
          for (let dx = 0; dx < (c.w ?? 1); dx++) {
            const original = base[c.y + dy]?.[c.x + dx];
            expect(original, `(${c.x + dx}, ${c.y + dy}) fuera del dibujo`).toBeDefined();
            if (original !== c.c) distintos++;
          }
        expect(distintos, `el cambio en (${c.x}, ${c.y}) no cambia nada`).toBeGreaterThan(0);
      }
    }
  });
});

describe('colorear', () => {
  it('el dibujo existe, usa sus colores y cada color tiene nombre', () => {
    for (const d of delTipo('colorear')) {
      const filas = SPRITES[d.config.dibujo as string];
      expect(filas, `dibujo ${d.config.dibujo}`).toBeDefined();
      const nombres = (d.config.nombres as Record<string, string>) ?? {};
      const { colores, celdas } = prepararDibujo(filas, nombres);
      expect(celdas.length).toBeGreaterThan(20);
      expect(colores.slice(0, Object.keys(nombres).length)).toEqual(Object.keys(nombres));
      for (const c of colores) expect(nombres[c], `nombre del color ${c}`).toBeTruthy();
    }
  });
});

describe('ahorcado', () => {
  it('cada palabra tiene su pista y la respuesta une las palabras con |', () => {
    for (const d of delTipo('ahorcado')) {
      const palabras = d.respuestas![0].split('|');
      const pistas = d.config.pistas_palabras as string[] | undefined;
      if (pistas) expect(pistas).toHaveLength(palabras.length);
      for (const p of palabras) expect(p.trim()).toMatch(/^[A-ZÁÉÍÓÚÑ ]+$/i);
    }
  });
});

describe('pizzeria', () => {
  it('es un juego de habilidad de un solo punto y su pedido (si lo hay) es válido', () => {
    const dias = delTipo('pizzeria');
    expect(dias.length).toBeGreaterThan(0);
    for (const d of dias) {
      expect(d.puntaje_min).toBe(1);
      expect(d.respuestas).toBeNull();
      const pedido = d.config.pedido as string[] | undefined;
      if (pedido) {
        expect(pedido).toHaveLength(8);
        for (const p of pedido) expect(['pepperoni', 'hongo', 'albahaca']).toContain(p);
      }
    }
  });
});

describe('crucigrama', () => {
  for (const d of delTipo('crucigrama')) {
    it(`día ${d.dia}: las palabras caben, se cruzan bien y llenan la grilla`, () => {
      const palabras = d.config.palabras as Palabra[];
      expect(revisarCrucigrama(palabras, d.respuestas!)).toEqual([]);
      const g = armarGrilla(palabras);
      const partes = d.respuestas![0].split('|').map(letrasCrucigrama);
      const letras: Record<string, string> = {};
      g.celdas.forEach((cs, i) => cs.forEach((c, k) => (letras[clave(c.x, c.y)] = partes[i][k].toUpperCase())));
      expect(respuestaDe(g, letras).toLowerCase()).toBe(partes.join('|'));
      // todas las palabras se conectan (se puede llegar de una a otra por los cruces)
      const vistas = new Set([0]);
      for (let cambio = true; cambio; ) {
        cambio = false;
        for (const c of g.casillas.values())
          if (c.palabras.some((p) => vistas.has(p)))
            for (const p of c.palabras)
              if (!vistas.has(p)) {
                vistas.add(p);
                cambio = true;
              }
      }
      expect(vistas.size).toBe(palabras.length);
      expect(g.ancho).toBeLessThanOrEqual(13);
      expect(g.alto).toBeLessThanOrEqual(13);
    });
  }
});
