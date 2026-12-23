import { randomInt } from 'node:crypto';
import { errorDeDominio } from '../../../comun/dominio/errores.mjs';

export class CodigoReferido {
  constructor(codigo) {
    if (typeof codigo !== 'string' || !/^[A-Z0-9]{8}$/.test(codigo))
      throw errorDeDominio(
        'El código de referido debe tener 8 letras o números.',
        400,
        {
          codigoReferido: 'Escribe el código completo o déjalo vacío.',
        },
      );
    this.codigo = codigo;
  }
  static generar() {
    const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    return new CodigoReferido(
      Array.from({ length: 8 }, () => letras[randomInt(letras.length)]).join(
        '',
      ),
    );
  }
  enlace(origen) {
    const url = new URL('/registro', origen);
    url.searchParams.set('ref', this.codigo);
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.href.length > 300
    )
      throw errorDeDominio(
        'La URL oficial de invitación no está configurada correctamente.',
        503,
      );
    return url.href;
  }
}

/**
 * Ciclo de vida del referido (nueva lógica acordada con la Cooperativa, 2026-12):
 *   INICIAL      la persona fue registrada en SUMA (por el socio o con su código).
 *   EN_REVISION  ya tiene perfil en SUMA; debe abrir su cuenta en una agencia (en persona) y se espera que aparezca en la base.
 *   EXITOSO      la cuenta ya existe y está activa en la base de clientes de la Cooperativa.
 *   RECHAZADO    ya era cliente, la Cooperativa no aprobó la cuenta, venció el plazo u otra regla.
 * Un referido nunca puede tener cuenta en la Cooperativa al momento de ser referido.
 */
export const ESTADOS_REFERIDO = Object.freeze({
  INICIAL: 'INICIAL',
  EN_REVISION: 'EN_REVISION',
  EXITOSO: 'EXITOSO',
  RECHAZADO: 'RECHAZADO',
});
/** Estados que aún pueden avanzar (se reevalúan automáticamente). @type {readonly string[]} */
export const ESTADOS_ABIERTOS = Object.freeze([ESTADOS_REFERIDO.INICIAL, ESTADOS_REFERIDO.EN_REVISION]);

export class Referido {
  static estados = Object.freeze(Object.values(ESTADOS_REFERIDO));
  /** @type {number} */ id;
  /** @type {string} */ nombre;
  /** @type {string} */ estado;
  /** @type {string|null} */ causa;
  /** @type {string|null} */ tipoCausa;
  /** @type {number|null} */ usuarioId;
  /** @type {string} */ creadoEn;
  /** @type {string|null} */ linkEnviadoEn;
  /** @type {string|null} */ fechaDecision;
  constructor(fila) {
    Object.assign(this, fila);
  }
  static abierto(estado) {
    return ESTADOS_ABIERTOS.includes(estado);
  }
  get nombreDePila() {
    return this.nombre.trim().split(/\s+/)[0];
  }
  /** Solo se editan los referidos Iniciales que el socio cargó y que aún no tienen cuenta en SUMA (HU-011). */
  get editablePorSocio() {
    return this.estado === ESTADOS_REFERIDO.INICIAL && !this.usuarioId;
  }
  /**
   * Seguimiento por etapas, como el de un pedido: cada etapa indica si está hecha,
   * en curso o pendiente, y la fecha en que se alcanzó.
   */
  progreso() {
    const rechazado = this.estado === ESTADOS_REFERIDO.RECHAZADO;
    const exitoso = this.estado === ESTADOS_REFERIDO.EXITOSO;
    // Un Exitoso siempre pasó por la revisión (los anteriores a esta lógica no tienen fecha de enlace).
    const enRevision = !!this.linkEnviadoEn || exitoso;
    const final = exitoso || rechazado;
    const etapa = (clave, titulo, hecha, enCurso, fecha) => ({
      clave,
      titulo,
      estado: hecha ? 'HECHA' : enCurso ? 'EN_CURSO' : 'PENDIENTE',
      fecha: hecha || enCurso ? (fecha ?? null) : null,
    });
    return [
      etapa('INICIAL', 'Referido inicial', true, false, this.creadoEn),
      etapa(
        'EN_REVISION',
        'Cuenta en revisión',
        enRevision && final,
        enRevision && !final,
        this.linkEnviadoEn,
      ),
      rechazado
        ? etapa('RECHAZADO', 'Referido rechazado', true, false, this.fechaDecision)
        : etapa('EXITOSO', 'Referido exitoso', exitoso, false, this.fechaDecision),
    ];
  }
  /**
   * RF-39-1 / HU-020: nombre de pila, fecha, estado, etapas y la causa genérica del estado,
   * sin datos personales.
   */
  consultaSocio() {
    const exitoso = this.estado === ESTADOS_REFERIDO.EXITOSO;
    return {
      id: this.id,
      nombre: this.nombreDePila,
      creadoEn: this.creadoEn,
      estado: this.estado,
      causa: exitoso ? null : (this.causa ?? null),
      tipoCausa: exitoso ? null : (this.tipoCausa ?? null),
      editable: false, // el socio ya no edita ni da de baja: solo administración
      linkEnviadoEn: this.linkEnviadoEn ?? null,
      fechaDecision: this.fechaDecision ?? null,
      progreso: this.progreso(),
    };
  }
  /**
   * Lo que ve la persona referida sobre su propia invitación: quién la invitó (nombre de pila),
   * en qué etapa va y la causa genérica. No expone datos del socio ni reglas internas.
   */
  consultaInvitado(nombreSocio) {
    const exitoso = this.estado === ESTADOS_REFERIDO.EXITOSO;
    return {
      socio: new Referido({ nombre: nombreSocio || 'un socio' }).nombreDePila,
      estado: this.estado,
      causa: exitoso ? null : (this.causa ?? null),
      progreso: this.progreso(),
    };
  }
  /** Vista de administración: todos los campos más etapas y si se puede editar. */
  consultaAdmin() {
    return { ...this, editable: this.editablePorSocio, progreso: this.progreso() };
  }
}
