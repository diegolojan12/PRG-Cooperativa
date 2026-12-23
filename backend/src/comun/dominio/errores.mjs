/**
 * Error con estado HTTP y campos marcados: es el que lanzan todas las reglas.
 * @param {string} message
 * @param {number} [status]
 * @param {object} [campos] mensaje de cada campo que hay que corregir
 * @param {object} [datos] información adicional para quien llama, por ejemplo { bloqueadoHasta }
 */
export function errorDeDominio(message, status = 400, campos, datos) {
  return Object.assign(new Error(message), { status, campos, datos });
}
