/** Error con estado HTTP y campos marcados: es el que lanzan todas las reglas. */

export function errorDeDominio(message, status = 400, campos) {
  return Object.assign(new Error(message), { status, campos });
}
