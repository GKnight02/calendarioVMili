import { describe, expect, it } from 'vitest';
import { diasDesbloqueados, estaDesbloqueado, etapaGirasol, fechaApertura, hoy, hoyEnLima, sumarDias } from '../fecha';

describe('hoy en Lima', () => {
  it('usa la zona de Lima (UTC-5), no UTC', () => {
    // 3:30 UTC del 12 de diciembre = 22:30 del 11 en Lima.
    expect(hoyEnLima(new Date('2026-12-12T03:30:00Z'))).toBe('2026-12-11');
    // 5:00 UTC = medianoche en Lima: ya es 12.
    expect(hoyEnLima(new Date('2026-12-12T05:00:00Z'))).toBe('2026-12-12');
  });

  it('FECHA_SIMULADA reemplaza a hoy solo si es válida', () => {
    const ahora = new Date('2026-12-12T15:00:00Z');
    expect(hoy({ FECHA_SIMULADA: '2026-12-25' }, ahora)).toBe('2026-12-25');
    expect(hoy({ FECHA_SIMULADA: 'mañana' }, ahora)).toBe('2026-12-12');
    expect(hoy({}, ahora)).toBe('2026-12-12');
  });

  it('suma días cruzando meses y años', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(fechaApertura('2026-12-12', 25)).toBe('2027-01-05');
  });
});

describe('desbloqueo', () => {
  const inicio = '2026-12-01';

  it('abre día por día', () => {
    expect(estaDesbloqueado(1, '2026-11-30', inicio)).toBe(false);
    expect(estaDesbloqueado(1, '2026-12-01', inicio)).toBe(true);
    expect(estaDesbloqueado(2, '2026-12-01', inicio)).toBe(false);
    expect(estaDesbloqueado(2, '2026-12-02', inicio)).toBe(true);
    expect(estaDesbloqueado(25, '2026-12-24', inicio)).toBe(false);
    expect(estaDesbloqueado(25, '2026-12-25', inicio)).toBe(true);
    expect(diasDesbloqueados('2026-12-08', inicio)).toBe(8);
  });

  it('un día saltado sigue abierto después', () => {
    expect(estaDesbloqueado(3, '2026-12-20', inicio)).toBe(true);
  });

  it('rechaza días fuera de rango', () => {
    expect(estaDesbloqueado(0, '2027-01-01', inicio)).toBe(false);
    expect(estaDesbloqueado(26, '2027-01-01', inicio)).toBe(false);
    expect(estaDesbloqueado(1.5, '2027-01-01', inicio)).toBe(false);
  });

  it('el girasol florece completo solo el día 25', () => {
    expect(etapaGirasol(0)).toBe(0);
    expect(etapaGirasol(24)).toBe(4);
    expect(etapaGirasol(25)).toBe(5);
  });
});
