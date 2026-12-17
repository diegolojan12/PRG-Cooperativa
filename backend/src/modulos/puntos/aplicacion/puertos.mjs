/**
 * Puertos del módulo: lo que los casos de uso piden al exterior. No saben si detrás hay PostgreSQL,
 * otra base o una prueba en memoria; src/modulos/puntos/modulo.mjs conecta cada puerto con su adaptador.
 *
 * @typedef {import('../../../comun/puertos.mjs').Transaccion} Transaccion
 * @typedef {import('../../../comun/puertos.mjs').Notificar} Notificar
 * @typedef {import('../../../comun/puertos.mjs').Auditar} Auditar
 * @typedef {import('../../../comun/puertos.mjs').Actor} Actor
 * @typedef {import('../../../comun/puertos.mjs').Registrar} Registrar
 * @typedef {import('../../../comun/puertos.mjs').Parametros} Parametros
 *
 * @typedef {object} Personas  contrato de Accesos
 * @property {(id: number, tx: unknown) => Promise<{id: number, nombre: string}|undefined>} bloquear
 *   reserva a la persona hasta el final de la transacción: dos operaciones suyas no se cruzan
 *
 * @typedef {ReturnType<typeof import('../repositorios/movimientos-pg.mjs').crearMovimientosPg>} Movimientos
 * @typedef {ReturnType<typeof import('../repositorios/temporadas-pg.mjs').crearTemporadasPg>} RepositorioTemporadas
 * @typedef {ReturnType<typeof import('../repositorios/logros-pg.mjs').crearLogrosPg>} RepositorioLogros
 * @typedef {ReturnType<typeof import('../repositorios/premios-pg.mjs').crearPremiosPg>} RepositorioPremios
 */
export {};
