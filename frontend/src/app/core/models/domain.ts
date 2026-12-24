/**
 * Modelo de dominio único (Documento de Visión v1.1.0, RF-08-1, RF-11-4).
 * El compilador señala cualquier uso de estados o roles no documentados.
 */
/** Clave de un rol (p. ej. ADMIN, SOCIO). Los roles se administran en la base de datos (HU-001). */
export type Rol = string;
/** Ciclo del referido: Inicial → En revisión de cuenta → Exitoso, o Rechazado. */
export type EstadoReferido = 'INICIAL' | 'EN_REVISION' | 'EXITOSO' | 'RECHAZADO';
/** Estado de la validación de la cuenta vinculada de un socio (no cambia con los referidos). */
export type EstadoCuenta = 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';
/** Clave de un módulo del catálogo (tabla Modulo). */
export type Modulo = string;

/** Experiencia que recibe un rol al entrar: red social para socios o panel de administración. */
export type Interfaz = 'COMUNIDAD' | 'ADMINISTRACION';

export interface ItemMenu {
  id: Modulo;
  etiqueta: string;
  grupo: string;
  icono: string;
  /** false = el módulo existe en el catálogo pero su pantalla llega en un sprint posterior. */
  disponible: boolean;
}

export interface ModuloCatalogo extends ItemMenu {
  ambito: 'ADMIN' | 'COMUN';
}

export const ESTADOS: readonly EstadoReferido[] = ['INICIAL', 'EN_REVISION', 'EXITOSO', 'RECHAZADO'];
/** Estados que todavía avanzan solos (seguimiento en curso). */
export const ESTADOS_EN_CURSO: readonly EstadoReferido[] = ['INICIAL', 'EN_REVISION'];
export const enCurso = (estados: Record<EstadoReferido, number> | undefined | null): number =>
  (estados?.INICIAL ?? 0) + (estados?.EN_REVISION ?? 0);

/** Etapa del seguimiento de un referido, como la de un pedido en camino. */
export interface EtapaReferido {
  clave: 'INICIAL' | 'EN_REVISION' | 'EXITOSO' | 'RECHAZADO';
  titulo: string;
  estado: 'HECHA' | 'EN_CURSO' | 'PENDIENTE';
  fecha: string | null;
}

export const ETIQUETAS_ESTADO_CUENTA: Record<EstadoCuenta, string> = {
  PENDIENTE: 'Pendiente',
  APROBADO: 'Aprobado',
  RECHAZADO: 'Rechazado',
};

export const ETIQUETAS_ESTADO: Record<EstadoReferido, string> = {
  INICIAL: 'Inicial',
  EN_REVISION: 'En revisión de cuenta',
  EXITOSO: 'Exitoso',
  RECHAZADO: 'Rechazado',
};

/**
 * Causa de la validación automática (RNF-16): requisito que falta completar, falla técnica
 * con reintento automático o incumplimiento confirmado por la base institucional.
 */
export type TipoCausa = 'REQUISITO' | 'TECNICA' | 'INCUMPLIMIENTO';
export const ETIQUETAS_CAUSA: Record<TipoCausa, string> = {
  REQUISITO: 'Requisito pendiente',
  TECNICA: 'Reintento automático',
  INCUMPLIMIENTO: 'Incumplimiento confirmado',
};

export interface Usuario {
  id: number;
  nombre: string;
  correo: string;
  rol: Rol;
  activo: boolean;
  celular?: string | null;
  creadoEn?: string;
  modulos: Modulo[];
  /** Menú del usuario, calculado en el servidor a partir de los permisos de su rol (HU-002). */
  menu: ItemMenu[];
  esAdmin: boolean;
  interfaz: Interfaz;
  rolNombre: string;
  cuentaVerificada?: boolean;
  cuentaEstado?: EstadoCuenta | null;
  /** Socio (con certificados de aportación) o cliente de la Cooperativa; null sin cuenta verificada. */
  vinculo?: VinculoCooperativa | null;
  provincia?: string | null;
  /** Enmascarada (solo los últimos 4 dígitos); null si aún no la registra. */
  cedula?: string | null;
  /** false: falta la cédula o la fecha de nacimiento; se piden en «Mi perfil». */
  identidadCompleta?: boolean;
  /** Nombre y apellido para los certificados; null usa el nombre de SUMA. */
  nombreCertificado?: string | null;
  /** HU-056 / RF-46-1: perfil Público o Privado (Privado por defecto). */
  perfilPublico?: boolean;
}

/** Si una cédula puede aceptar una invitación. SIN_RESPUESTA: se sigue y se consulta después. */
export type EstadoInvitado = 'NUEVA' | 'CON_CUENTA' | 'CON_PERFIL' | 'SIN_RESPUESTA';
export type VinculoCooperativa = 'SOCIO' | 'CLIENTE';

export interface ResultadoReconocer {
  reconocida: boolean;
  cuentaVerificada: boolean;
  vinculo: VinculoCooperativa | null;
  motivo: 'FALTA_CEDULA' | 'SIN_CUENTA' | 'CUENTA_INACTIVA' | 'SIN_RESPUESTA' | null;
  /** Próxima consulta automática a la Cooperativa. */
  proximaVerificacion: string;
  /** Desde cuándo puede volver a consultar (1 minuto entre consultas); null si no se consultó. */
  siguienteConsultaEn: string | null;
  /** true: se respondió con la consulta anterior, sin volver a preguntar a la Cooperativa. */
  consultaReciente: boolean;
}

/** Consultas por lote de SUMA a la API de la Cooperativa (solo administración). */
export interface EstadoVerificaciones {
  conectada: boolean;
  horas: number[];
  proxima: string;
  ultimas: VerificacionCooperativa[];
}
export interface VerificacionCooperativa {
  id: number;
  origen: 'AUTOMATICA' | 'MANUAL';
  fecha: string;
  completa: boolean;
  consultadas: number;
  nuevosSocios: number;
}

export interface Desafio2fa {
  requiere2fa: true;
  desafioId: string;
  destino: string;
  devCodigo?: string;
}
export interface DesafioConfirmacion {
  requiereConfirmacion: true;
  token: string;
  destino: string;
  devCodigo?: string;
}
export interface AvisoPrivacidad {
  version: string;
  terminos: string;
  privacidad: string;
}
export type RespuestaLogin = Usuario | Desafio2fa | DesafioConfirmacion;
export const requiere2fa = (r: RespuestaLogin): r is Desafio2fa => 'requiere2fa' in r;

export interface Referido {
  id: number;
  nombre: string;
  correo?: string;
  celular?: string;
  estado: EstadoReferido;
  socio?: string;
  socioId?: number;
  usuarioId?: number | null;
  fechaDecision?: string | null;
  notas?: string | null;
  creadoEn: string;
  provincia?: string | null;
  campania?: string | null;
  /** Resultado de la validación automática (HU-020, RF-11-3). */
  causa?: string | null;
  tipoCausa?: TipoCausa | null;
  intentos?: number;
  ultimoIntento?: string | null;
  /** Inicial cargado a mano y sin cuenta en SUMA: el socio puede corregir sus datos (HU-011). */
  editable?: boolean;
  /** Fecha en que se le pidió abrir la cuenta en una agencia de la Cooperativa. */
  linkEnviadoEn?: string | null;
  progreso?: EtapaReferido[];
}
/** Datos que el socio cargó de un referido Pendiente sin cuenta (HU-011). */
export interface DatosReferido {
  id: number;
  nombre: string;
  correo: string;
  celular: string;
  notas: string;
  provincia: string | null;
  estado: EstadoReferido;
}
export interface NuevoReferido {
  nombre: string;
  correo: string;
  celular: string;
  notas: string;
  consentimiento?: boolean;
}

export interface Pagina<T> {
  items: T[];
  total: number;
  pagina: number;
  porPagina: number;
}
export interface PaginaReferidos extends Pagina<Referido> {
  porEstado: Record<EstadoReferido, number>;
  filtros?: { campanias: string[]; provincias: string[] };
}

export interface Resumen {
  referidos: number;
  mes: number;
  estados: Record<EstadoReferido, number>;
  puntos: number;
  bienvenida: string;
  demo: boolean;
}

export interface Indicador {
  id: string;
  etiqueta: string;
  valor: number;
  unidad: string;
  disponibleDesde?: string;
}
export interface Tablero {
  generadoEn: string;
  usuariosRegistrados: number;
  sociosActivos: number;
  /** Validaciones de cuentas y referidos en reintento técnico (RF-50-2). */
  incidenciasTecnicas: number;
  estados: Record<EstadoReferido, number>;
  indicadores: Indicador[];
  /** RF-45-2: (puntos por referidos × valor del punto) / referidos exitosos, en USD. */
  costoPorCaptacion: number;
  /** RF-45-3: participación en retos y juegos. */
  participacion: { nombre: string; tipo: string; participantes: number; completaron: number; porcentaje: number }[];
  portada: PortadaAdmin;
}
export interface PortadaAdmin {
  campaniasActivas: number;
  contenidosPublicados: number;
  pendientes: { moderar: number; canjes: number; contactos: number };
  actividad: { accion: string; detalle: string; fecha: string }[];
  /** Últimas 5 semanas; `fecha` es el último día de cada una. */
  semanas: { fecha: string; referidos: number; activos: number; nuevos: number }[];
  /** Participantes activos según su relación con la Cooperativa. */
  vinculos: { socios: number; clientes: number; sinCuenta: number };
}
export interface PortadaGestor {
  publicaciones: number;
  juegos: number;
  capacitaciones: number;
  talleres: number;
  borradores: number;
  recientes: { tipo: string; titulo: string; estado: string; fecha: string }[];
  proximos: { id: number; titulo: string; fecha: string; lugar: string; modalidad: string }[];
  participacion: { dia: string; total: number }[];
}

export interface RolPermiso {
  rol: Rol;
  nombre: string;
  descripcion: string;
  sistema: boolean;
  requiereSegundoFactor: boolean;
  alcanceGlobal: boolean;
  interfaz: Interfaz;
  modulos: Modulo[];
  disponibles: Modulo[];
  obligatorios: Modulo[];
  usuarios: number;
}

export interface OpcionRol {
  rol: Rol;
  nombre: string;
  descripcion: string;
  alcanceGlobal: boolean;
  interfaz: Interfaz;
}

export interface Configuracion {
  contacto: string;
  puntosReferido: string;
  registroAbierto: 'true' | 'false';
  mensajeBienvenida: string;
  puntosCapacitacion?: string;
  puntosTrivia?: string;
  puntosJuego?: string;
  puntosTaller?: string;
  puntosReto?: string;
  valorPunto?: string;
  /** Términos propios que bloquea la moderación previa de la comunidad, separados por comas. */
  palabrasBloqueadas?: string;
  /** HU-064: meses que dura cada campaña de premios (1 a 12). */
  temporadaMeses?: string;
  /** HU-065: puntos acumulados para tener atención preferente con un asesor. */
  puntosAtencionPreferente?: string;
}

export interface Actividad {
  id: number;
  usuarioId: number | null;
  actor: string;
  accion: string;
  detalle: string;
  ip: string | null;
  objetivoId: number | null;
  datos: Record<string, unknown>;
  fecha: string;
}
export interface OpcionesActividad {
  usuarios: { id: number; nombre: string }[];
  acciones: string[];
  /** Permite filtrar las acciones de origen Sistema (validaciones automáticas). */
  sistema?: boolean;
}

export interface Notificacion {
  id: number;
  titulo: string;
  mensaje: string;
  leida: boolean | number;
  fecha: string;
}

export interface Asociables {
  usuarios: Usuario[];
  socios: { id: number; nombre: string; correo: string }[];
}

/** RF-05-3: validación automática en curso; la administración solo la consulta. */
export interface CuentaPendiente {
  id: number;
  nombre: string;
  tipo: 'ahorros' | 'corriente';
  numero: string;
  fecha: string;
  tipoCausa: TipoCausa | null;
  causa: string | null;
  intentos: number;
  ultimoIntento: string | null;
  siguienteReintento: string | null;
}
export interface FuenteInstitucional {
  referencia: string;
  fechaCorte: string;
  cargadoEn: string;
  registros: number;
}
export interface PaginaValidaciones extends Pagina<CuentaPendiente> {
  fuente: FuenteInstitucional | null;
}

/** HU-015 / HU-016: cuenta vinculada del usuario con el resultado de su validación automática. */
export interface CuentaVinculada {
  numero: string;
  tipo: 'ahorros' | 'corriente';
  estado: EstadoCuenta;
  causa: string | null;
  tipoCausa: TipoCausa | null;
  ultimoIntento: string | null;
  siguienteReintento: string | null;
}

/* ---------- Campañas (HU-025 a HU-027) ---------- */
export type EstadoCampania = 'BORRADOR' | 'ACTIVA' | 'PAUSADA' | 'FINALIZADA';
export const ETIQUETAS_CAMPANIA: Record<EstadoCampania, string> = {
  BORRADOR: 'Borrador',
  ACTIVA: 'Activa',
  PAUSADA: 'Pausada',
  FINALIZADA: 'Finalizada',
};
/** RF-13-5: transiciones permitidas desde cada estado. */
export const TRANSICIONES_CAMPANIA: Record<EstadoCampania, EstadoCampania[]> = {
  BORRADOR: ['ACTIVA', 'FINALIZADA'],
  ACTIVA: ['PAUSADA', 'FINALIZADA'],
  PAUSADA: ['ACTIVA', 'FINALIZADA'],
  FINALIZADA: [],
};
export interface DatosCampania {
  titulo: string;
  descripcion: string;
  inicio: string;
  fin: string;
  provincias: string[];
  puntosSocio: number;
  puntosReferido: number;
}
export interface Campania extends DatosCampania {
  id: number;
  estado: EstadoCampania;
  creadoEn: string;
  actualizadoEn: string;
  activadaEn: string | null;
  finalizadaEn: string | null;
  aprobados?: number;
  avisados?: number;
}
/** RF-13-8: lo que el socio ve de una campaña vigente. */
export interface CampaniaVigente {
  id: number;
  titulo: string;
  descripcion: string;
  fin: string;
  puntosSocio: number;
  puntosReferido: number;
}

/* ---------- Puntos (HU-028) ---------- */
export interface MovimientoPuntos {
  clave: string;
  actividad: string;
  cantidad: number;
  fecha: string;
  detalle: string;
}
export interface PaginaPuntos extends Pagina<MovimientoPuntos> {
  disponible: number;
  acumulado: number;
  valorPunto: string;
}
