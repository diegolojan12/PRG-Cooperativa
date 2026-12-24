/**
 * Puertos del módulo: lo que los casos de uso piden al exterior. No saben si detrás hay PostgreSQL,
 * otra base o una prueba en memoria; `modulo.mjs` conecta cada puerto con su adaptador.
 */
import type { Actor, Lectura, Pagina, Tx } from '../../../comun/puertos.mjs';

export type { Actor, Notificar, Parametros, Registrar, Transaccion } from '../../../comun/puertos.mjs';

/* ---------- Correo, cifrado y contratos de otros módulos ---------- */
export interface Correo {
  guardarCorreo(mensaje: object, opciones: object, tx?: Tx): Promise<unknown>;
  exigirCorreoDisponible(): void;
  devExpose(): boolean;
  claveCorreo(correo: string): string;
  correoTransaccional: { disponible: boolean };
}
/** Datos personales cifrados y sus huellas para buscar. */
export interface Cifrado {
  cifrar(campo: string, valor: string | null): string | null;
  correoIndice(valor: string): string | null;
  cuentaIndice(valor?: string): string | null;
  cedulaIndice(valor: string): string | null;
  celularIndice(valor: string): string | null;
}

export type Vinculo = 'SOCIO' | 'CLIENTE';
/** Consulta a la Cooperativa. */
export interface BaseClientes {
  buscar(persona: object): Promise<RespuestaClientes>;
}
export interface RespuestaClientes {
  disponible: boolean;
  cliente?: { activa: boolean; titularConfirmado?: boolean; vinculo?: Vinculo | null } | null;
}
export interface EstadoValidacion {
  tipoCausa: string | null;
  causa: string | null;
  intentos: number;
  ultimoIntento: string | null;
  siguienteReintento: string | null;
}
export interface ResultadoValidacion {
  estado: string;
  causa: string | null;
  tipoCausa?: string | null;
}
/** Contrato de Referidos: valida la cuenta con la Cooperativa (RF-05, RF-50). */
export interface Validacion {
  /** Devuelve el id de la solicitud. */
  solicitar(usuarioId: number, tipoCuenta: string, tx: Tx): Promise<number>;
  alCambiarUsuario(usuarioId: number): Promise<void>;
  ultimaDe(usuarioId: number): Promise<(EstadoValidacion & { estado: string }) | undefined>;
  aplicarConsulta(usuarioId: number, ahora: Date, consulta: RespuestaClientes): Promise<void>;
  pendienteDe(usuarioId: number): Promise<number | undefined>;
  validarCuenta(validacionId: number): Promise<ResultadoValidacion | null>;
  pendientes(limite: number, salto: number):
    Promise<Pagina<EstadoValidacion & { usuarioId: number; nombre: string; tipoCuenta: string; creadoEn: string }> & { fuente: object | null }>;
  turnos: { proximo(): Date };
}
/** Contrato de Referidos. */
export interface Invitaciones {
  exigirNoCliente(persona: object, campo: string, mensaje: string): Promise<void>;
  asociarAlRegistrarse(actor: Actor, invitado: { socio: Usuario; persona: object; provincia: string | null }, tx: Tx): Promise<unknown>;
}

/* ---------- Cuentas de SUMA ---------- */
/** Todo lo que se guarda de una persona. Los datos personales se leen descifrados; los `indice` son huellas para buscar. */
export interface Usuario {
  id: number;
  nombre: string;
  nombreCertificado: string | null;
  correo: string;
  correoVerificado: boolean;
  celular: string | null;
  provincia: string | null;
  rol: string;
  activo: boolean;
  passwordHash: string | null;
  intentosFallidos: number;
  bloqueadoHasta: string | null;
  cedula: string | null;
  fechaNacimiento: string | null;
  cedulaEn: string | null;
  identidadDia: string | null;
  identidadIntentos: number;
  cuenta: string | null;
  tipoCuenta: string | null;
  cuentaEstado: string | null;
  cuentaCausa: string | null;
  vinculo: Vinculo | null;
  codigoReferido: string | null;
  perfilPublico: boolean;
  creadoEn: Date | string;
}
/** Los datos personales llegan ya cifrados. */
export interface NuevoUsuario {
  nombre: string;
  correo: string | null;
  correoIndice: string | null;
  celular: string | null;
  celularIndice: string | null;
  passwordHash: string;
  provincia: string | null;
  cuenta: string | null;
  tipoCuenta: string | null;
  cuentaEstado: string | null;
  cuentaIndice: string | null;
  cuentaSolicitadaEn: string | null;
  cedula: string | null;
  cedulaIndice: string | null;
  fechaNacimiento: string | null;
  cedulaEn: string | null;
  identidadDia: string | null;
}
/** Lo que puede cambiar la persona en su perfil, y su rol o estado desde Administración. */
export interface CambiosUsuario {
  nombre?: string;
  nombreCertificado?: string | null;
  celular?: string | null;
  celularIndice?: string | null;
  correo?: string | null;
  correoIndice?: string | null;
  provincia?: string | null;
  passwordHash?: string;
  perfilPublico?: boolean;
  rol?: string;
  activo?: boolean;
}

export interface RepositorioCuentas {
  porId(id: number, tx?: Tx, lectura?: Lectura): Promise<Usuario | undefined>;
  porCorreo(clave: string): Promise<Usuario | undefined>;

  /* Ingreso (RF-04) */
  /** Suma un intento fallido y bloquea al llegar al máximo. Devuelve hasta cuándo quedó bloqueada, si se bloqueó. */
  fallarIngreso(usuario: Usuario, maximo: number, hasta: string, ahora: string): Promise<string | null | undefined>;
  /** Devuelve false si la cuenta cambió desde que se leyó. */
  ingresoCorrecto(usuario: Usuario, ahora: string, tx: Tx): Promise<boolean>;
  nuevaClave(id: number, hash: string, tx: Tx): Promise<void>;

  /* Unicidad: dentro de una transacción, evita dos altas simultáneas con el mismo dato */
  celularEnUso(clave: string, excepto: number | null, tx?: Tx): Promise<boolean>;
  cedulaEnUso(clave: string, excepto: number | null, tx?: Tx): Promise<boolean>;
  /** Cuenta pendiente o aprobada de otra persona. */
  cuentaEnUso(clave: string, tx: Tx): Promise<boolean>;
  correoEnUso(clave: string, excepto: number | null, tx?: Tx): Promise<boolean>;

  /* Registro y perfil */
  registrar(usuario: NuevoUsuario, tx: Tx): Promise<Usuario>;
  actualizar(id: number, cambios: CambiosUsuario, tx?: Tx): Promise<void>;
  publico(id: number): Promise<{ id: number; nombre: string; activo: boolean; perfilPublico: boolean } | undefined>;
  estadoCuenta(id: number): Promise<string | null | undefined>;
  /** Devuelve false si la cuenta ya está verificada: su identidad no se cambia. */
  cambiarIdentidad(id: number, identidad: {
    cedula: string | null; cedulaIndice: string | null; fechaNacimiento: string | null; cedulaEn: string | null; dia: string; intentos: number;
  }, tx: Tx): Promise<boolean>;
  vincularCuenta(id: number, cuenta: {
    cuenta: string | null; tipoCuenta: string; cuentaIndice: string | null; estado: string; fecha: string;
  }, tx: Tx): Promise<void>;
  darDeBaja(id: number, fecha: string, motivo: string | null, tx: Tx): Promise<void>;

  /* Administración (RF-08) */
  /** Busca por nombre o por la huella del correo; sin texto, devuelve todas. */
  buscar(texto: string, correoClave: string | null, limite: number, salto: number): Promise<Pagina<Usuario>>;
  /** Número de cuenta de cada persona, por su id. */
  numerosDeCuenta(ids: number[]): Promise<Map<number, string | null>>;
  crearDelEquipo(nombre: string, correo: string | null, rol: string, correoIndice: string | null, tx: Tx): Promise<Usuario>;
  otrosAdministradoresActivos(excepto: number, tx: Tx): Promise<number>;
}

/* ---------- Sesiones y segundo factor. Los tokens y códigos llegan como huella ---------- */
export interface RepositorioSesiones {
  /** La persona dueña de una sesión vigente. */
  usuarioDe(token: string, ahora: string): Promise<Usuario | undefined>;
  /** Alarga la sesión solo si aún está vigente. */
  renovar(token: string, expira: string, ahora: string): Promise<void>;
  /** Abre la sesión y olvida las que ya vencieron. */
  abrir(token: string, usuarioId: number, expira: string, ahora: string, tx: Tx): Promise<void>;
  cerrar(token: string): Promise<void>;
  /** Cierra todas las sesiones de la persona, salvo la indicada. */
  cerrarDe(usuarioId: number, tx: Tx, excepto?: string | null): Promise<void>;

  /** Reemplaza el código anterior de la persona (RNF-06). */
  nuevoDesafio(id: string, usuarioId: number, codigo: string, expira: string, ahora: string, tx: Tx): Promise<void>;
  desafio(id: string, ahora: string): Promise<{ id: string; usuarioId: number; codigo: string; expira: string; intentos: number } | undefined>;
  fallarDesafio(id: string, maximo: number): Promise<void>;
  /** Devuelve false si venció, ya se usó o agotó sus intentos. */
  consumirDesafio(id: string, ahora: string, maximo: number, tx: Tx): Promise<boolean>;
  olvidarDesafios(usuarioId: number, tx: Tx): Promise<void>;
}

/* ---------- Roles, módulos y permisos (HU-001, HU-002) ---------- */
export interface FilaModulo {
  clave: string;
  etiqueta: string;
  grupo: string;
  icono: string;
  orden: number;
  ambito: string;
  disponible: boolean;
}
export interface FilaRol {
  clave: string;
  nombre: string;
  descripcion: string;
  sistema: boolean;
  requiereSegundoFactor: boolean;
  alcanceGlobal: boolean;
  interfaz: string;
  /** Listas de módulos, como texto JSON. */
  disponibles: string;
  obligatorios: string;
}
export interface NuevoRol {
  clave: string;
  nombre: string;
  descripcion: string;
  requiereSegundoFactor: boolean;
  interfaz: string;
  disponibles: string[];
  obligatorios: string[];
}

export interface RepositorioRoles {
  /** En el orden del menú. */
  modulos(tx?: Tx): Promise<FilaModulo[]>;
  rol(clave: string, tx?: Tx): Promise<FilaRol | undefined>;
  /** Primero los del sistema. */
  todos(): Promise<FilaRol[]>;
  permisosDe(clave: string, tx?: Tx): Promise<string[]>;
  /** Módulos de cada rol y cuántas personas lo tienen. */
  resumen(): Promise<{ permisos(clave: string): string[]; personas(clave: string): number }>;
  crear(rol: NuevoRol, modulos: string[], fecha: string, tx: Tx): Promise<void>;
  guardarPermisos(clave: string, modulos: string[], tx: Tx): Promise<void>;
  renombrar(clave: string, nombre: string, descripcion: string, tx: Tx): Promise<void>;
  personasCon(clave: string, tx?: Tx): Promise<number>;
  eliminar(clave: string, tx: Tx): Promise<void>;
}

/* ---------- Aviso de privacidad y términos (RF-47) ---------- */
export interface TextosAviso {
  version: string;
  terminos: string;
  privacidad: string;
}

export interface RepositorioAviso {
  vigente(tx?: Tx): Promise<TextosAviso | undefined>;
  /** La primera aceptación deja fijada como vigente la versión de la configuración. */
  fijarInicial(aviso: TextosAviso, fecha: string, tx: Tx): Promise<void>;
  /** De la versión más reciente a la más antigua. */
  historial(): Promise<{ version: string; vigente: boolean; publicadoEn: string | null }[]>;
  /** Cuántas veces se aceptó, en total. */
  aceptaciones(): Promise<number>;
  /** Evita que dos versiones se publiquen a la vez o cambien durante un registro. */
  bloquear(tx: Tx): Promise<void>;
  existe(version: string, tx?: Tx): Promise<boolean>;
  /** La nueva versión reemplaza a la vigente. */
  publicar(aviso: TextosAviso, publicadoPor: number, fecha: string, tx: Tx): Promise<void>;
  aceptar(usuarioId: number, version: string, fecha: string, tx: Tx): Promise<void>;
}

/* ---------- Enlaces de un solo uso para la contraseña (RF-07) ---------- */
export interface RepositorioRecuperacion {
  /** Reemplaza el enlace anterior de la persona. */
  crear(token: string, usuarioId: number, expira: string, tx: Tx): Promise<void>;
  /** Devuelve el id de la persona, o undefined si el enlace venció o ya se usó. */
  consumir(token: string, ahora: string, tx: Tx): Promise<number | undefined>;
}

/* ---------- Códigos para confirmar el correo (HU-055) ---------- */
export interface CodigoEmitido {
  huella: string;
  vence: string;
}
export interface ConfirmacionPendiente {
  usuarioId: number;
  token: string;
  tokenExpira: string;
  huella: string;
  vence: string;
  intentos: number;
  /** Fechas de los reenvíos, como texto JSON. */
  reenvios: string;
  correo: string;
  activo: boolean;
  correoVerificado: boolean;
}
export interface CambioCorreo {
  usuarioId: number;
  /** Cifrado: pasa tal cual a la persona al confirmarse. */
  correo: string;
  correoIndice: string | null;
  huella: string;
  vence: string;
  intentos: number;
}

export interface RepositorioConfirmaciones {
  crear(confirmacion: CodigoEmitido & { usuarioId: number; token: string; tokenExpira: string }, tx: Tx): Promise<void>;
  /** Devuelve false si la persona no tiene una confirmación pendiente. */
  nuevoToken(usuarioId: number, token: string, tokenExpira: string): Promise<boolean>;
  /** Reserva a la persona y su confirmación hasta el final de la transacción. */
  vigente(token: string, ahora: string, tx: Tx): Promise<ConfirmacionPendiente | undefined>;
  fallar(usuarioId: number, tx: Tx): Promise<void>;
  /** Marca el correo como confirmado y olvida el código. */
  confirmar(usuarioId: number, tx: Tx): Promise<void>;
  reemitir(usuarioId: number, codigo: CodigoEmitido, reenvios: string[], tx: Tx): Promise<void>;

  /** Reemplaza el cambio anterior que no se confirmó. */
  pedirCambio(usuarioId: number, correo: string | null, correoIndice: string | null, codigo: CodigoEmitido, tx: Tx): Promise<void>;
  cambio(usuarioId: number, tx: Tx): Promise<CambioCorreo | undefined>;
  fallarCambio(usuarioId: number, tx: Tx): Promise<void>;
  olvidarCambio(usuarioId: number, tx: Tx): Promise<void>;
}

/* ---------- Contrato de personas para los demás módulos ---------- */
/** Accesos es el único dueño de los datos de las personas. Los nombres con `clave` son huellas: sirven para buscar, no revelan el dato. */
export interface Personas {
  /** Reserva a la persona hasta el final de la transacción: dos operaciones suyas no se cruzan. */
  bloquear(id: number, tx?: Tx): Promise<{ id: number; nombre: string } | undefined>;
  porId(id: number, tx?: Tx, lectura?: Lectura): Promise<Usuario | undefined>;
  porCorreoClave(clave: string, tx?: Tx, lectura?: Lectura): Promise<Usuario | undefined>;
  /** Persona activa del programa de referidos. */
  participante(id: number, tx?: Tx, lectura?: Lectura): Promise<Usuario | undefined>;
  participantePorCodigo(codigo: string, tx?: Tx, lectura?: Lectura): Promise<Usuario | undefined>;
  claves(id: number): Promise<{ activo: boolean; correoVerificado: boolean; correoClave: string; cuentaClave: string | null } | undefined>;

  /* Cuenta de la Cooperativa: el resultado lo decide la validación automática */
  /** RF-05-2: reserva la cuenta, así dos solicitudes simultáneas no la aprueban para dos personas. */
  cuentaEnUso(cuentaClave: string | null, excepto: number, tx: Tx): Promise<boolean>;
  guardarResultadoCuenta(
    id: number, resultado: { estado: string; causa: string | null; revisadaEn: string | null; titularIndice?: string | null }, tx: Tx,
  ): Promise<void>;
  /** Devuelve la persona, o undefined si ya estaba verificada. */
  reconocerCuenta(id: number, fecha: string, tx: Tx, vinculo?: Vinculo | null):
    Promise<{ id: number; rol: string; codigoReferido: string | null } | undefined>;
  /** Solo con la cuenta verificada. Devuelve el vínculo anterior si cambió (null si no tenía), o undefined si no cambió. */
  guardarVinculo(id: number, vinculo: Vinculo, tx: Tx): Promise<Vinculo | null | undefined>;
  /** Guarda el código para invitar. Devuelve false si ese código ya lo tiene otra persona. */
  asignarCodigo(id: number, codigo: string, tx: Tx): Promise<boolean>;

  /* Listas */
  conCuentaVerificada(): Promise<{ id: number; nombre: string; correo: string }[]>;
  /** Participantes registrados desde esa fecha, con la huella de su correo. */
  registradosDesde(fecha: Date): Promise<(Usuario & { correoClave: string })[]>;
  /**
   * A quién preguntar en la ronda: quien dio su cédula desde `desde` y aún no tiene la cuenta verificada,
   * las personas de `ademas` y los clientes, que pueden hacerse socios en la agencia.
   */
  porVerificar(ademas: number[], desde: string):
    Promise<{ id: number; cedula: string | null; fechaNacimiento: string | null; correo: string }[]>;
  /** Personas activas cuyo rol tiene ese módulo; `equipo` son las que no tienen alcance global. */
  conModulo(modulo: string, quienes: 'administradores' | 'equipo'): Promise<number[]>;

  /* Reportes */
  resumen(): Promise<{ registrados: number; sociosActivos: number }>;
  /** Participantes activos según su relación con la Cooperativa. */
  porVinculo(): Promise<{ socios: number; clientes: number; sinCuenta: number }>;
  registradasEntre(desde: string, hasta: string): Promise<number>;
  /** RF-45-1: participantes con al menos una actividad. Entrar o salir de SUMA no cuenta. */
  conActividad(desde: string, hasta: string): Promise<number>;
}
