/**
 * Puertos del módulo: lo que los casos de uso piden al exterior. No saben si detrás hay PostgreSQL, la
 * API de la Cooperativa o una prueba en memoria; `modulo.mjs` conecta cada puerto con su adaptador.
 */
import type { Lectura, Pagina, Tx } from '../../../comun/puertos.mjs';
import type { Campania } from '../dominio/campanias.mjs';

export type { Actor, Auditar, Notificar, Parametros, Registrar, Transaccion } from '../../../comun/puertos.mjs';

/* ---------- Contratos de otros módulos ---------- */
/** Persona registrada en SUMA, con sus datos legibles. */
export interface Persona {
  id: number;
  nombre: string;
  correo: string;
  celular: string | null;
  rol: string;
  activo: boolean;
  correoVerificado: boolean;
  provincia: string | null;
  cedula: string | null;
  fechaNacimiento: string | null;
  cuentaEstado: string | null;
  codigoReferido: string | null;
  creadoEn: Date | string;
}
export type Vinculo = 'SOCIO' | 'CLIENTE';

/** Contrato de Accesos: lo que Referidos necesita de una persona. Los datos con `clave` son huellas para buscar. */
export interface Personas {
  porId(id: number, tx?: Tx, lectura?: Lectura): Promise<Persona | undefined>;
  porCorreoClave(clave: string, tx?: Tx, lectura?: Lectura): Promise<Persona | undefined>;
  /** Persona activa del programa de referidos. */
  participante(id: number, tx?: Tx, lectura?: Lectura): Promise<Persona | undefined>;
  participantePorCodigo(codigo: string, tx?: Tx, lectura?: Lectura): Promise<Persona | undefined>;
  claves(id: number): Promise<{ activo: boolean; correoVerificado: boolean; correoClave: string; cuentaClave: string | null } | undefined>;
  /** RF-05-2: reserva la cuenta, así dos solicitudes simultáneas no la aprueban para dos personas. */
  cuentaEnUso(cuentaClave: string | null, excepto: number, tx: Tx): Promise<boolean>;
  guardarResultadoCuenta(
    id: number, resultado: { estado: string; causa: string | null; revisadaEn: string | null; titularIndice?: string | null }, tx: Tx,
  ): Promise<void>;
  /** Devuelve la persona, o undefined si ya estaba verificada. */
  reconocerCuenta(id: number, fecha: string, tx: Tx, vinculo?: Vinculo | null):
    Promise<{ id: number; rol: string; codigoReferido: string | null } | undefined>;
  /** Devuelve el vínculo anterior si cambió (null si no tenía), o undefined si no cambió. */
  guardarVinculo(id: number, vinculo: Vinculo, tx: Tx): Promise<Vinculo | null | undefined>;
  /** Devuelve false si ese código ya lo tiene otra persona. */
  asignarCodigo(id: number, codigo: string, tx: Tx): Promise<boolean>;
  conCuentaVerificada(): Promise<{ id: number; nombre: string; correo: string }[]>;
  /** Participantes registrados desde esa fecha, con la huella de su correo. */
  registradosDesde(fecha: Date): Promise<(Persona & { correoClave: string })[]>;
  /** A quién preguntar en la ronda con la Cooperativa: cuentas por verificar desde esa fecha, las de `ademas` y los clientes. */
  porVerificar(ademas: number[], desde: string):
    Promise<{ id: number; cedula: string | null; fechaNacimiento: string | null; correo: string }[]>;
}

export interface Abono {
  id: number;
  /** Sin puntos, vale el parámetro de Configuración. */
  puntos?: number;
  detalle: string;
}
/** Contrato de Puntos: acredita a ambas partes una sola vez. */
export type AcreditarReferido = (
  abono: { referidoId: number; socio: Abono; invitado: Abono; fecha: string; campaniaId: number | null }, tx: Tx,
) => Promise<unknown>;

/** Deja el correo en la cola, en la misma transacción. */
export type GuardarCorreo = (correo: { to: string; subject: string; text: string }, extra?: object, tx?: Tx) => Promise<unknown>;

/* ---------- La Cooperativa ---------- */
export interface RespuestaClientes {
  disponible: boolean;
  cliente?: { activa: boolean; titularConfirmado?: boolean; vinculo?: Vinculo | null } | null;
}
/** Si una persona es cliente de la Cooperativa. */
export interface BaseClientes {
  buscar(persona: { cedula?: string | null; fechaNacimiento?: string | null; correo?: string; celular?: string | null }): Promise<RespuestaClientes>;
  /** Una respuesta por persona, en el mismo orden. */
  buscarLote(personas: object[]): Promise<RespuestaClientes[]>;
}
export interface RespuestaCuenta {
  disponible: boolean;
  /** false si la información de la Cooperativa está desactualizada. */
  vigente?: boolean;
  causa?: string;
  referencia?: string | null;
  fecha?: string | null;
  registro?: { titularIndice?: string | null; [dato: string]: any } | null;
}
/** Registro de cuentas de la Cooperativa (RNF-24). */
export interface FuenteCuentas {
  consultar(cuenta: { cuentaClave: string | null; tipoCuenta: string }, ahora: Date): Promise<RespuestaCuenta>;
}
/** Conexión con la Cooperativa. */
export interface Cooperativa {
  disponible(): Promise<boolean>;
}

/* ---------- Referidos ---------- */
/** Invitación con sus datos legibles: el adaptador se encarga de cifrarlos y descifrarlos. */
export interface FilaReferido {
  id: number;
  nombre: string;
  correo: string;
  celular: string;
  estado: string;
  causa: string | null;
  tipoCausa: string | null;
  socioId: number;
  usuarioId: number | null;
  provincia: string | null;
  campania: string | null;
  campaniaId: number | null;
  notas: string | null;
  intentos: number;
  ultimoIntento: string | null;
  siguienteReintento: string | null;
  linkEnviadoEn: string | null;
  fechaDecision: string | null;
  creadoEn: string;
}
export interface FiltroReferidos {
  socioId?: number;
  /** Solo busca por el primer nombre (RF-39-1). */
  nombreDePila?: boolean;
  estado?: string | null;
  desde?: string | null;
  hasta?: string | null;
  campania?: string | null;
  provincia?: string | null;
  buscar?: string;
}
export interface NuevoReferido {
  nombre: string;
  correo: string;
  celular?: string;
  socioId: number;
  creadoEn: string;
  notas?: string;
  usuarioId?: number | null;
  provincia?: string | null;
}

export interface RepositorioReferidos {
  /** Del más reciente al más antiguo, con el nombre del socio. */
  listar(filtro: FiltroReferidos, limite: number, salto: number): Promise<Pagina<FilaReferido & { socio: string }>>;
  /** Datos de contacto de las invitaciones en curso (HU-024). */
  paraContacto(filtro: FiltroReferidos): Promise<{ nombre: string; correo: string; celular: string; socio: string; creadoEn: string }[]>;
  /** Cantidad por estado, de un socio o de todos. */
  porEstado(socioId?: number | null): Promise<{ estado: string; total: number }[]>;
  /** Campañas y provincias presentes, para los filtros. */
  opciones(): Promise<{ campania: string | null; provincia: string | null }[]>;
  porId(id: number, tx?: Tx, lectura?: Lectura): Promise<FilaReferido | undefined>;
  /** La invitación más reciente con la que llegó esa persona, con el nombre de quien la invitó. */
  deInvitado(usuarioId: number): Promise<(FilaReferido & { nombreSocio: string }) | undefined>;
  /** Si esa persona ya fue referida, aunque la invitación se haya dado de baja después de registrarse. */
  previo(usuarioId: number, correo: string, tx?: Tx): Promise<{ id: number; socioId: number } | undefined>;
  /** Reserva la invitación vigente de ese correo hasta el final de la transacción. */
  activoPorCorreo(correo: string, tx: Tx): Promise<{ id: number; socioId: number; estado: string } | undefined>;
  /** De esas personas, los id de las que ya fueron referidas: por su cuenta o por su correo. */
  yaReferidos(personas: { id: number; correoClave: string }[]): Promise<Set<number>>;

  crear(referido: NuevoReferido, tx: Tx): Promise<FilaReferido>;
  /** La persona invitada se registró: la invitación queda unida a su cuenta. */
  asociar(id: number, datos: { usuarioId: number; nombre: string; celular: string; provincia: string | null }, tx: Tx): Promise<void>;
  corregir(id: number, datos: { nombre: string; correo: string; celular: string; notas: string; provincia: string | null }, tx: Tx): Promise<void>;
  /** RF-11-6: baja lógica que conserva el historial. */
  darDeBaja(id: number, baja: { fecha: string; por: number; motivo: string }, tx: Tx): Promise<void>;

  /** La invitación, solo si sigue en curso. */
  abierto(id: number, tx?: Tx, lectura?: Lectura): Promise<(FilaReferido & { correoClave: string }) | undefined>;
  /** Invitaciones en curso de esa persona: por su cuenta o, si aún no estaba unida, por su correo. */
  abiertosDe(usuarioId: number, correoClave?: string | null): Promise<number[]>;
  /** Nunca evaluadas, o detenidas por una falla técnica cuyo reintento ya toca. */
  porEvaluar(fecha: string, lote: number): Promise<number[]>;
  personasEnRevision(): Promise<number[]>;
  tieneOtroExitoso(usuarioId: number, excepto: number, tx: Tx): Promise<boolean>;
  /** Guarda la decisión y suma un intento. */
  guardarResultado(id: number, resultado: {
    estado: string; causa: string | null; tipoCausa: string | null; fecha: string; siguiente: string | null; usuarioId: number | null;
    fechaDecision: string | null; campania: { id: number; titulo: string } | null; linkEnviadoEn: string | null;
  }, tx: Tx): Promise<void>;
}

/* ---------- Validación de cuentas ---------- */
export interface EstadoValidacion {
  tipoCausa: string | null;
  causa: string | null;
  intentos: number;
  ultimoIntento: string | null;
  siguienteReintento: string | null;
}
export type SolicitudValidacion = EstadoValidacion & { id: number; usuarioId: number; tipoCuenta: string; estado: string; creadoEn: string };
export interface Verificacion {
  id: number;
  origen: 'AUTOMATICA' | 'MANUAL';
  fecha: string;
  completa: boolean;
  consultadas: number;
  nuevosSocios: number;
}

export interface RepositorioValidaciones {
  /** RF-05: un reintento no crea otra solicitud mientras exista una pendiente. Devuelve su id. */
  solicitar(usuarioId: number, tipoCuenta: string, fecha: string, tx: Tx): Promise<number>;
  ultimaDe(usuarioId: number): Promise<(EstadoValidacion & { estado: string }) | undefined>;
  /** El id de la solicitud pendiente, si la hay. */
  pendienteDe(usuarioId: number): Promise<number | undefined>;
  pendiente(id: number, tx?: Tx, lectura?: Lectura): Promise<SolicitudValidacion | undefined>;
  /** RF-05-3: pendientes, de la más antigua a la más reciente, y la última carga de la fuente. */
  pendientes(limite: number, salto: number): Promise<Pagina<EstadoValidacion & { usuarioId: number; nombre: string; tipoCuenta: string; creadoEn: string }> & {
    fuente: { referencia: string; fechaCorte: string; cargadoEn: string; registros: number } | null;
  }>;
  porReintentar(fecha: string, lote: number): Promise<number[]>;
  guardarResultado(id: number, resultado: {
    estado: string; tipoCausa: string | null; causa: string | null; intento: number; fecha: string; siguiente: string | null;
    reglaVersion: string; fuenteReferencia: string | null; fuenteFecha: string | null; resueltoEn: string | null;
  }, tx: Tx): Promise<void>;

  /** La mejor ronda desde esa fecha: primero una completa y, si no hay, la más reciente. */
  verificacionDesde(fecha: string): Promise<{ fecha: string; completa: boolean } | undefined>;
  guardarVerificacion(verificacion: Omit<Verificacion, 'id'>): Promise<Verificacion>;
  ultimasVerificaciones(limite: number): Promise<Verificacion[]>;
}

/* ---------- Campañas ---------- */
export interface DatosCampania {
  titulo: string;
  descripcion: string;
  inicio: string;
  fin: string;
  provincias: string[];
  puntosSocio: number;
  puntosReferido: number;
}

export interface RepositorioCampanias {
  /** De la más reciente a la más antigua, con cuántos referidos exitosos dio cada una. */
  listar(estado: string | null, limite: number, salto: number): Promise<{ total: number; items: object[] }>;
  /** Reserva la campaña hasta el final de la transacción. */
  reservar(id: number, tx: Tx): Promise<Campania | undefined>;
  /** Las demás campañas activas. Nadie más puede activar otra hasta que termine la transacción. */
  otrasActivas(id: number, tx: Tx): Promise<Campania[]>;
  /** Activas ese día en la provincia; primero la que termina antes. */
  vigentes(provincia: string, hoy: string, tx?: Tx): Promise<Campania[]>;
  /** Se guarda en Borrador. */
  crear(datos: DatosCampania, por: number, fecha: string, tx: Tx): Promise<Campania>;
  guardarDatos(id: number, datos: DatosCampania, fecha: string, tx: Tx): Promise<void>;
  guardarEstado(campania: Campania, fecha: string, tx: Tx): Promise<void>;
  /** Finaliza las que pasaron su fecha de fin y devuelve cuáles fueron. */
  finalizarVencidas(hoy: string, fecha: string): Promise<{ id: number; titulo: string }[]>;
  /** RF-37: un solo aviso por campaña a cada participante de sus provincias. Devuelve cuántos se crearon. */
  avisar(campania: Campania, titulo: string, mensaje: string, fecha: string, tx: Tx): Promise<number>;
}

/** Cifras para el tablero y la portada: los demás módulos las reciben por este contrato. */
export interface Reportes {
  /** Total, registrados en el mes `AAAA-MM` y cantidad por estado; de un socio o de toda la comunidad. */
  resumen(mes: string, socioId?: number | null): Promise<{ total: number; mes: number; estados: Record<string, number> }>;
  registradosEntre(desde: string, hasta: string): Promise<number>;
  /** RF-50-2: validaciones detenidas por una falla técnica, que se reintentan solas. */
  incidenciasTecnicas(): Promise<number>;
  campaniasActivas(): Promise<number>;
}
