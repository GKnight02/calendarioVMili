/**
 * Jugador automático del polluelo: solo lo usan los tests (npm test) y el e2e, nunca el navegador del juego.
 * Mira unos instantes hacia adelante con la misma física del juego y decide si camina, salta o espera.
 */
import { MUERTE_Y, PASO_SIM, SUELO_Y, llegoAMama, paso, type Entrada, type Nivel, type Parametros, type Pollo } from './nivel';

const COPIA = (p: Pollo): Pollo => ({ ...p });
const SIN: Entrada = { izq: false, der: false, salto: false, saltoNuevo: false };

type Resultado = { vivo: boolean; llego: boolean; x: number; y: number; quieto: boolean; suelo: boolean };

/** Prueba una acción unos segundos: si es un salto, lo mantiene mientras sube. */
export function probar(p0: Pollo, n: Nivel, t0: number, par: Parametros, saltar: boolean, segundos: number): Resultado {
  const p = COPIA(p0);
  let t = t0;
  let subiendo = saltar;
  const pasos = Math.round(segundos / PASO_SIM);
  for (let i = 0; i < pasos; i++) {
    const e: Entrada = { izq: false, der: true, salto: subiendo, saltoNuevo: saltar && i === 0 };
    const ev = paso(p, e, n, t, PASO_SIM, par);
    if (subiendo && p.vy >= 0 && !p.suelo) subiendo = false;
    t += PASO_SIM;
    if (ev.includes('cae') || p.y > MUERTE_Y) return { vivo: false, llego: false, x: p.x, y: p.y, quieto: false, suelo: p.suelo };
    if (llegoAMama(p, n)) return { vivo: true, llego: true, x: p.x, y: p.y, quieto: false, suelo: p.suelo };
    // Aterrizó después de saltar: terminó la prueba.
    if (saltar && i > 6 && p.suelo) break;
  }
  return { vivo: true, llego: false, x: p.x, y: p.y, quieto: Math.abs(p.x - p0.x) < segundos * 20, suelo: p.suelo };
}

/** Qué teclas aprieta el bot en este instante. `saltoPrevio` recuerda si ya venía saltando. */
export function decidir(p: Pollo, n: Nivel, t: number, par: Parametros, memoria: { saltando: boolean }): Entrada {
  // En el aire: sigue subiendo mientras sube y camina hacia adelante.
  if (!p.suelo && p.coyote <= 0) {
    memoria.saltando = memoria.saltando && p.vy < 0;
    return { izq: false, der: true, salto: memoria.saltando, saltoNuevo: false };
  }
  memoria.saltando = false;

  const caminar = probar(p, n, t, par, false, 0.13);
  const caminarMas = probar(p, n, t, par, false, 0.5);
  const sirve = (r: Resultado) => r.llego || (r.vivo && !r.quieto && (r.suelo || r.y < SUELO_Y + 3));
  if (sirve(caminar) && sirve(caminarMas)) return { ...SIN, der: true };

  // Hay una zanja o un obstáculo cerca: salta si el salto sale bien.
  const salto = probar(p, n, t, par, true, 1.6);
  if (salto.vivo && (salto.x > p.x + 4 || salto.y < p.y - 4)) {
    memoria.saltando = true;
    return { izq: false, der: true, salto: true, saltoNuevo: true };
  }
  // Todavía no toca saltar: sigue acercándose al borde. Si ya no se puede avanzar, espera (plataforma móvil).
  return sirve(caminar) ? { ...SIN, der: true } : SIN;
}
