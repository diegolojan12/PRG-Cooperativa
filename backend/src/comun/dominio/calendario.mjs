/** Fechas de Ecuador continental (UTC−5, sin horario de verano). */

export const HORA_MS = 3_600_000;
export const DIA_MS = 24 * HORA_MS;
/** Feriados nacionales de fecha fija (MM-DD). Los móviles y los traslados se agregarán cuando exista el calendario oficial. */
const FERIADOS = ['01-01', '05-01', '05-24', '08-10', '10-09', '11-02', '11-03', '12-25'];

/** Fecha calendario de Ecuador continental (UTC−5) para comparar vigencias de campañas. */
export const hoyEcuador = (ahora = new Date()) => new Date(ahora.getTime() - 5 * 3_600_000).toISOString().slice(0, 10);
/** Fechas guardadas como texto ISO o como Date (columnas TIMESTAMP de PostgreSQL). */
export const toDate = (value) => {
  if (value instanceof Date) return value;
  const raw = String(value ?? '');
  return new Date(/^\d{4}-\d{2}-\d{2} \d/.test(raw) ? raw.replace(' ', 'T') + 'Z' : raw);
};
/** Días hábiles completos desde una fecha (sin fines de semana ni feriados fijos). */
export function diasHabiles(desde, hasta = new Date()) {
  const inicio = toDate(desde);
  if (Number.isNaN(inicio.getTime())) return 0;
  const dia = new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth(), inicio.getUTCDate()));
  let total = 0;
  dia.setUTCDate(dia.getUTCDate() + 1);
  while (dia <= hasta) {
    const semana = dia.getUTCDay();
    const mmdd = dia.toISOString().slice(5, 10);
    if (semana !== 0 && semana !== 6 && !FERIADOS.includes(mmdd)) total++;
    dia.setUTCDate(dia.getUTCDate() + 1);
  }
  return total;
}
// Los filtros por día corresponden a la hora continental de Ecuador (UTC−5).
export const inicioDelDia = (value) => new Date(value + 'T00:00:00-05:00').toISOString();
export const finDelDia = (value) => new Date(value + 'T23:59:59.999-05:00').toISOString();
