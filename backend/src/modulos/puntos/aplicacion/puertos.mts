/**
 * Puertos del módulo: lo que los casos de uso piden al exterior. No saben si detrás hay PostgreSQL,
 * otra base o una prueba en memoria; `modulo.mjs` conecta cada puerto con su adaptador.
 */
import type { Lectura, Tx } from '../../../comun/puertos.mjs';

export type { Actor, Auditar, Notificar, Parametros, Registrar, Transaccion, Tx } from '../../../comun/puertos.mjs';

/** Contrato de Accesos. */
export interface Personas {
  /** Reserva a la persona hasta el final de la transacción: dos operaciones suyas no se cruzan. */
  bloquear(id: number, tx: Tx): Promise<{ id: number; nombre: string } | undefined>;
}

/* ---------- Movimientos de puntos ---------- */
export interface NuevoMovimiento {
  /** Identifica el hecho que dio los puntos: la misma clave nunca se acredita dos veces (RNF-20). */
  clave: string;
  usuarioId: number;
  referidoId?: number | null;
  actividad: string;
  cantidad: number;
  fecha: string;
  detalle: string;
  campaniaId?: number | null;
  temporadaId: number | null;
  /** Si cuenta para insignias y retos; por defecto, sí. */
  cuentaLogro?: boolean;
}
export interface MovimientoDelHistorial {
  clave: string;
  actividad: string;
  cantidad: number;
  fecha: string;
  detalle: string | null;
}

export interface Movimientos {
  /** Devuelve false si ese movimiento ya estaba registrado. */
  agregar(movimiento: NuevoMovimiento, tx: Tx): Promise<boolean>;
  /** disponible: en la campaña de premios indicada; acumulado: todo lo ganado desde siempre; total: cuántos movimientos. */
  saldo(usuarioId: number, temporadaId: number, tx?: Tx): Promise<{ disponible: number; acumulado: number; total: number }>;
  /** Del más reciente al más antiguo. */
  historial(usuarioId: number, limite: number, salto: number): Promise<MovimientoDelHistorial[]>;
  /** Cuántas veces hizo la persona esa actividad, contando solo lo que vale como logro. */
  contar(usuarioId: number, actividad: string, rango?: { desde?: string | null; hasta?: string | null }, tx?: Tx): Promise<number>;
  /** Los primeros de la campaña entre quienes tienen perfil público, con su acumulado para el nivel. */
  ranking(temporadaId: number, limite: number): Promise<{ id: number; nombre: string; puntos: number; acumulado: number }[]>;
  /** Quienes tienen puntos por usar en esa campaña. */
  conSaldo(temporadaId: number): Promise<{ usuarioId: number; saldo: number }[]>;
  /** Quienes avanzaron en un reto y todavía no lo cumplen. */
  avanceDeReto(reto: Reto, rango: { desde: string; hasta: string }): Promise<{ usuarioId: number; n: number }[]>;
  /** Los puntos anteriores a las campañas de premios pasan a pertenecer a esta. */
  asignarTemporada(temporadaId: number, tx?: Tx): Promise<void>;
  /** Suma de todos los movimientos, de una persona o de toda la comunidad. */
  total(usuarioId?: number | null): Promise<number>;
  resumen(): Promise<{ otorgados: number; canjeados: number; porReferidos: number }>;
}

/* ---------- Campañas de premios ---------- */
export interface Temporada {
  id: number;
  nombre: string;
  inicio: string;
  fin: string;
  estado: 'ABIERTA' | 'CERRADA';
  cerradaEn: string | null;
}

export interface RepositorioTemporadas {
  abierta(tx?: Tx): Promise<Temporada | undefined>;
  /** Si ya hay una campaña abierta, no hace nada: nunca hay dos. */
  abrir(temporada: { nombre: string; inicio: string; fin: string }, tx?: Tx): Promise<void>;
  /** Devuelve la campaña, o undefined si otro proceso ya la cerró. */
  cerrar(id: number, fecha: string, tx?: Tx): Promise<{ id: number; nombre: string } | undefined>;
  /** De la más reciente a la más antigua, con los puntos que se otorgaron en cada una. */
  listar(): Promise<(Temporada & { otorgados: number })[]>;
}

/* ---------- Niveles, insignias y retos ---------- */
export interface DatosNivel {
  nombre: string;
  umbral: number;
  orden: number;
}
export type Nivel = DatosNivel & { id: number };

export interface DatosInsignia {
  nombre: string;
  descripcion: string;
  icono: string;
  tipoLogro: string;
  meta: number;
}
export type Insignia = DatosInsignia & { id: number; activa: boolean; creadoEn: string };

export interface DatosReto {
  titulo: string;
  descripcion: string;
  actividad: string;
  meta: number;
  puntos: number;
  inicio: string;
  fin: string;
}
export type Reto = DatosReto & { id: number; estado: 'ACTIVO' | 'FINALIZADO'; creadoEn: string };

export interface RepositorioLogros {
  /** De menor a mayor umbral. */
  niveles(tx?: Tx): Promise<Nivel[]>;
  reemplazarNiveles(escala: DatosNivel[], tx: Tx): Promise<void>;
  hayNiveles(): Promise<boolean>;

  hayInsignias(): Promise<boolean>;
  /** Todas, con cuántas personas ganaron cada una. */
  insignias(): Promise<(Insignia & { otorgadas: number })[]>;
  insigniasDe(usuarioId: number): Promise<{ id: number; nombre: string; descripcion: string; icono: string; fecha: string }[]>;
  crearInsignia(datos: DatosInsignia, fecha: string): Promise<Insignia>;
  activarInsignia(id: number, activa: boolean): Promise<Insignia | undefined>;
  /** Las activas que la persona aún no tiene. */
  insigniasPendientes(usuarioId: number, tx: Tx): Promise<Insignia[]>;
  /** Devuelve false si ya la tenía. */
  otorgarInsignia(insigniaId: number, usuarioId: number, fecha: string, tx: Tx): Promise<boolean>;

  /** Todos, con cuántas personas cumplieron cada uno. */
  retos(): Promise<(Reto & { cumplidos: number })[]>;
  retosActivos(): Promise<Reto[]>;
  /** Retos en curso ese día, con la fecha en que la persona lo cumplió (o null). */
  retosEnCurso(usuarioId: number, dia: string): Promise<(Reto & { cumplidoEn: string | null })[]>;
  /** Retos en curso ese día que la persona aún no cumple. */
  retosPorCumplir(usuarioId: number, dia: string, tx: Tx): Promise<Reto[]>;
  crearReto(datos: DatosReto, fecha: string): Promise<Reto>;
  /** Solo se editan y finalizan los retos activos; si no lo está, devuelve undefined. */
  editarReto(id: number, datos: DatosReto): Promise<Reto | undefined>;
  finalizarReto(id: number): Promise<Reto | undefined>;
  /** Devuelve false si ya estaba cumplido. */
  cumplirReto(retoId: number, usuarioId: number, fecha: string, tx: Tx): Promise<boolean>;
  /** RF-45-3: participantes y personas que completaron cada reto. */
  participacion(): Promise<{ nombre: string; tipo: string; participantes: number; completaron: number }[]>;
}

/* ---------- Premios, canjes, favoritos y metas ---------- */
export interface DatosPremio {
  nombre: string;
  descripcion: string;
  costo: number;
  stock: number;
  imagenId?: number | null;
}
export type Premio = DatosPremio & { id: number; imagenId: number | null; activo: boolean; creadoEn: string; actualizadoEn: string };

export interface Canje {
  id: number;
  codigo: string;
  premio: string;
  costo: number;
  estado: string;
}
export type CanjeCompleto = Canje & { usuarioId: number; premioId: number; creadoEn: string; actualizadoEn: string };

export interface RepositorioPremios {
  hayPremios(): Promise<boolean>;
  premio(id: number, tx?: Tx, lectura?: Lectura): Promise<Premio | undefined>;
  /** Para el equipo: todos, con cuántas veces se canjeó cada uno. */
  catalogoCompleto(): Promise<(Premio & { canjes: number })[]>;
  /** Para el socio: activos y con unidades, del más barato al más caro. */
  disponibles(usuarioId: number): Promise<(DatosPremio & { id: number; favorito: boolean })[]>;
  crear(datos: DatosPremio, fecha: string, tx?: Tx): Promise<Premio>;
  editar(id: number, datos: DatosPremio, fecha: string, tx: Tx): Promise<Premio>;
  activar(id: number, activo: boolean, fecha: string): Promise<Premio | undefined>;
  descontarStock(id: number, tx: Tx): Promise<void>;

  crearCanje(canje: { codigo: string; usuarioId: number; premio: Premio }, fecha: string, tx: Tx): Promise<Canje & { creadoEn: string }>;
  /** Reserva el canje hasta el final de la transacción. */
  canjeParaCambiar(id: number, tx: Tx): Promise<CanjeCompleto | undefined>;
  cambiarEstado(id: number, estado: string, fecha: string, tx: Tx): Promise<Canje>;
  /** Los últimos de la persona. */
  canjesDe(usuarioId: number): Promise<(Canje & { creadoEn: string; actualizadoEn: string })[]>;
  canjes(filtros: { desde?: string | null; hasta?: string | null; estado: string | null }, limite: number, salto: number):
    Promise<{ total: number; items: (Canje & { creadoEn: string; actualizadoEn: string; socio: string })[] }>;
  porEntregar(): Promise<number>;

  /** Cuántos favoritos tiene, sin contar el premio indicado. */
  contarFavoritos(usuarioId: number, excepto: number, tx: Tx): Promise<number>;
  guardarFavorito(usuarioId: number, premioId: number, fecha: string, tx: Tx): Promise<void>;
  quitarFavorito(usuarioId: number, premioId: number, tx?: Tx): Promise<void>;

  /** El premio elegido como meta, si sigue activo. */
  meta(usuarioId: number): Promise<{ id: number; nombre: string; costo: number } | undefined>;
  /** Elegir otra vez el mismo premio no reinicia su aviso. */
  elegirMeta(usuarioId: number, premioId: number, fecha: string): Promise<void>;
  /** Sin `premioId`, quita la meta que haya. */
  quitarMeta(usuarioId: number, premioId?: number | null, tx?: Tx): Promise<void>;
  metasSinAvisar(): Promise<{ usuarioId: number; creadoEn: string; id: number; nombre: string; costo: number }[]>;
  /** Devuelve false si ya se había avisado. */
  marcarMetaAvisada(usuarioId: number, premioId: number, fecha: string, tx: Tx): Promise<boolean>;
}
