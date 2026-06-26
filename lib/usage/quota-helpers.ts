/**
 * Helpers puros para cálculo de cuota.
 * Sin dependencias de server-only ni de prisma para poder testearse en cualquier entorno.
 */

/**
 * Devuelve el inicio del día local (00:00:00.000) en la zona horaria del proceso.
 */
export function startOfDayLocal(now: Date = new Date()): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * Devuelve el inicio del día siguiente (cuando ocurre el reset de cuota).
 */
export function endOfDayLocal(now: Date = new Date()): Date {
  const d = startOfDayLocal(now);
  d.setDate(d.getDate() + 1);
  return d;
}