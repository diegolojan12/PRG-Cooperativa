import { hoyEcuador } from '../../../comun/dominio/calendario.mjs';
import { CuentaCooperativa } from '../../accesos/dominio/acceso.mjs';
import { ESTADOS_ABIERTOS, ESTADOS_REFERIDO } from './referidos.mjs';

/**
 * Validación automática de cuentas y referidos (revisión de auditoría 2026-11-26).
 * RF-05-4, RF-11-4, RF-50, RF-50-2 · HU-015, HU-016, HU-021.
 *
 * Solo reglas: no consulta la base ni la fuente institucional. La orquestación transaccional
 * vive en ../aplicacion/validacion.mjs (ValidacionAutomatica).
 */

/** Versión de la regla que queda en la bitácora con cada intento (RF-42-1). */
export const REGLA_VALIDACION = 'v1 · cuenta, tipo, condición habilitada y titular por correo confirmado';
/** Versión de la regla de referidos (API de la Cooperativa por cédula). */
export const REGLA_REFERIDO = 'v5 · API de la Cooperativa por cédula y fecha de nacimiento: nunca fue cliente (ni con cuenta inactiva) → enlace → primera cuenta activa';

/**
 * REQUISITO: falta un dato que debe completar la persona (se reevalúa cuando lo completa).
 * TECNICA: la fuente no respondió o no está vigente (se reintenta automáticamente).
 * INCUMPLIMIENTO: la fuente vigente confirmó que no cumple (estado Rechazado).
 */
export const TIPO_CAUSA = Object.freeze({
  REQUISITO: 'REQUISITO',
  TECNICA: 'TECNICA',
  INCUMPLIMIENTO: 'INCUMPLIMIENTO',
});

export class ResultadoValidacion {
  /**
   * @param {string} estado
   * @param {string|null} [tipoCausa]
   * @param {string|null} [causa]
   */
  constructor(estado, tipoCausa = null, causa = null) {
    this.estado = estado;
    this.tipoCausa = tipoCausa;
    this.causa = causa;
    Object.freeze(this);
  }
  static aprobado() {
    return new ResultadoValidacion('APROBADO');
  }
  static pendiente(tipoCausa, causa) {
    return new ResultadoValidacion('PENDIENTE', tipoCausa, causa);
  }
  static rechazado(causa) {
    return new ResultadoValidacion('RECHAZADO', TIPO_CAUSA.INCUMPLIMIENTO, causa);
  }
  /**
   * Estado de referido distinto de Aprobado/Pendiente (Inicial, En revisión, Exitoso).
   * @param {string} estado
   * @param {string|null} [tipoCausa]
   * @param {string|null} [causa]
   */
  static referido(estado, tipoCausa = null, causa = null) {
    return new ResultadoValidacion(estado, tipoCausa, causa);
  }
  get esFinal() {
    return ['APROBADO', 'RECHAZADO', ESTADOS_REFERIDO.EXITOSO].includes(this.estado);
  }
  get reintentar() {
    return this.tipoCausa === TIPO_CAUSA.TECNICA;
  }
}

/**
 * RF-50-1: compara tipo, número, condición habilitada y titular contra la fuente vigente.
 * El titular se reconoce porque el correo registrado en la Cooperativa coincide con el correo
 * de SUMA ya confirmado (RF-02). Nunca se acepta como evidencia un dato declarado sin confirmar
 * ni la coincidencia de nombres.
 */
export class ReglaCuentaInstitucional {
  /**
   * @param {{ activo: boolean, correoVerificado: boolean, correoClave: string, tipoCuenta: string }} solicitud
   * @param {{ disponible: boolean, vigente?: boolean, causa?: string, registro?: any }|null} consulta respuesta de FuenteInstitucional
   */
  static evaluar(solicitud, consulta) {
    if (!solicitud.activo) return ResultadoValidacion.rechazado('La cuenta de SUMA está dada de baja.');
    if (!solicitud.correoVerificado)
      return ResultadoValidacion.pendiente(
        TIPO_CAUSA.REQUISITO,
        'Confirma tu correo para validar que eres el titular de la cuenta.',
      );
    if (!consulta?.disponible)
      return ResultadoValidacion.pendiente(
        TIPO_CAUSA.TECNICA,
        consulta?.causa || 'La base institucional no respondió. Reintentaremos automáticamente.',
      );
    if (!consulta.vigente)
      return ResultadoValidacion.pendiente(
        TIPO_CAUSA.TECNICA,
        consulta.causa || 'La información institucional no está vigente. Reintentaremos automáticamente.',
      );
    const registro = consulta.registro;
    if (!registro) return ResultadoValidacion.rechazado('La cuenta no existe en la Cooperativa.');
    if (registro.tipoCuenta !== solicitud.tipoCuenta)
      return ResultadoValidacion.rechazado('El tipo de cuenta no coincide con el registrado en la Cooperativa.');
    if (!registro.correoIndice || registro.correoIndice !== solicitud.correoClave)
      return ResultadoValidacion.rechazado('La cuenta pertenece a otro titular.');
    if (!registro.habilitada) return ResultadoValidacion.rechazado('La cuenta no está habilitada en la Cooperativa.');
    return ResultadoValidacion.aprobado();
  }
}

/**
 * Nueva lógica de referidos: la persona referida NO puede ser cliente de la Cooperativa.
 * Se consulta la API de la Cooperativa por cédula:
 *  - si ya era cliente antes de ser referida, aunque hoy su cuenta esté inactiva, no se puede referir
 *    (Rechazado): reactivar una cuenta no es captar a una persona nueva;
 *  - si no lo es, se le envía el correo de apertura y queda En revisión de cuenta;
 *  - cuando su cédula aparece con la cuenta activa y la fecha de nacimiento coincide, es Exitoso;
 *  - si aparece con la cuenta inactiva o vence el plazo, queda Rechazado.
 */
export class ReglaReferido {
  /**
   * @param {{ persona?: any, socio?: any, consulta: any, estadoActual: string, linkEnviadoEn: string|null, referidoEn?: string|null,
   *   plazoVencido?: boolean, plazoDias?: number }} datos
   *   persona:        usuario de SUMA de la persona (o null si aún no se registra)
   *   socio         : socio referidor
   *   consulta      : respuesta de BaseClientes.buscar
   *   estadoActual  : estado guardado del referido (para conservarlo ante fallas técnicas)
   *   linkEnviadoEn : fecha en que se envió el correo de apertura (o null)
   *   referidoEn    : fecha en que la persona fue referida
   *   plazoVencido  : true si pasó el plazo para abrir la cuenta
   *   plazoDias     : días de plazo (para el mensaje)
   */
  static evaluar({ persona, socio, consulta, estadoActual, linkEnviadoEn, referidoEn = null, plazoVencido = false, plazoDias = 30 }) {
    const { INICIAL, EN_REVISION, EXITOSO } = ESTADOS_REFERIDO;
    if (!socio?.activo || !CuentaCooperativa.estaAprobada(socio.cuentaEstado))
      return ResultadoValidacion.rechazado('El socio referidor ya no está habilitado.');
    if (persona && persona.id === socio.id) return ResultadoValidacion.rechazado('No se permite referirse a uno mismo.');
    if (persona && !persona.activo) return ResultadoValidacion.rechazado('La persona dio de baja su cuenta.');
    if (!consulta?.disponible)
      return ResultadoValidacion.referido(
        ESTADOS_ABIERTOS.includes(estadoActual) ? estadoActual : INICIAL,
        TIPO_CAUSA.TECNICA,
        consulta?.causa || 'La base de clientes de la Cooperativa no respondió. Reintentaremos automáticamente.',
      );
    const cliente = consulta.cliente;
    // Una cuenta abierta antes de la invitación tampoco cuenta, aunque la cédula se corrija después
    // o aunque hoy esté inactiva y la persona abra o reactive otra.
    const desde = cliente?.clienteDesde ?? cliente?.abiertaEn;
    const yaEraCliente = !!desde && !!referidoEn && desde < hoyEcuador(new Date(referidoEn));
    if (cliente && (!linkEnviadoEn || yaEraCliente))
      return ResultadoValidacion.rechazado('Ya tiene o tuvo una cuenta en la Cooperativa; solo se refiere a personas nuevas.');
    if (cliente && cliente.titularConfirmado !== false)
      return cliente.activa
        ? ResultadoValidacion.referido(EXITOSO)
        : ResultadoValidacion.rechazado('La Cooperativa no aprobó la apertura de la cuenta.');
    if (!persona)
      return ResultadoValidacion.referido(INICIAL, TIPO_CAUSA.REQUISITO, 'La persona aún no crea su cuenta en SUMA.');
    if (plazoVencido)
      return ResultadoValidacion.rechazado('No abrió su cuenta en la Cooperativa dentro del plazo de ' + plazoDias + ' días.');
    if (cliente)
      return ResultadoValidacion.referido(
        EN_REVISION,
        TIPO_CAUSA.REQUISITO,
        'Falta confirmar sus datos: la cédula y la fecha de nacimiento de SUMA deben ser las de su cuenta.',
      );
    return ResultadoValidacion.referido(
      EN_REVISION,
      TIPO_CAUSA.REQUISITO,
      'Debe abrir su cuenta en una agencia de la Cooperativa; esperamos su confirmación.',
    );
  }
}
