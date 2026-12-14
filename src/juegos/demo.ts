/**
 * Sala de juegos de demostración (/sala): un día de ejemplo por cada tipo de juego,
 * evaluado aquí mismo en el navegador. Es contenido inventado para probar el diseño;
 * las respuestas reales viven solo en D1 y nunca llegan aquí.
 */
import type { DiaDetalle, Resultado, Vale } from '../tipos';
import { bloques, type Celda } from './Nonograma/tablero';
import { girosHasta, leerTablero, recorrerGas } from './Tuberias/tablero';

/** "01/10" → números de filas y columnas, como los calcula el servidor. */
function pistasNonograma(dibujo: string) {
  const g = dibujo.split('/').map((f) => [...f].map(Number) as Celda[]);
  return { filas: g.map(bloques), columnas: g[0].map((_, x) => bloques(g.map((f) => f[x]))) };
}

const DIBUJOS_DEMO = ['01010/11111/11111/01110/00100', '00100/01110/11111/00100/00100'];

type DiaDemo = {
  tipo: string;
  titulo: string;
  config: Record<string, unknown>;
  respuestas?: string[];
  puntaje_min?: number;
  pistas: string[];
  premio: string;
  premio_sprite: string;
};

export const DIAS_DEMO: DiaDemo[] = [
  {
    tipo: 'pregunta',
    titulo: 'Pregunta con opciones',
    config: { ambiente: 'pizarra', preguntas: [{ enunciado: '¿Cuántas cajitas hay en el estante?', opciones: ['12', '20', '25', '31'] }] },
    respuestas: ['25'],
    pistas: ['Son tantas como días tiene el calendario'],
    premio: 'Vale de prueba',
    premio_sprite: 'tulipan',
  },
  {
    tipo: 'pregunta',
    titulo: 'Pregunta escrita',
    config: { ambiente: 'carta', preguntas: [{ enunciado: '¿Qué animal cuenta los acertijos en esta web?', placeholder: 'un animal' }] },
    respuestas: ['buho', 'el buho'],
    pistas: ['Sale de noche', 'Hace hu-hu'],
    premio: 'Vale de prueba',
    premio_sprite: 'bombon',
  },
  {
    tipo: 'pregunta',
    titulo: 'Pregunta de varias partes',
    config: {
      ambiente: 'pintura',
      preguntas: [
        { enunciado: '¿De qué color es el girasol?', opciones: ['Amarillo', 'Azul y verde'] },
        { enunciado: '¿Cuántos días tiene el calendario?', placeholder: 'un número' },
        { enunciado: 'El estante es de madera', opciones: ['Verdadero', 'Falso'] },
      ],
    },
    respuestas: ['Amarillo|25|Verdadero'],
    pistas: ['Las tres son fáciles'],
    premio: 'Vale de prueba',
    premio_sprite: 'regalo',
  },
  {
    tipo: 'acertijo',
    titulo: 'El acertijo del búho',
    config: {
      ambiente: 'estrellas',
      enunciado: 'Salgo de noche, soy blanca y redonda, y a veces me ves solo a la mitad. ¿Qué soy?',
      pistas_visibles: ['Brillo de noche', 'Cambio de forma', 'No soy una estrella'],
    },
    respuestas: ['luna', 'la luna'],
    pistas: ['Mira el cielo'],
    premio: 'Vale de prueba',
    premio_sprite: 'crepe',
  },
  {
    tipo: 'ordenar',
    titulo: 'Del más chico al más grande',
    config: { ambiente: 'chocolateria', enunciado: 'Ordena del más chico al más grande', items: ['Gato', 'Ballena', 'Hormiga', 'Caballo'], arriba: 'Más chico', abajo: 'Más grande' },
    respuestas: ['Hormiga|Gato|Caballo|Ballena'],
    pistas: ['El primero cabe en tu dedo'],
    premio: 'Vale de prueba',
    premio_sprite: 'chocolate',
  },
  {
    tipo: 'cronologia',
    titulo: 'Un día cualquiera',
    config: {
      enunciado: 'Ordena las comidas del día',
      items: [
        { texto: 'Almuerzo', sprite: 'pollo', detalle: 'al mediodía' },
        { texto: 'Cena', sprite: 'hamburguesa' },
        { texto: 'Desayuno', sprite: 'crepe', detalle: 'temprano' },
        { texto: 'Lonche', sprite: 'jugo' },
      ],
    },
    respuestas: ['Desayuno|Almuerzo|Lonche|Cena'],
    pistas: ['La primera es temprano'],
    premio: 'Vale de prueba',
    premio_sprite: 'rosa',
  },
  {
    tipo: 'memoria',
    titulo: 'Parejas dulces',
    config: { ambiente: 'floreria', enunciado: 'Encuentra las 6 parejas', cartas: ['tulipan', 'rosa', 'girasol', 'papaya', 'ferrero', 'jugo_fresa'] },
    puntaje_min: 6,
    pistas: ['Empieza por las esquinas'],
    premio: 'Vale de prueba',
    premio_sprite: 'gomitas',
  },
  {
    tipo: 'sopaletras',
    titulo: 'Sopa de la escena',
    config: { ambiente: 'mercado', enunciado: 'Encuentra las 5 palabras', palabras: ['PIXEL', 'ESTANTE', 'MACETA', 'LUNA', 'VALE'], tamano: 9, semilla: 5 },
    puntaje_min: 5,
    pistas: ['Algunas van en diagonal'],
    premio: 'Vale de prueba',
    premio_sprite: 'jugo',
  },
  {
    tipo: 'ahorcado',
    titulo: 'Palabra secreta',
    config: {
      ambiente: 'jardin',
      enunciado: 'Dos palabras seguidas',
      pistas_palabras: ['Donde caen los dulces del otro juego', 'Sale de noche y alumbra'],
      max_errores: 6,
      mascara: '_______',
      mascaras: ['_______', '____'],
    },
    respuestas: ['canasta|luna'],
    pistas: ['Es de mimbre'],
    premio: 'Vale de prueba',
    premio_sprite: 'corazon',
  },
  {
    tipo: 'atrapadulces',
    titulo: 'Lluvia de dulces',
    config: { ambiente: 'dulceria', enunciado: 'Atrapa 15 dulces en 30 segundos', duracion_seg: 30, meta: 15, dulces: ['gomitas', 'bombon', 'chocolate', 'ferrero'] },
    puntaje_min: 15,
    pistas: ['Quédate cerca del centro'],
    premio: 'Vale de prueba',
    premio_sprite: 'gomitas',
  },
  {
    tipo: 'rompecabezas',
    titulo: 'Arma el dibujo',
    config: { ambiente: 'album', enunciado: 'Arma el girasol', sprite: 'girasol', piezas: 9 },
    puntaje_min: 1,
    pistas: ['Empieza por la flor'],
    premio: 'Vale de prueba',
    premio_sprite: 'girasol',
  },
  {
    tipo: 'rascagana',
    titulo: 'Raspa y gana',
    config: { ambiente: 'raspadita', enunciado: 'Raspa la tarjeta con el dedo', texto: 'Premio de prueba', sprite: 'pollo' },
    puntaje_min: 1,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'pollo',
  },
  {
    tipo: 'ruleta',
    titulo: 'La ruleta',
    config: {
      ambiente: 'feria',
      enunciado: 'Gira y mira qué te toca',
      segmentos: ['Vale por un crepe', 'Vale por un abrazo', 'Vale por una peli', 'Vale por un helado', 'Vale por un paseo', 'Vale por un masaje de 10 minutos'],
    },
    puntaje_min: 1,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'crepe',
  },
  {
    tipo: 'laberinto',
    titulo: 'Llega al corazón',
    config: { ambiente: 'girasol', enunciado: 'Lleva el girasol hasta el corazón', tamano: 9, semilla: 5 },
    puntaje_min: 1,
    pistas: ['Sigue la pared de la derecha'],
    premio: 'Vale de prueba',
    premio_sprite: 'corazon',
  },
  {
    tipo: 'diferencias',
    titulo: 'Encuentra las diferencias',
    config: {
      ambiente: 'detective',
      enunciado: 'Hay 3 diferencias',
      sprite: 'pollo',
      cambios: [
        { x: 4, y: 4, c: 'R' },
        { x: 11, y: 10, c: 'Y' },
        { x: 7, y: 13, c: 'B' },
      ],
    },
    puntaje_min: 3,
    pistas: ['Una está abajo'],
    premio: 'Vale de prueba',
    premio_sprite: 'tulipan',
  },
  {
    tipo: 'cesar',
    titulo: 'Mensaje en clave',
    config: { ambiente: 'boveda', enunciado: 'Gira el disco hasta que el mensaje tenga sentido', cifrado: 'KROD PXQGR', desplazamiento: 3, dificultad: 'facil' },
    respuestas: ['hola mundo'],
    pistas: ['Cada letra avanzó 3 lugares'],
    premio: 'Vale de prueba',
    premio_sprite: 'chocolate',
  },
  {
    tipo: 'emojis',
    titulo: 'Peli en emojis',
    config: { ambiente: 'cine', enunciado: '¿Qué película es?', emojis: '🌊🐠🔍' },
    respuestas: ['buscando a nemo', 'nemo'],
    pistas: ['Un pez payaso perdido'],
    premio: 'Vale de prueba',
    premio_sprite: 'estrella',
  },
  {
    tipo: 'emojis',
    titulo: 'Doble función',
    config: {
      ambiente: 'cine',
      enunciado: '¿Qué películas son?',
      peliculas: [{ emojis: '🌊🐠🔍' }, { emojis: '🦁👑🌅' }],
    },
    respuestas: ['buscando a nemo|el rey leon', 'nemo|rey leon'],
    pistas: ['Un pez y un león'],
    premio: 'Vale de prueba',
    premio_sprite: 'pelicula',
  },
  {
    tipo: 'heladero',
    titulo: 'Pedido de helados',
    config: { ambiente: 'heladeria', enunciado: 'Repite el pedido del heladero', rondas: 3 },
    puntaje_min: 3,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'helado',
  },
  {
    tipo: 'panqueques',
    titulo: 'Desayuno sorpresa',
    config: { ambiente: 'desayuno', enunciado: 'Sirve los panqueques en su punto', meta: 3 },
    puntaje_min: 3,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'taza',
  },
  {
    tipo: 'hamburguesa',
    titulo: 'Arma tu hamburguesa',
    config: { ambiente: 'hamburgueseria', enunciado: 'Apila los ingredientes sin que se caiga', pisos: 5 },
    puntaje_min: 5,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'hamburguesa',
  },
  {
    tipo: 'polluelo',
    titulo: 'Mamá gallina',
    config: { ambiente: 'granja', enunciado: 'Lleva al polluelo con su mamá' },
    puntaje_min: 1,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'ferrero',
  },
  {
    tipo: 'cielo',
    titulo: 'Cielo de cinco estrellas',
    config: { ambiente: 'estrellas', enunciado: 'Enciende las cinco estrellas' },
    puntaje_min: 5,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'cena',
  },
  {
    tipo: 'cena',
    titulo: 'La cena de cinco tiempos',
    config: { ambiente: 'cena', enunciado: 'Sirve la cena en cinco tiempos' },
    puntaje_min: 5,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'copa',
  },
  {
    tipo: 'peluchera',
    titulo: 'La peluchera',
    config: { ambiente: 'peluchera', enunciado: 'Saca los peluches del pedido' },
    puntaje_min: 8,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'osito',
  },
  {
    tipo: 'combo',
    titulo: 'Combo de cine',
    config: { ambiente: 'cine', enunciado: 'Prepara el pedido de la función', movimientos: 14, pedidos: { palomitas: 5, refresco: 4, boleto: 3 } },
    puntaje_min: 1,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'pelicula',
  },
  {
    tipo: 'ramo',
    titulo: 'Ramos a pedido',
    config: { ambiente: 'floreria', enunciado: 'Corta las flores que pide cada ramo', ramos: 2 },
    puntaje_min: 2,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'tulipan',
  },
  {
    tipo: 'pizzeria',
    titulo: 'La pizzería de G',
    config: { ambiente: 'pizzeria', enunciado: 'Arma la pizza de la comanda' },
    puntaje_min: 1,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'pizza',
  },
  {
    tipo: 'colorear',
    titulo: 'Pinta por números',
    config: { ambiente: 'pintura', enunciado: 'Pinta el osito', dibujo: 'osito', nombres: { N: 'Negro', M: 'Marrón', K: 'Café claro', B: 'Azul' } },
    puntaje_min: 1,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'osito',
  },
  {
    tipo: 'cancion',
    titulo: 'Adivina la canción',
    config: { ambiente: 'karaoke', enunciado: '¿Qué canción es?', audio: null, opciones: ['Canción A', 'Canción B', 'Canción C'] },
    respuestas: ['Canción B'],
    pistas: ['Es la del medio'],
    premio: 'Vale de prueba',
    premio_sprite: 'nota',
  },
  {
    tipo: 'carta',
    titulo: 'Carta de prueba',
    config: {
      enunciado: 'Para ti',
      lineas: ['Esta es una carta de prueba.', 'Cada línea aparece letra por letra.', 'Y al final, el regalo.'],
      firma: 'La sala de juegos',
      regalo: 'Aquí se anuncia el regalo principal',
    },
    puntaje_min: 1,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'regalo',
  },
];


DIAS_DEMO.push(
  {
    tipo: 'crucigrama',
    titulo: 'Crucigrama de prueba',
    config: {
      ambiente: 'cuaderno',
      enunciado: 'Un crucigrama chiquito para probar',
      palabras: [
        { pista: 'Donde se guardan los 25 regalos', fila: 1, col: 0, dir: 'h', largo: 7 },
        { pista: 'Brilla en el cielo de noche', fila: 0, col: 1, dir: 'v', largo: 8 },
        { pista: 'Se asoma por la ventana del día 18', fila: 5, col: 1, dir: 'h', largo: 4 },
      ],
    },
    respuestas: ['ESTANTE|ESTRELLA|LUNA'],
    pistas: ['Una de las tres tiene 4 letras'],
    premio: 'Vale de prueba',
    premio_sprite: 'girasol',
  },
  {
    tipo: 'cajafuerte',
    titulo: 'Caja fuerte',
    config: { ambiente: 'boveda', enunciado: 'Abre la caja fuerte' },
    puntaje_min: 1,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'corazon',
  },
  {
    tipo: 'nonograma',
    titulo: 'Dibujos escondidos',
    config: {
      ambiente: 'polleria',
      enunciado: 'Dos dibujos chiquitos para probar',
      nombres: ['¡Un corazón!', '¡Un arbolito!'],
      partes: DIBUJOS_DEMO.map(pistasNonograma),
    },
    respuestas: [DIBUJOS_DEMO.join('|')],
    pistas: ['El primero es un corazón'],
    premio: 'Vale de prueba',
    premio_sprite: 'pollo',
  },
  {
    tipo: 'tuberias',
    titulo: 'Enciende la brasa',
    config: {
      ambiente: 'polleria',
      dificultad: 'dificil',
      enunciado: 'Dos hornos chiquitos para probar',
      partes: [
        { tablero: '5a73/5ca5/3ac3/95aa', gas: 0, horno: 3 },
        { tablero: '6359/6655/5bca/aa6c', gas: 0, horno: 3, giros: 20 },
      ],
    },
    respuestas: ['aae6/5355/6a9c/3aaa|c6ac/3955/5bc5/aa63'],
    pistas: ['En el segundo, el gas da una vuelta por arriba'],
    premio: 'Vale de prueba',
    premio_sprite: 'pollo',
  },
  {
    tipo: 'foto',
    titulo: 'Foto en un parpadeo',
    config: {
      ambiente: 'spa',
      dificultad: 'dificil',
      enunciado: 'Dos fotos cortitas para probar',
      escenas: [
        {
          segundos: 5,
          objetos: [
            { sprite: 'toalla', x: 20, y: 40, tono: 'B' },
            { sprite: 'vela', x: 15, y: 92 },
            { sprite: 'vela', x: 28, y: 92 },
            { sprite: 'taza', x: 50, y: 92 },
          ],
          preguntas: [
            { texto: '¿Cuántas velas había?', opciones: ['1', '2', '3'] },
            { texto: '¿De qué color era la toalla?', opciones: ['Roja', 'Azul', 'Verde'], colores: ['R', 'B', 'H'] },
            { texto: '¿Qué había junto a las velas?', opciones: ['Una taza', 'Una rosa', 'Un gatito'] },
          ],
        },
        {
          segundos: 6,
          objetos: [
            { sprite: 'frasco', x: 12, y: 40, tono: 'H' },
            { sprite: 'vela', x: 20, y: 92, cambia: { sprite: 'vela_apagada', en: 3 } },
            { sprite: 'rosa', x: 40, y: 92 },
            { sprite: 'gato', x: -8, y: 99, mueve: { x: 70, y: 99, desde: 1, dura: 3 } },
          ],
          preguntas: [
            { texto: '¿Qué le pasó a la vela?', opciones: ['Se apagó', 'Nada', 'Se cayó'] },
            { texto: '¿Hacia dónde caminó el gatito?', opciones: ['Hacia la derecha', 'Hacia la izquierda', 'No se movió'] },
            { texto: '¿De qué color era el frasco?', opciones: ['Azul', 'Verde', 'Amarillo'], colores: ['B', 'H', 'Y'] },
          ],
        },
      ],
    },
    respuestas: ['2 / Azul / Una taza|Se apagó / Hacia la derecha / Verde'],
    pistas: ['La toalla era del color del cielo'],
    premio: 'Vale de prueba',
    premio_sprite: 'camara',
  },
  {
    tipo: 'escapada',
    titulo: 'Escapada a la cocina',
    config: { ambiente: 'medianoche', enunciado: 'Trae los antojos sin despertar al perrito', largo: 480 },
    puntaje_min: 3,
    pistas: [],
    premio: 'Vale de prueba',
    premio_sprite: 'luna',
  },
);

function normalizar(t: string) {
  return t
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9|\s]/g, ' ')
    .replace(/\s*\|\s*/g, '|')
    .replace(/\s+/g, ' ')
    .trim();
}

const fallos = new Map<number, number>();
const espera = () => new Promise((r) => setTimeout(r, 250));

function diaDe(n: number): DiaDemo {
  return DIAS_DEMO[n - 1] ?? DIAS_DEMO[0];
}

function vale(n: number): Vale {
  const d = diaDe(n);
  return {
    dia: n,
    titulo: d.titulo,
    premio: d.premio,
    premio_sprite: d.premio_sprite,
    mensaje: 'Este es un vale de prueba de la sala de juegos.',
    estado: 'disponible',
    ganado_en: new Date().toISOString().slice(0, 19).replace('T', ' '),
    pedido_en: null,
    canjeado_en: null,
  };
}

function pistas(d: DiaDemo, f: number) {
  if (f < 2 || !d.pistas.length) return [];
  return d.pistas.slice(0, Math.min(d.pistas.length, 1 + Math.floor((f - 2) / 2)));
}

function evaluar(n: number, correcto: boolean): Resultado {
  const d = diaDe(n);
  const f = correcto ? (fallos.get(n) ?? 0) : (fallos.get(n) ?? 0) + 1;
  fallos.set(n, f);
  return { correcto, intentos: f, pistas: correcto ? [] : pistas(d, f), vale: correcto ? vale(n) : null, prueba: true };
}

export async function diaDemo(n: number): Promise<DiaDetalle> {
  const d = diaDe(n);
  fallos.set(n, 0);
  return { dia: n, titulo: d.titulo, tipo: d.tipo, config: d.config, completado: false, intentos: 0, pistas: [], vale: null, prueba: true };
}

export async function responderDemo(n: number, respuesta: string): Promise<Resultado> {
  await espera();
  const d = diaDe(n);
  const pelis = (d.tipo === 'crucigrama' ? d.config.palabras : d.config.peliculas) as unknown[] | undefined;
  if ((d.tipo === 'emojis' || d.tipo === 'crucigrama') && pelis && pelis.length > 1) {
    // Igual que el servidor: cada película se revisa sola.
    const dadas = respuesta.split('|');
    const partes = pelis.map((_, i) => (d.respuestas ?? []).some((v) => normalizar(v.split('|')[i] ?? '') === normalizar(dadas[i] ?? '')));
    const r = evaluar(n, partes.every(Boolean));
    return r.correcto ? r : { ...r, partes };
  }
  if (d.tipo === 'nonograma') {
    // Igual que el servidor: cada parte se revisa contra sus números.
    const dadas = respuesta.split('|');
    const partes = (d.config.partes as ReturnType<typeof pistasNonograma>[]).map((p, i) => {
      if (!/^[01]+(\/[01]+)*$/.test(dadas[i] ?? '')) return false;
      return JSON.stringify(pistasNonograma(dadas[i])) === JSON.stringify(p);
    });
    const r = evaluar(n, partes.every(Boolean));
    return r.correcto ? r : { ...r, partes };
  }
  if (d.tipo === 'foto') {
    // Igual que el servidor: cada escena se revisa entera.
    const dadas = respuesta.split('|');
    const buenas = (d.respuestas?.[0] ?? '').split('|');
    const partes = buenas.map((b, i) => !!normalizar(dadas[i] ?? '') && normalizar(dadas[i] ?? '') === normalizar(b));
    const r = evaluar(n, partes.every(Boolean));
    return r.correcto ? r : { ...r, partes };
  }
  if (d.tipo === 'tuberias') {
    // Igual que el servidor: las mismas piezas, giradas, y el gas tiene que llegar al horno.
    const dadas = respuesta.split('|');
    const partes = (d.config.partes as { tablero: string; gas: number; horno: number }[]).map((p, i) => {
      const original = leerTablero(p.tablero);
      const dada = leerTablero(dadas[i] ?? '');
      const mismas = dada.length === original.length && original.every((f, y) => f.length === dada[y].length && f.every((m, x) => girosHasta(m, dada[y][x]) !== null));
      return mismas && recorrerGas(dada, p.gas, p.horno).llega;
    });
    const r = evaluar(n, partes.every(Boolean));
    return r.correcto ? r : { ...r, partes };
  }
  const r = normalizar(respuesta);
  return evaluar(n, (d.respuestas ?? []).some((v) => normalizar(v) === r));
}

export async function puntajeDemo(n: number, puntaje: number): Promise<Resultado> {
  await espera();
  const d = diaDe(n);
  const r = evaluar(n, puntaje >= (d.puntaje_min ?? 1));
  // Ruleta: aquí el sorteo es del navegador porque es una demo; en los días reales lo hace el servidor.
  const segmentos = d.config.segmentos as string[] | undefined;
  if (d.tipo === 'ruleta' && segmentos?.length && r.vale) {
    const indice = Math.floor(Math.random() * segmentos.length);
    return { ...r, indice, vale: { ...r.vale, premio: segmentos[indice] } };
  }
  return r;
}

export async function letraDemo(n: number, letra: string, indice = 0): Promise<{ letra: string; posiciones: number[] }> {
  await espera();
  const palabra = normalizar((diaDe(n).respuestas?.[0] ?? '').split('|')[indice] ?? '');
  const l = normalizar(letra);
  return { letra: l, posiciones: [...palabra].flatMap((c, i) => (c === l ? [i] : [])) };
}
