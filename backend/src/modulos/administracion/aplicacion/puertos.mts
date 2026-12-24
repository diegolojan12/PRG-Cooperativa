/**
 * Puertos del módulo: lo que los casos de uso piden al exterior. No saben si detrás hay PostgreSQL,
 * otra base o una prueba en memoria; `modulo.mjs` conecta cada puerto con su adaptador.
 */
import type { Pagina, Tx } from '../../../comun/puertos.mjs';

export type { Actor, Notificar, Parametros, Registrar, Transaccion } from '../../../comun/puertos.mjs';

/* ---------- Contratos de otros módulos ---------- */
/** Contrato de Puntos. */
export type Saldo = (usuarioId: number) => Promise<{ acumulado: number }>;
/** Contrato de Accesos. */
export interface Personas {
  conModulo(modulo: string, quienes: 'administradores' | 'equipo'): Promise<number[]>;
  resumen(): Promise<{ registrados: number; sociosActivos: number }>;
  /** Participantes activos según su relación con la Cooperativa. */
  porVinculo(): Promise<{ socios: number; clientes: number; sinCuenta: number }>;
  registradasEntre(desde: string, hasta: string): Promise<number>;
  conActividad(desde: string, hasta: string): Promise<number>;
}
export interface Participacion {
  nombre: string;
  tipo: string;
  participantes: number;
  completaron: number;
}
export interface ContenidoReciente {
  tipo: string;
  titulo: string;
  estado: string;
  fecha: string;
}
/** Cifras que cada módulo entrega por su contrato de reportes. */
export interface Fuentes {
  puntos: {
    puntos(): Promise<{ otorgados: number; canjeados: number; porReferidos: number }>;
    participacion(): Promise<Participacion[]>;
    canjesPorEntregar(): Promise<number>;
  };
  referidos: {
    resumen(mes: string): Promise<{ total: number; mes: number; estados: Record<string, number> }>;
    registradosEntre(desde: string, hasta: string): Promise<number>;
    incidenciasTecnicas(): Promise<number>;
    campaniasActivas(): Promise<number>;
  };
  aprendizaje: {
    inscripcionesTaller(): Promise<number>;
    participacion(): Promise<Participacion[]>;
    contenidos(): Promise<{ juegos: number; capacitaciones: number; talleres: number; borradores: number }>;
    recientes(limite: number): Promise<ContenidoReciente[]>;
    proximosTalleres(limite: number): Promise<object[]>;
    participacionSemanal(): Promise<{ dia: string; total: number }[]>;
  };
  comunidad: {
    publicacionesOficiales(): Promise<number>;
    porModerar(): Promise<number>;
    recientes(limite: number): Promise<ContenidoReciente[]>;
  };
  personas: Personas;
}

/* ---------- Bitácora (RF-42) ---------- */
export interface FiltroBitacora {
  desde?: string | null;
  hasta?: string | null;
  /** Solo las acciones automáticas. */
  sistema?: boolean;
  usuarioId?: number;
  accion?: string;
}
export interface Accion {
  id: number;
  usuarioId: number | null;
  actor: string;
  accion: string;
  detalle: string;
  fecha: string;
  ip: string | null;
  objetivoId: number | null;
  /** Detalle del cambio, como texto JSON. */
  datos: string | null;
}

export interface RepositorioBitacora {
  /** De la acción más reciente a la más antigua. */
  buscar(filtros: FiltroBitacora, limite: number, salto: number): Promise<Pagina<Accion>>;
  personas(): Promise<{ id: number; nombre: string }[]>;
  /** Nombres de las acciones que existen, para el filtro. */
  acciones(): Promise<string[]>;
  /** Lo último que pasó, sin contar entradas y salidas. */
  recientes(limite: number): Promise<{ accion: string; detalle: string; fecha: string }[]>;
}

/* ---------- Parámetros globales (RF-14) ---------- */
export interface RepositorioConfiguracion {
  /** Todos los parámetros, menos los indicados. */
  visibles(ocultas: string[]): Promise<Record<string, string>>;
  /** Reserva los parámetros hasta terminar: dos administradores no se pisan los cambios. */
  bloquear(tx: Tx): Promise<Record<string, string>>;
  cambiar(clave: string, valor: string, tx: Tx): Promise<void>;
}

/* ---------- Productos, asesor comercial y marcas aliadas (HU-065 a HU-067) ---------- */
export interface Producto {
  clave: string;
  nombre: string;
}
export type ProductoCompleto = Producto & { tipo: string; icono: string; resumen: string; condiciones: string };
export interface Solicitud {
  id: number;
  usuarioId: number;
  producto: string;
  canal: string;
  horario: string;
  mensaje: string;
  estado: string;
  asesorId: number | null;
  /** Notas del asesor, como texto JSON. */
  notas: string;
  consentimientoEn: string;
  creadoEn: string;
  actualizadoEn: string;
}
export interface Convenio {
  nombre: string;
  logo?: string | null;
  fondo?: string | null;
  categoria: string;
  beneficio: string;
  ciudad: string;
  vigente: boolean;
}

export interface RepositorioAsesoria {
  productosActivos(): Promise<ProductoCompleto[]>;
  /** Todos, para el filtro de la bandeja. */
  productos(): Promise<Producto[]>;
  productoActivo(clave: string): Promise<Producto | undefined>;
  /** Las últimas de la persona. */
  solicitudesDe(usuarioId: number, limite: number):
    Promise<Pick<Solicitud, 'id' | 'producto' | 'canal' | 'horario' | 'estado' | 'creadoEn' | 'actualizadoEn'>[]>;
  /** Una solicitud suya de ese producto que siga en alguno de esos estados. */
  abierta(usuarioId: number, producto: string, estados: readonly string[]): Promise<{ estado: string } | undefined>;
  /** Devuelve su id. */
  crear(solicitud: { usuarioId: number; producto: string; canal: string; horario: string; mensaje: string; fecha: string }): Promise<number>;
  /** Bandeja del asesor: primero las nuevas, con los datos de contacto del socio. */
  buscar(filtros: { estado: string | null; producto: string | null }, limite: number, salto: number): Promise<Pagina<Solicitud & {
    productoNombre: string; nombre: string; correo: string; celular: string | null; provincia: string | null; asesorNombre: string | null;
  }>>;
  /** Cuántas hay en cada estado. */
  conteos(): Promise<Record<string, number>>;
  nuevas(): Promise<number>;
  /** Reserva la solicitud hasta el final de la transacción. */
  bloquear(id: number, tx: Tx): Promise<(Solicitud & { productoNombre: string }) | undefined>;
  actualizar(id: number, cambio: { estado: string; notas: object[]; asesorId: number; fecha: string }, tx: Tx): Promise<Solicitud>;
  /** Primero los vigentes. */
  convenios(): Promise<Convenio[]>;

  /* Contenido de partida: no pisa lo que el equipo ya cambió */
  sembrarProducto(producto: ProductoCompleto, orden: number): Promise<void>;
  sembrarConvenio(convenio: Convenio, orden: number): Promise<void>;
}
