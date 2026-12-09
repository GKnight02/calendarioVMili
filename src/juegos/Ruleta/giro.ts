/** Cuentas de la rueda, sin React: se prueban en tests. Ángulos en grados, 0 arriba, sentido horario. */

/** Ángulo total que gira la rueda para que el gajo `gana` pare bajo el puntero (arriba). */
export function anguloFinal(gana: number, n: number, jitter = 0, vueltas = 6): number {
  const gajo = 360 / n;
  return 360 * vueltas + (360 - (gana + 0.5) * gajo - jitter);
}

/** Qué gajo queda bajo el puntero con la rueda girada `angulo` grados. */
export function gajoBajo(angulo: number, n: number): number {
  const gajo = 360 / n;
  return Math.floor((((-angulo % 360) + 360) % 360) / gajo) % n;
}
