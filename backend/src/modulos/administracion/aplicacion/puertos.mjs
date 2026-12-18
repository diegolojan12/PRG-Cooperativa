/**
 * Puertos del módulo: lo que los casos de uso piden al exterior; modulo.mjs los conecta con sus adaptadores.
 *
 * @typedef {import('../../../comun/puertos.mjs').Transaccion} Transaccion
 * @typedef {import('../../../comun/puertos.mjs').Notificar} Notificar
 * @typedef {import('../../../comun/puertos.mjs').Registrar} Registrar
 * @typedef {import('../../../comun/puertos.mjs').Parametros} Parametros
 *
 * @typedef {(usuarioId: number) => Promise<{ acumulado: number }>} Saldo  contrato de Puntos
 * @typedef {{ conModulo: (modulo: string, quienes: string) => Promise<number[]>,
 *   resumen: () => Promise<{ registrados: number, sociosActivos: number }>,
 *   conActividad: (desde: string, hasta: string) => Promise<number> }} Personas  contrato de Accesos
 * @typedef {{ puntos: object, referidos: object, aprendizaje: object, comunidad: object, personas: Personas }} Fuentes
 *   cifras que cada módulo entrega por su contrato de reportes
 *
 * @typedef {ReturnType<typeof import('../repositorios/bitacora-pg.mjs').crearBitacoraPg>} RepositorioBitacora
 * @typedef {ReturnType<typeof import('../repositorios/configuracion-pg.mjs').crearConfiguracionPg>} RepositorioConfiguracion
 * @typedef {ReturnType<typeof import('../repositorios/asesoria-pg.mjs').crearAsesoriaPg>} RepositorioAsesoria
 */
export {};
