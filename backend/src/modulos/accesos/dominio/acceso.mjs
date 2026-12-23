import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import { errorDeDominio } from '../../../comun/dominio/errores.mjs';

export const INTERFACES = Object.freeze(['COMUNIDAD', 'ADMINISTRACION']);

const comoLista = (valor) =>
  Array.isArray(valor) ? valor : JSON.parse(valor || '[]');

/**
 * Rol del sistema (HU-001). Se construye siempre desde la fila de la tabla "Rol":
 * el código ya no conoce una lista cerrada de roles, de modo que se pueden crear
 * roles nuevos sin modificar la autorización.
 *
 * - alcanceGlobal: ve y gestiona los datos de todos los socios (rol administrador).
 * - interfaz: experiencia que recibe al entrar (COMUNIDAD = red social, ADMINISTRACION = panel).
 * - disponibles: módulos que se le pueden otorgar. obligatorios: módulos que no puede perder.
 */
export class Rol {
  constructor(fila) {
    this.clave = fila.clave;
    this.nombre = fila.nombre;
    this.descripcion = fila.descripcion ?? '';
    this.sistema = Boolean(fila.sistema);
    this.requiereSegundoFactor = Boolean(fila.requiereSegundoFactor);
    this.alcanceGlobal = Boolean(fila.alcanceGlobal);
    this.interfaz = fila.interfaz;
    /** @type {string[]} */
    this.disponibles = comoLista(fila.disponibles);
    /** @type {string[]} */
    this.obligatorios = comoLista(fila.obligatorios);
  }

  /** Valida los datos de un rol nuevo; nunca puede ser de alcance global (no escala privilegios). */
  static crear({ clave, nombre, descripcion, interfaz, requiereSegundoFactor }, catalogo) {
    if (typeof clave !== 'string' || !/^[A-Z][A-Z0-9_]{2,29}$/.test(clave))
      throw errorDeDominio('La clave del rol no es válida.', 400, {
        clave: 'Usa de 3 a 30 caracteres: mayúsculas, números y guion bajo. Ejemplo: ASESOR_COMERCIAL.',
      });
    if (typeof nombre !== 'string' || nombre.length < 3 || nombre.length > 60)
      throw errorDeDominio('El nombre del rol no es válido.', 400, {
        nombre: 'Escribe entre 3 y 60 caracteres. Ejemplo: Asesor comercial.',
      });
    if (!INTERFACES.includes(interfaz))
      throw errorDeDominio('Elige la experiencia del rol.', 400, {
        interfaz: 'Elige Comunidad (red social) o Administración (panel).',
      });
    return new Rol({
      clave,
      nombre,
      descripcion: descripcion ?? '',
      sistema: false,
      requiereSegundoFactor: requiereSegundoFactor === true,
      alcanceGlobal: false,
      interfaz,
      disponibles: catalogo.filter((m) => m.ambito === 'COMUN').map((m) => m.id),
      obligatorios: ['panel', 'ayuda'].filter((m) => catalogo.some((c) => c.id === m)),
    });
  }

  /** HU-001: valida y normaliza la lista de módulos que se quiere asignar al rol. */
  validarPermisos(modulos, catalogo) {
    if (!Array.isArray(modulos) || modulos.some((m) => typeof m !== 'string'))
      throw errorDeDominio('Permisos no válidos.');
    const existentes = new Set(catalogo.map((m) => m.id));
    if (modulos.some((m) => !existentes.has(m)))
      throw errorDeDominio('Permisos no válidos.');
    if (modulos.some((m) => !this.disponibles.includes(m)))
      throw errorDeDominio('Ese módulo no está disponible para este rol.');
    if (!this.obligatorios.every((m) => modulos.includes(m)))
      throw errorDeDominio(`El rol debe conservar: ${this.obligatorios.join(', ')}.`);
    return [...new Set(modulos)];
  }

  asignarA(usuario) {
    usuario.rol = this.clave;
  }
}

/** Módulo funcional del catálogo (HU-002). ambito ADMIN = solo roles de alcance global. */
export class Modulo {
  constructor({ id, etiqueta, grupo, icono, ambito, disponible }) {
    this.id = id;
    this.etiqueta = etiqueta;
    this.grupo = grupo;
    this.icono = icono;
    this.ambito = ambito;
    this.disponible = Boolean(disponible);
  }
  get esDeAdministracion() {
    return this.ambito === 'ADMIN';
  }
}

/** Sesión autenticada con cierre por 15 minutos de inactividad (HU-003, RF-04-3). */
export class Sesion {
  static INACTIVIDAD_MS = 15 * 60_000;
  /** Instante en que vencerá una sesión cuya última acción ocurre en `ahora`. */
  static vencimiento(ahora = Date.now()) {
    return new Date(ahora + Sesion.INACTIVIDAD_MS).toISOString();
  }
  constructor(huella, usuarioId, expira) {
    this.huella = huella;
    this.usuarioId = usuarioId;
    this.expira = expira;
  }
  estaVigente(ahora = new Date()) {
    return new Date(this.expira) > ahora;
  }
}

export class Usuario {
  constructor({
    id,
    nombre,
    correo,
    rol,
    activo,
    celular,
    creadoEn,
    cuentaEstado,
    provincia,
    perfilPublico,
    vinculo,
    nombreCertificado,
  }) {
    const cuentaVerificada = CuentaCooperativa.estaAprobada(cuentaEstado);
    this.id = id;
    this.nombre = nombre;
    this.correo = correo;
    this.rol = rol;
    this.activo = Boolean(activo);
    this.celular = celular;
    this.creadoEn = creadoEn;
    this.provincia = provincia ?? null;
    this.nombreCertificado = nombreCertificado ?? null;
    // HU-056 / RF-46-1: Privado por defecto.
    this.perfilPublico = Boolean(perfilPublico);
    this.cuentaVerificada = cuentaVerificada;
    this.cuentaEstado = cuentaVerificada
      ? 'APROBADO'
      : cuentaEstado === 'RECHAZADA'
        ? 'RECHAZADO'
        : (cuentaEstado ?? null);
    // Socio (con certificados de aportación) o cliente de la Cooperativa; null sin cuenta verificada.
    this.vinculo = cuentaVerificada ? (vinculo ?? null) : null;
  }
}

export class CodigoVerificacion {
  static huella(valor) {
    return createHash('sha256').update(valor).digest('hex');
  }
  static segundoFactor() {
    return String(randomInt(1_000_000)).padStart(6, '0');
  }
  static token() {
    return randomBytes(32).toString('hex');
  }
  constructor(huella, expira, usado = false) {
    this.huella = huella;
    this.expira = expira;
    this.usado = usado;
  }
  esValido(valor, ahora = new Date(), firmar = CodigoVerificacion.huella) {
    const esperado = Buffer.from(this.huella, 'hex');
    const recibido = Buffer.from(firmar(valor), 'hex');
    return (
      !this.usado &&
      new Date(this.expira) > ahora &&
      esperado.length === recibido.length &&
      timingSafeEqual(esperado, recibido)
    );
  }
}

export class CuentaCooperativa {
  constructor(numeroCuenta, tipoCuenta, estado = 'PENDIENTE') {
    if (
      typeof numeroCuenta !== 'string' ||
      !/^\d{10}$/.test(numeroCuenta) ||
      !['ahorros', 'corriente'].includes(tipoCuenta)
    )
      throw errorDeDominio('Revisa los datos de la cuenta.', 400, {
        cuenta: 'Elige el tipo de cuenta e ingresa exactamente 10 dígitos.',
      });
    this.numeroCuenta = numeroCuenta;
    this.tipoCuenta = tipoCuenta;
    this.estado = estado;
  }
  static estaAprobada(estado) {
    return estado === 'APROBADA' || estado === 'APROBADO';
  }
  numeroEnmascarado() {
    return '******' + this.numeroCuenta.slice(-4);
  }
}
export class AvisoPrivacidad {
  static vigente() {
    const {
      SUMA_AVISO_VERSION: version,
      SUMA_TERMINOS: terminos,
      SUMA_PRIVACIDAD: privacidad,
    } = process.env;
    if (
      version &&
      /^\d+(?:\.\d+)*$/.test(version) &&
      terminos?.trim() &&
      privacidad?.trim()
    )
      return new AvisoPrivacidad(version, terminos.trim(), privacidad.trim());
    if (
      process.env.NODE_ENV !== 'production' &&
      !version &&
      !terminos &&
      !privacidad
    )
      return new AvisoPrivacidad(
        '0.1',
        'Entorno académico de prueba. Usa datos ficticios.',
        'SUMA guarda los datos de prueba para gestionar el acceso y la vinculación de cuentas.',
      );
    throw errorDeDominio(
      'El registro está pendiente de publicar los términos y el aviso de privacidad.',
      503,
    );
  }
  constructor(version, terminos, privacidad) {
    this.version = version;
    this.terminos = terminos;
    this.privacidad = privacidad;
  }
}

export class AceptacionTerminos {
  constructor(aviso, aceptado, version, fecha) {
    if (aceptado !== true || version !== aviso.version)
      throw errorDeDominio(
        'Revisa y acepta los términos y el aviso vigente.',
        400,
        {
          aceptaTerminos:
            'Abre los textos vigentes y marca la casilla de aceptación.',
        },
      );
    this.version = version;
    this.fecha = fecha;
  }
}

/** Datos de la persona que puede recibir el navegador. */
export const publicUser = (fila) => new Usuario(fila);
