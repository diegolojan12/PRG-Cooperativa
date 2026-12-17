/**
 * Error con estado HTTP y campos marcados: es el que lanzan todas las reglas.
 * @param datos información adicional para quien llama, por ejemplo { bloqueadoHasta }
 */
export function errorDeDominio(message, status = 400, campos, datos) {
  return Object.assign(new Error(message), { status, campos, datos });
}
