import { randomInt } from 'node:crypto';
import { errorDeDominio } from './acceso.mjs';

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

export class Referido {
  static estados = Object.freeze(['PENDIENTE', 'APROBADO', 'RECHAZADO']);
  constructor(fila) {
    Object.assign(this, fila);
  }
  get nombreDePila() {
    return this.nombre.trim().split(/\s+/)[0];
  }
  /** Solo se editan los referidos Pendientes que el socio cargó y que aún no tienen cuenta (HU-011). */
  get editablePorSocio() {
    return this.estado === 'PENDIENTE' && !this.usuarioId;
  }
  /**
   * RF-39-1 / HU-020: nombre de pila, fecha, estado y la causa genérica de la validación
   * automática (requisito pendiente, reintento técnico o incumplimiento), sin datos personales.
   */
  consultaSocio() {
    return {
      id: this.id,
      nombre: this.nombreDePila,
      creadoEn: this.creadoEn,
      estado: this.estado,
      causa: this.estado === 'APROBADO' ? null : (this.causa ?? null),
      tipoCausa: this.estado === 'APROBADO' ? null : (this.tipoCausa ?? null),
      editable: this.editablePorSocio,
    };
  }
}
