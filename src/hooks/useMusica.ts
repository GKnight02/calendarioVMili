import { useEffect } from 'react';
import { audio, estaEnSilencio, suscribir } from './useSonido';

/**
 * Música de fondo navideña, relajada: una nana ("Noche de paz", dominio público) sintetizada con
 * Web Audio, sin archivos. Suena en todo el calendario salvo donde se pida silencio
 * (la carta y el recopilatorio) o mientras suene algún audio/video de la página.
 * Respeta el botón de silencio. Nada se guarda en el navegador.
 */

const SEMITONO: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "F#5" → frecuencia en Hz. */
function hz(nota: string): number {
  const m = nota.match(/^([A-G])(#?)(\d)$/)!;
  const midi = 12 * (Number(m[3]) + 1) + SEMITONO[m[1]] + (m[2] ? 1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}

const CORCHEA = 0.46; // segundos por corchea: lento y tranquilo
/** Cada compás (6/8) son 6 corcheas. [nota, corcheas] */
const MELODIA: [string, number][][] = [
  [['G4', 3], ['A4', 1], ['G4', 2]], [['E4', 6]],
  [['G4', 3], ['A4', 1], ['G4', 2]], [['E4', 6]],
  [['D5', 3], ['D5', 1], ['B4', 2]], [['B4', 6]],
  [['C5', 3], ['C5', 1], ['G4', 2]], [['G4', 6]],
  [['A4', 3], ['A4', 1], ['C5', 2]], [['B4', 3], ['A4', 3]],
  [['G4', 3], ['A4', 1], ['G4', 2]], [['E4', 6]],
  [['A4', 3], ['A4', 1], ['C5', 2]], [['B4', 3], ['A4', 3]],
  [['G4', 3], ['A4', 1], ['G4', 2]], [['E4', 6]],
  [['D5', 3], ['D5', 1], ['F#5', 2]], [['D5', 3], ['B4', 3]],
  [['C5', 4], ['E5', 2]], [['C5', 3], ['G4', 3]],
  [['E4', 3], ['G4', 1], ['F#4', 2]], [['G4', 6]],
];
/** Bajo suave: una nota por compás. */
const BAJO = [
  'G2', 'C3', 'G2', 'C3', 'G2', 'G2', 'C3', 'G2', 'A2', 'G2', 'G2', 'C3',
  'A2', 'G2', 'G2', 'C3', 'D3', 'G2', 'C3', 'C3', 'E2', 'G2',
];
const COMPAS = 6 * CORCHEA;
const PAUSA_FINAL = 3 * COMPAS; // silencio antes de repetir
const ADELANTO = 1.5; // cuántos segundos por delante se programan las notas
const VOLUMEN = 0.32;

type Sesion = { salida: GainNode; temporizador: number; compas: number; proximo: number; ctx: AudioContext };
let sesion: Sesion | null = null;

/** Una campanita suave: seno + armónico, entra sin golpe y se apaga como una cuerda. */
function campana(s: Sesion, frec: number, t: number, dur: number, vol: number) {
  for (const [mult, v, tipo] of [[1, vol, 'sine'], [2, vol * 0.18, 'sine'], [0.5, vol * 0.25, 'triangle']] as const) {
    const osc = s.ctx.createOscillator();
    const gan = s.ctx.createGain();
    osc.type = tipo;
    osc.frequency.setValueAtTime(frec * mult, t);
    gan.gain.setValueAtTime(0.0001, t);
    gan.gain.exponentialRampToValueAtTime(v, t + 0.04);
    gan.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gan).connect(s.salida);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}

function programar(s: Sesion) {
  while (s.proximo < s.ctx.currentTime + ADELANTO) {
    const i = s.compas % MELODIA.length;
    let t = s.proximo;
    for (const [nota, n] of MELODIA[i]) {
      campana(s, hz(nota), t, Math.max(1.1, n * CORCHEA * 1.3), 0.11);
      t += n * CORCHEA;
    }
    campana(s, hz(BAJO[i]), s.proximo, COMPAS * 1.2, 0.07);
    s.proximo += COMPAS;
    s.compas += 1;
    if (s.compas % MELODIA.length === 0) s.proximo += PAUSA_FINAL;
  }
}

function arrancar() {
  if (sesion) return;
  const ctx = audio();
  if (!ctx) return;
  // Salida con un eco suave para que suene a sala grande y tranquila.
  const salida = ctx.createGain();
  salida.gain.setValueAtTime(0.0001, ctx.currentTime);
  salida.gain.linearRampToValueAtTime(VOLUMEN, ctx.currentTime + 1.5);
  const eco = ctx.createDelay(1);
  eco.delayTime.value = 0.42;
  const realimenta = ctx.createGain();
  realimenta.gain.value = 0.35;
  const filtro = ctx.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 2400;
  salida.connect(ctx.destination);
  salida.connect(eco);
  eco.connect(filtro).connect(realimenta).connect(eco);
  filtro.connect(ctx.destination);

  const s: Sesion = { salida, temporizador: 0, compas: 0, proximo: ctx.currentTime + 0.3, ctx };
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
