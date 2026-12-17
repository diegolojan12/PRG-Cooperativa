/**
 * Puertos del módulo: lo que los casos de uso piden al exterior; modulo.mjs los conecta con sus adaptadores.
 *
 * @typedef {import('../../../comun/puertos.mjs').Transaccion} Transaccion
 * @typedef {import('../../../comun/puertos.mjs').Notificar} Notificar
 * @typedef {import('../../../comun/puertos.mjs').Registrar} Registrar
 * @typedef {import('../../../comun/puertos.mjs').Parametros} Parametros
 *
 * @typedef {object} Almacenamiento  contenido de los archivos: disco hoy, un servicio externo mañana
 * @property {(datos: Buffer, extension: string) => Promise<string>} guardar  devuelve la clave del archivo
 * @property {(clave: string) => Promise<Buffer>} leer
 * @typedef {object} Bandeja  correos guardados que entrega el worker
 * @property {() => Promise<{ causa?: string, atrasados: number, fallidosHoy: number, reenviables: number }>} estado
 * @property {(tx: unknown) => Promise<number>} reprocesar
 * @typedef {{ conModulo: (modulo: string, quienes: string) => Promise<number[]> }} Personas  contrato de Accesos
 * @typedef {{ total: (usuarioId: number|null) => Promise<number>, saldo: (usuarioId: number) => Promise<object> }} Puntos  contrato de Puntos
 * @typedef {{ resumen: (mes: string, socioId: number|null) => Promise<{ total: number, mes: number, estados: object }> }} Referidos  contrato de Referidos
 *
 * @typedef {ReturnType<typeof import('../repositorios/archivos-pg.mjs').crearArchivosPg>} RepositorioArchivos
 * @typedef {ReturnType<typeof import('../repositorios/notificaciones-pg.mjs').crearNotificacionesPg>} RepositorioNotificaciones
 */
export {};
