/** Horas (de Ecuador) en que SUMA consulta a la Cooperativa si alguien ya abrió su cuenta. */
export const TURNOS_POR_DEFECTO = '8,12,16,20';
const HORA = 3_600_000;
const ECUADOR = 5 * HORA; // UTC−5, sin horario de verano

export class TurnosVerificacion {
  constructor(valor = process.env.SUMA_VERIFICACION_HORAS || TURNOS_POR_DEFECTO) {
    const horas = String(valor).split(',').map((h) => h.trim());
    if (!horas.every((h) => /^\d{1,2}$/.test(h) && Number(h) < 24))
      throw new Error('SUMA_VERIFICACION_HORAS debe ser una lista de horas de 0 a 23, por ejemplo 8,12,16,20.');
    this.horas = [...new Set(horas.map(Number))].sort((a, b) => a - b);
  }
  /** Turnos de ayer, hoy y mañana alrededor de una fecha. */
  cercanos(ahora) {
    const medianoche = Math.floor((ahora.getTime() - ECUADOR) / (24 * HORA)) * 24 * HORA + ECUADOR;
    return [-1, 0, 1].flatMap((d) => this.horas.map((h) => new Date(medianoche + d * 24 * HORA + h * HORA)));
  }
  ultimo(ahora = new Date()) {
    return this.cercanos(ahora).findLast((t) => t <= ahora);
  }
  proximo(ahora = new Date()) {
    return /** @type {Date} siempre hay uno: la lista llega hasta mañana */ (this.cercanos(ahora).find((t) => t > ahora));
  }
}
