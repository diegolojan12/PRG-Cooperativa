/** Fechas y números como se leen en Ecuador continental (UTC−5). */

/** Fecha calendario de Ecuador continental (UTC−5) en formato AAAA-MM-DD. */
export const hoyEc = (dias = 0) =>
  new Date(Date.now() - 5 * 3_600_000 + dias * 86_400_000).toISOString().slice(0, 10);

/** Fecha y hora local de Ecuador para un input datetime-local (AAAA-MM-DDTHH:mm). */
export const ahoraLocal = (dias = 0) =>
  new Date(Date.now() - 5 * 3_600_000 + dias * 86_400_000).toISOString().slice(0, 16);

/** Convierte un datetime-local de Ecuador a ISO UTC y viceversa. */
export const localAIso = (valor: string) => new Date(valor + ':00-05:00').toISOString();
export const isoALocal = (iso: string) =>
  new Date(Date.parse(iso) - 5 * 3_600_000).toISOString().slice(0, 16);

/** «martes 9 de diciembre, 18:00» en hora de Ecuador. */
export const fechaLarga = (iso: string) =>
  new Date(iso).toLocaleString('es-EC', {
    timeZone: 'America/Guayaquil',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

/** «50 min» o «1 h 15 min». */
export const duracion = (minutos: number) => {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h ? `${h} h${m ? ' ' + m + ' min' : ''}` : `${m} min`;
};

/** «4,7» con coma decimal (es-EC). */
export const decimal = (valor: number) => valor.toLocaleString('es-EC', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
