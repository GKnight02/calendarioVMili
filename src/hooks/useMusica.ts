import { useEffect } from 'react';
import { audio, estaEnSilencio, suscribir } from './useSonido';

/**
 * Música de fondo navideña, suave pero animada: "Jingle Bells" (dominio público) con cascabeles
 * de trineo, sintetizada con Web Audio, sin archivos. Suena en todo el calendario salvo donde se
 * pida silencio (la carta y el recopilatorio) o mientras suene algún audio/video de la página.
 * Respeta el botón de silencio. Nada se guarda en el navegador.
 */

const SEMITONO: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "F#5" → frecuencia en Hz. */
function hz(nota: string): number {
  const m = nota.match(/^([A-G])(#?)(\d)$/)!;
  const midi = 12 * (Number(m[3]) + 1) + SEMITONO[m[1]] + (m[2] ? 1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}

const CORCHEA = 0.27; // segundos por corchea: paso alegre, como de trineo
/** Cada compás (4/4) son 8 corcheas. [nota, corcheas] */
type Compas = [string, number][];
const INICIO_ESTRIBILLO: Compas[] = [
  [['E5', 2], ['E5', 2], ['E5', 4]], [['E5', 2], ['E5', 2], ['E5', 4]],
  [['E5', 2], ['G5', 2], ['C5', 3], ['D5', 1]], [['E5', 8]],
  [['F5', 2], ['F5', 2], ['F5', 3], ['F5', 1]], [['F5', 2], ['E5', 2], ['E5', 2], ['E5', 1], ['E5', 1]],
];
const INICIO_ESTROFA: Compas = [['G4', 2], ['E5', 2], ['D5', 2], ['C5', 2]];
const MELODIA: Compas[] = [
  // Estribillo
  ...INICIO_ESTRIBILLO,
  [['E5', 2], ['D5', 2], ['D5', 2], ['E5', 2]], [['D5', 4], ['G5', 4]],
  ...INICIO_ESTRIBILLO,
  [['G5', 2], ['G5', 2], ['F5', 2], ['D5', 2]], [['C5', 8]],
  // Estrofa
  INICIO_ESTROFA, [['G4', 6], ['G4', 1], ['G4', 1]],
  INICIO_ESTROFA, [['A4', 8]],
  [['A4', 2], ['F5', 2], ['E5', 2], ['D5', 2]], [['B4', 8]],
  [['G5', 2], ['G5', 2], ['F5', 2], ['D5', 2]], [['E5', 8]],
  INICIO_ESTROFA, [['G4', 8]],
  INICIO_ESTROFA, [['A4', 8]],
  [['A4', 2], ['F5', 2], ['E5', 2], ['D5', 2]], [['G5', 2], ['G5', 2], ['G5', 2], ['G5', 2]],
  [['A5', 2], ['G5', 2], ['F5', 2], ['D5', 2]], [['C5', 4], ['G5', 4]],
];
/** Acompañamiento: bajo, su quinta y las notas del rasgueo. */
const ACORDES = {
  C: ['C3', 'G2', ['E4', 'G4']],
  F: ['F2', 'C3', ['F4', 'A4']],
  G: ['G2', 'D3', ['D4', 'B4']],
  D: ['D3', 'A2', ['F#4', 'C5']],
} as const;
/** Un acorde por compás, en el mismo orden que la melodía. */
const ARMONIA = [
  ...'CCCCFCDG', ...'CCCCFCGC', // estribillo
  ...'CCCFFGGC', ...'CCCFFCGC', // estrofa
] as (keyof typeof ACORDES)[];
const COMPAS = 8 * CORCHEA;
const ADELANTO = 1.5; // cuántos segundos por delante se programan las notas
const VOLUMEN = 0.3;

type Sesion = { salida: GainNode; ruido: AudioBuffer; temporizador: number; compas: number; proximo: number; ctx: AudioContext };
let sesion: Sesion | null = null;

/** Una campanita suave: seno + armónico, entra sin golpe y se apaga como una cuerda. */
function campana(s: Sesion, frec: number, t: number, dur: number, vol: number) {
  for (const [mult, v, tipo] of [[1, vol, 'sine'], [2, vol * 0.18, 'sine'], [0.5, vol * 0.25, 'triangle']] as const) {
    const osc = s.ctx.createOscillator();
    const gan = s.ctx.createGain();
    osc.type = tipo;
    osc.frequency.setValueAtTime(frec * mult, t);
    gan.gain.setValueAtTime(0.0001, t);
    gan.gain.exponentialRampToValueAtTime(v, t + 0.02);
    gan.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gan).connect(s.salida);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}

/** Cascabel de trineo: un soplo de ruido muy agudo y corto. */
function cascabel(s: Sesion, t: number, vol: number) {
  const fuente = s.ctx.createBufferSource();
  fuente.buffer = s.ruido;
  const filtro = s.ctx.createBiquadFilter();
  filtro.type = 'bandpass';
  filtro.frequency.value = 7500;
  filtro.Q.value = 1.6;
  const gan = s.ctx.createGain();
  gan.gain.setValueAtTime(0.0001, t);
  gan.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  gan.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  fuente.connect(filtro).connect(gan).connect(s.salida);
  fuente.start(t);
  fuente.stop(t + 0.13);
}

function programar(s: Sesion) {
  while (s.proximo < s.ctx.currentTime + ADELANTO) {
    const i = s.compas % MELODIA.length;
    let t = s.proximo;
    for (const [nota, n] of MELODIA[i]) {
      campana(s, hz(nota), t, Math.max(0.45, n * CORCHEA * 1.2), 0.1);
      t += n * CORCHEA;
    }
    // Bajo en los tiempos 1 y 3, rasgueo corto en el 2 y el 4.
    const [bajo, quinta, rasgueo] = ACORDES[ARMONIA[i]];
    campana(s, hz(bajo), s.proximo, 0.5, 0.075);
    campana(s, hz(quinta), s.proximo + 4 * CORCHEA, 0.5, 0.065);
    for (const golpe of [2, 6]) {
      for (const nota of rasgueo) campana(s, hz(nota), s.proximo + golpe * CORCHEA, 0.28, 0.028);
    }
    for (let c = 0; c < 8; c++) cascabel(s, s.proximo + c * CORCHEA, c % 2 === 0 ? 0.11 : 0.05);
    s.proximo += COMPAS;
    s.compas += 1;
  }
}

function arrancar() {
  if (sesion) return;
  const ctx = audio();
  if (!ctx) return;
  // Salida con un eco corto, para que no emborrone el ritmo.
  const salida = ctx.createGain();
  salida.gain.setValueAtTime(0.0001, ctx.currentTime);
  salida.gain.linearRampToValueAtTime(VOLUMEN, ctx.currentTime + 1.5);
  const eco = ctx.createDelay(1);
  eco.delayTime.value = CORCHEA;
  const realimenta = ctx.createGain();
  realimenta.gain.value = 0.18;
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 2400;
  salida.connect(ctx.destination);
  salida.connect(eco);
  eco.connect(filtro).connect(realimenta).connect(eco);
  filtro.connect(ctx.destination);

  const ruido = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.15), ctx.sampleRate);
  const muestras = ruido.getChannelData(0);
  for (let i = 0; i < muestras.length; i++) muestras[i] = Math.random() * 2 - 1;

  const s: Sesion = { salida, ruido, temporizador: 0, compas: 0, proximo: ctx.currentTime + 0.3, ctx };
  s.temporizador = window.setInterval(() => programar(s), 300);
  programar(s);
  sesion = s;
}

function parar() {
  const s = sesion;
  if (!s) return;
  sesion = null;
  window.clearInterval(s.temporizador);
  const t = s.ctx.currentTime;
  s.salida.gain.cancelScheduledValues(t);
  s.salida.gain.setValueAtTime(Math.max(s.salida.gain.value, 0.0001), t);
  s.salida.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
  // Al cortar la salida se callan también las notas que ya estaban programadas.
  window.setTimeout(() => s.salida.disconnect(), 900);
}

/* ---- Quién pide silencio ---- */
const motivos = new Set<string>();
const medios = new Set<HTMLMediaElement>();
let iniciada = false; // el navegador exige un toque de ella antes de dejar sonar algo

function actualizar() {
  const debe = iniciada && !estaEnSilencio() && motivos.size === 0 && medios.size === 0 && !document.hidden;
  if (debe) arrancar();
  else parar();
}

/** Pide silencio de música mientras el componente esté montado (o `activo` sea true). */
export function useSinMusica(motivo: string, activo = true) {
  useEffect(() => {
    if (!activo) return;
    motivos.add(motivo);
    actualizar();
    return () => {
      motivos.delete(motivo);
      actualizar();
    };
  }, [motivo, activo]);
}

/** Se usa una sola vez, en App: engancha la música a la página. */
export function useMusica() {
  useEffect(() => {
    const alToque = () => {
      iniciada = true;
      audio();
      actualizar();
    };
    const alMedio = (e: Event) => {
      if (!(e.target instanceof HTMLMediaElement)) return;
      if (e.type === 'play' || e.type === 'playing') medios.add(e.target);
      else medios.delete(e.target);
      actualizar();
    };
    const eventos = ['play', 'playing', 'pause', 'ended', 'emptied'] as const;
    window.addEventListener('pointerdown', alToque);
    window.addEventListener('keydown', alToque);
    document.addEventListener('visibilitychange', actualizar);
    eventos.forEach((e) => document.addEventListener(e, alMedio, true));
    const desuscribir = suscribir(actualizar);
    return () => {
      window.removeEventListener('pointerdown', alToque);
      window.removeEventListener('keydown', alToque);
      document.removeEventListener('visibilitychange', actualizar);
      eventos.forEach((e) => document.removeEventListener(e, alMedio, true));
      desuscribir();
      parar();
    };
  }, []);
}
