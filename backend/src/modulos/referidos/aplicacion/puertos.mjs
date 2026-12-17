/**
 * Puertos del módulo: lo que los casos de uso piden al exterior. No saben si detrás hay PostgreSQL, la
 * API de la Cooperativa o una prueba en memoria; src/modulos/referidos/modulo.mjs conecta cada puerto
 * con su adaptador. `tx` es la transacción en curso: se recibe y se pasa, nunca se usa por dentro.
 *
 * @typedef {import('../../../comun/puertos.mjs').Transaccion} Transaccion
 * @typedef {import('../../../comun/puertos.mjs').Notificar} Notificar
 * @typedef {import('../../../comun/puertos.mjs').Auditar} Auditar
 * @typedef {import('../../../comun/puertos.mjs').Registrar} Registrar
 * @typedef {import('../../../comun/puertos.mjs').Actor} Actor
 * @typedef {import('../../../comun/puertos.mjs').Parametros} Parametros
 *
 * @typedef {ReturnType<typeof import('../../accesos/repositorios/personas-pg.mjs').crearPersonasPg>} Personas  contrato de Accesos
 * @typedef {(abono: { referidoId: number, socio: object, invitado: object, fecha: string, campaniaId: number|null }, tx: unknown) => Promise<unknown>} AcreditarReferido
 *   contrato de Puntos: acredita a ambas partes una sola vez
 *
 * @typedef {{ disponible: boolean, cliente?: { activa: boolean, titularConfirmado?: boolean } | null }} RespuestaClientes
 * @typedef {object} BaseClientes  si una persona es cliente de la Cooperativa
 * @property {(persona: { cedula?: string, correo?: string, celular?: string }) => Promise<RespuestaClientes>} buscar
 * @property {(personas: object[]) => Promise<RespuestaClientes[]>} buscarLote
 * @typedef {{ consultar: (cuenta: { cuentaClave: string, tipoCuenta: string }, ahora: Date) => Promise<object> }} FuenteCuentas
 *   registro de cuentas de la Cooperativa (RNF-24)
 * @typedef {object} Cooperativa  formulario virtual de apertura
 * @property {() => Promise<object>} catalogo
 * @property {(datos: object) => Promise<object>} solicitarCuenta
 * @property {(id: string) => Promise<object>} consultarSolicitud
 * @property {() => Promise<boolean>} disponible
 *
 * @typedef {(correo: { to: string, subject: string, text: string }, extra?: object, tx?: unknown) => Promise<unknown>} GuardarCorreo
 *   deja el correo en la cola, en la misma transacción
 *
 * @typedef {ReturnType<typeof import('../repositorios/referidos-pg.mjs').crearReferidosPg>} RepositorioReferidos
 * @typedef {ReturnType<typeof import('../repositorios/validaciones-pg.mjs').crearValidacionesPg>} RepositorioValidaciones
 * @typedef {ReturnType<typeof import('../repositorios/campanias-pg.mjs').crearCampaniasPg>} RepositorioCampanias
 */
export {};
