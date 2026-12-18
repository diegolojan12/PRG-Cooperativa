/**
 * Puertos del módulo: lo que los casos de uso piden al exterior; modulo.mjs los conecta con sus adaptadores.
 *
 * @typedef {import('../../../comun/puertos.mjs').Transaccion} Transaccion
 * @typedef {import('../../../comun/puertos.mjs').Notificar} Notificar
 * @typedef {import('../../../comun/puertos.mjs').Registrar} Registrar
 * @typedef {import('../../../comun/puertos.mjs').Parametros} Parametros
 *
 * @typedef {{ guardarCorreo: (mensaje: object, opciones: object, tx?: unknown) => Promise<unknown>, exigirCorreoDisponible: () => void,
 *   devExpose: () => boolean, claveCorreo: (correo: string) => string, correoTransaccional: { disponible: boolean } }} Correo
 * @typedef {{ cifrar: (campo: string, valor: string | null) => string | null, correoIndice: (v: string) => string | null,
 *   cuentaIndice: (v?: string) => string | null, cedulaIndice: (v: string) => string | null, celularIndice: (v: string) => string | null }} Cifrado
 *   datos personales cifrados y sus huellas para buscar
 * @typedef {ReturnType<typeof import('../repositorios/personas-pg.mjs').crearPersonasPg>} Personas
 * @typedef {{ solicitar: Function, alCambiarUsuario: Function, ultimaDe: Function, aplicarConsulta: Function, pendienteDe: Function,
 *   validarCuenta: Function, pendientes: Function, turnos: { proximo: () => Date } }} Validacion  contrato de Referidos (RF-05, RF-50)
 * @typedef {{ exigirNoCliente: Function, asociarAlRegistrarse: Function, enviarEnlaceApertura: Function }} Invitaciones  contrato de Referidos
 * @typedef {{ buscar: (persona: object) => Promise<{ disponible: boolean, cliente?: boolean }> }} BaseClientes  consulta a la Cooperativa
 *
 * @typedef {ReturnType<typeof import('../repositorios/cuentas-pg.mjs').crearCuentasPg>} RepositorioCuentas
 * @typedef {ReturnType<typeof import('../repositorios/sesiones-pg.mjs').crearSesionesPg>} RepositorioSesiones
 * @typedef {ReturnType<typeof import('../repositorios/roles-pg.mjs').crearRolesPg>} RepositorioRoles
 * @typedef {ReturnType<typeof import('../repositorios/aviso-pg.mjs').crearAvisoPg>} RepositorioAviso
 * @typedef {ReturnType<typeof import('../repositorios/recuperacion-pg.mjs').crearRecuperacionPg>} RepositorioRecuperacion
 * @typedef {ReturnType<typeof import('../repositorios/confirmaciones-pg.mjs').crearConfirmacionesPg>} RepositorioConfirmaciones
 */
export {};
