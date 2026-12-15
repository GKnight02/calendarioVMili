import { useSyncExternalStore } from 'react';

/**
 * Efectos de 8 bits sintetizados con Web Audio: sin archivos, pesan 0 KB.
 * El estado de silencio vive en memoria (sin localStorage, por regla del proyecto).
 */
export type NombreSonido =
  | 'click' | 'abrir' | 'exito' | 'error' | 'paso' | 'moneda' | 'letra' | 'voltear' | 'premio'
  | 'tic' | 'cuenta' | 'arranque' | 'combo' | 'raspar' | 'petalo' | 'nivel' | 'salto' | 'bonus' | 'golpe'
  | 'sabor0' | 'sabor1' | 'sabor2' | 'sabor3';

type Nota = [frecuencia: number, duracion: number, tipo?: OscillatorType, volumen?: number];

const SONIDOS: Record<NombreSonido, Nota[]> = {
  click: [[660, 0.04, 'square', 0.05]],
  letra: [[880, 0.015, 'square', 0.015]],
  paso: [[520, 0.03, 'square', 0.04]],
  voltear: [[392, 0.04, 'triangle', 0.08], [523, 0.05, 'triangle', 0.08]],
  moneda: [[988, 0.06, 'square', 0.05], [1319, 0.14, 'square', 0.05]],
  error: [[220, 0.09, 'square', 0.05], [165, 0.16, 'square', 0.05]],
  abrir: [[330, 0.05, 'square', 0.05], [392, 0.05, 'square', 0.05], [523, 0.05, 'square', 0.05], [659, 0.1, 'square', 0.05]],
  exito: [[523, 0.08, 'square', 0.05], [659, 0.08, 'square', 0.05], [784, 0.08, 'square', 0.05], [1047, 0.22, 'square', 0.05]],
  tic: [[1200, 0.012, 'square', 0.03]],
  raspar: [[180, 0.02, 'sawtooth', 0.02]],
  salto: [[440, 0.03, 'square', 0.04], [660, 0.04, 'square', 0.04]],
  cuenta: [[523, 0.12, 'square', 0.05]],
  arranque: [[1047, 0.28, 'square', 0.05]],
  golpe: [[110, 0.06, 'square', 0.07], [82, 0.1, 'square', 0.06]],
  petalo: [[784, 0.05, 'triangle', 0.08], [587, 0.06, 'triangle', 0.08], [440, 0.1, 'triangle', 0.08]],
  combo: [[659, 0.05, 'square', 0.04], [880, 0.05, 'square', 0.04], [1319, 0.12, 'square', 0.04]],
  bonus: [[784, 0.05, 'square', 0.05], [988, 0.05, 'square', 0.05], [1175, 0.05, 'square', 0.05], [1568, 0.16, 'square', 0.05]],
  sabor0: [[392, 0.28, 'triangle', 0.1]],
  sabor1: [[523, 0.28, 'triangle', 0.1]],
  sabor2: [[659, 0.28, 'triangle', 0.1]],
  sabor3: [[784, 0.28, 'triangle', 0.1]],
  nivel: [
    [523, 0.09, 'square', 0.05], [523, 0.09, 'square', 0.05], [784, 0.09, 'square', 0.05],
    [1047, 0.18, 'square', 0.05], [988, 0.09, 'square', 0.05], [1047, 0.3, 'square', 0.05],
  ],
  premio: [
    [392, 0.1, 'triangle', 0.1], [523, 0.1, 'triangle', 0.1], [659, 0.1, 'triangle', 0.1],
    [784, 0.15, 'triangle', 0.1], [659, 0.08, 'triangle', 0.1], [784, 0.35, 'triangle', 0.1],
  ],
};

let silenciado = false;
const oyentes = new Set<() => void>();
let ctx: AudioContext | null = null;

export function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function tocar(nombre: NombreSonido) {
  if (silenciado) return;
  const a = audio();
  if (!a) return;
  let t = a.currentTime + 0.01;
  for (const [f, d, tipo = 'square', vol = 0.05] of SONIDOS[nombre]) {
    const osc = a.createOscillator();
    const gan = a.createGain();
    osc.type = tipo;
    osc.frequency.setValueAtTime(f, t);
    // Envolvente "a saltos": entra de golpe, se corta de golpe.
    gan.gain.setValueAtTime(vol, t);
    gan.gain.setValueAtTime(0, t + d);
    osc.connect(gan).connect(a.destination);
    osc.start(t);
    osc.stop(t + d + 0.02);
    t += d;
  }
}

export function alternarSilencio() {
  silenciado = !silenciado;
  if (!silenciado) tocar('click');
  oyentes.forEach((f) => f());
}

export const estaEnSilencio = () => silenciado;

export function suscribir(f: () => void) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

export function useSonido() {
  const estaSilenciado = useSyncExternalStore(suscribir, () => silenciado, () => silenciado);
  return { silenciado: estaSilenciado, alternar: alternarSilencio, tocar };
}
