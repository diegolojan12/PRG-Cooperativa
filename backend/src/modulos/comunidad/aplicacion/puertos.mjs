/**
 * Puertos del módulo: lo que los casos de uso piden al exterior; modulo.mjs los conecta con sus adaptadores.
 *
 * @typedef {import('../../../comun/puertos.mjs').Transaccion} Transaccion
 * @typedef {import('../../../comun/puertos.mjs').Notificar} Notificar
 * @typedef {import('../../../comun/puertos.mjs').Auditar} Auditar
 * @typedef {import('../../../comun/puertos.mjs').Registrar} Registrar
 * @typedef {import('../../../comun/puertos.mjs').Actor} Actor
 * @typedef {import('../../../comun/puertos.mjs').Parametros} Parametros
 *
 * @typedef {(imagenId: unknown, usuarioId: number) => Promise<number|null>} ImagenPropia  contrato de Sistema
 * @typedef {(archivo: { nombre: string, tipo: string, extension: string, datos: Buffer }, usuarioId: number) => Promise<{ id: number }>} GuardarArchivo
 *   contrato de Sistema
 * @typedef {(actor: Actor, tipo: string, texto: unknown) => Promise<string>} Moderar  devuelve el texto limpio o lo rechaza
 *
 * @typedef {ReturnType<typeof import('../repositorios/muro-pg.mjs').crearMuroPg>} RepositorioMuro
 */
export {};
