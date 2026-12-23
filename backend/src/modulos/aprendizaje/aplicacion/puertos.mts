/**
 * Puertos del módulo: lo que los casos de uso piden al exterior. No saben si detrás hay PostgreSQL,
 * otra base o una prueba en memoria; `modulo.mjs` conecta cada puerto con su adaptador.
 */
import type { Lectura, Pagina, Tx } from '../../../comun/puertos.mjs';

export type { Actor, Notificar, Parametros, Registrar, Transaccion } from '../../../comun/puertos.mjs';

/** Lista u objeto guardado como texto JSON; los casos de uso lo leen con `json()`. */
export type Json = string;

/* ---------- Contratos de otros módulos ---------- */
/** Contrato de Puntos. Sin `importe`, vale el parámetro de Configuración. */
export type Acreditar = (
  origen: string, origenId: number, usuarioId: number, tx?: Tx, extra?: { importe?: number; detalle?: string },
) => Promise<unknown>;
/** Contrato de Accesos. */
export interface Personas {
  /** Reserva a la persona hasta el final de la transacción. */
  bloquear(usuarioId: number, tx?: Tx): Promise<unknown>;
}

/* ---------- Servicios externos ---------- */
export interface ServicioIA {
  disponible: boolean;
  proveedores: { nombre: string }[];
  generarJson(pedido: { sistema?: string; usuario: string; validar: (x: any) => any }): Promise<{ datos: any; proveedor: string; modelo: string }>;
}
/** Texto de un PDF, Word o .txt. */
export type LeerArchivo = (datos: Buffer, tipo: string) => Promise<string>;
export type CertificadoPdf = (datos: {
  nombre: string; capacitacion: string; fecha: string; codigo: string; puntaje: number; verificarEn: string;
}) => Buffer;
/** Imagen SVG que abre la dirección. */
export type CodigoQr = (destino: string) => Promise<string>;

/* ---------- Encuestas de satisfacción (HU-061) ---------- */
export type ActividadValorada = 'CAPACITACION' | 'TALLER';
/** Promedio de estrellas de cada actividad pedida. */
export type ValoracionDe = (actividad: ActividadValorada, ids: number[]) => Promise<(id: number) => { promedio: number; total: number }>;

export interface RepositorioValoraciones {
  completoCapacitacion(usuarioId: number, capacitacionId: number): Promise<boolean>;
  asistioTaller(usuarioId: number, tallerId: number): Promise<boolean>;
  /** Devuelve false si esa persona ya había respondido. */
  crear(valoracion: {
    actividad: string; actividadId: number; usuarioId: number; respuestas: number[]; comentario: string; fecha: string;
  }): Promise<boolean>;
  /** De la más reciente a la más antigua. */
  todas(): Promise<{ actividad: string; actividadId: number; respuestas: Json; comentario: string; fecha: string }[]>;
  de(actividad: ActividadValorada, ids: number[]): Promise<{ actividadId: number; respuestas: Json }[]>;
}

/* ---------- Trivia (HU-037, HU-038) ---------- */
export interface DatosPreguntaTrivia {
  enunciado: string;
  opciones: string[];
  correcta: number;
  explicacion: string;
  tema: string;
  dificultad: string;
}
export type PreguntaTrivia = Omit<DatosPreguntaTrivia, 'opciones'> & {
  id: number; opciones: Json; activa: boolean; creadoEn: string; actualizadoEn: string;
};
export interface RespuestaTrivia {
  opcion: number | null;
  correcta: boolean;
  aTiempo: boolean;
  en: string;
}
export interface PartidaTrivia {
  id: number;
  usuarioId: number;
  preguntas: Json;
  respuestas: Json;
  inicio: string;
  fin: string | null;
  aciertos: number | null;
  puntos: number | null;
}

export interface RepositorioTrivia {
  /** Sin tema o dificultad, no filtra por ese dato. Primero las activas. */
  preguntas(tema: string | null, dificultad: string | null): Promise<PreguntaTrivia[]>;
  crearPregunta(pregunta: DatosPreguntaTrivia, fecha: string): Promise<PreguntaTrivia>;
  editarPregunta(id: number, pregunta: DatosPreguntaTrivia, fecha: string): Promise<PreguntaTrivia | undefined>;
  activarPregunta(id: number, activa: boolean, fecha: string): Promise<PreguntaTrivia | undefined>;
  activas(tx: Tx): Promise<Pick<PreguntaTrivia, 'id' | 'enunciado' | 'opciones' | 'tema' | 'dificultad'>[]>;
  cuantasActivas(): Promise<number>;
  solucion(preguntaId: number, tx: Tx): Promise<{ correcta: number; explicacion: string }>;
  hayPreguntas(): Promise<boolean>;

  /** Partidas empezadas después de esa fecha, de la más antigua a la más reciente. */
  partidasDesde(usuarioId: number, desde: string, tx?: Tx): Promise<{ inicio: string }[]>;
  /** Las últimas partidas terminadas. */
  historial(usuarioId: number, limite: number): Promise<{ id: number; inicio: string; aciertos: number; puntos: number }[]>;
  /** Devuelve su id. */
  crearPartida(usuarioId: number, preguntas: number[], inicio: string, tx: Tx): Promise<number>;
  /** Reserva la partida hasta el final de la transacción; solo su dueño la encuentra. */
  bloquearPartida(id: number, usuarioId: number, tx: Tx): Promise<PartidaTrivia | undefined>;
  guardarRespuestas(id: number, respuestas: RespuestaTrivia[], tx: Tx): Promise<void>;
  terminar(id: number, resultado: { fin: string; aciertos: number; puntos: number }, tx: Tx): Promise<void>;
}

/* ---------- Juegos interactivos ---------- */
export interface DatosJuego {
  tipo: string;
  titulo: string;
  descripcion: string;
  tema: string;
  contenido: object;
}
export type Juego = Omit<DatosJuego, 'contenido'> & {
  id: number; contenido: Json; estado: string; generadoIA: boolean; creadoPor: number | null; creadoEn: string; actualizadoEn: string;
  publicadoEn: string | null;
};
export type JuegoEnLista = Pick<Juego, 'id' | 'tipo' | 'titulo' | 'descripcion' | 'tema'>;

export interface RepositorioJuegos {
  porId(id: number, tx?: Tx): Promise<Juego | undefined>;
  /** Para el equipo: todos, con cuántas partidas tiene cada uno. */
  todos(): Promise<(JuegoEnLista & Pick<Juego, 'estado' | 'generadoIA' | 'actualizadoEn'> & { partidas: number })[]>;
  /** Para el socio: los publicados, con su mejor resultado (de 0 a 1, o null si no jugó) y si ya ganó los puntos. */
  publicados(usuarioId: number): Promise<(JuegoEnLista & { mejor: number | null; ganado: boolean })[]>;
  yaGano(juegoId: number, usuarioId: number, tx?: Tx): Promise<boolean>;
  /** Sin estado, se guarda en BORRADOR. */
  crear(juego: DatosJuego, extra: { generadoIA: boolean; creadoPor: number | null; fecha: string; estado?: string }, tx?: Tx): Promise<Juego>;
  editar(id: number, juego: DatosJuego, extra: { generadoIA: boolean; fecha: string }): Promise<Juego>;
  cambiarEstado(id: number, estado: string, fecha: string): Promise<Juego>;
  /** Si el contenido de partida ya se agregó: no se vuelve a poner aunque el equipo lo borre. */
  sembrado(clave: string): Promise<boolean>;
  marcarSembrado(clave: string, tx: Tx): Promise<void>;
  /** Devuelve su id. */
  registrarPartida(
    partida: { juegoId: number; usuarioId: number; aciertos: number; total: number; puntos: number; fecha: string }, tx: Tx,
  ): Promise<number>;
}

/* ---------- Talleres (HU-041 a HU-043) ---------- */
export interface DatosTaller {
  titulo: string;
  descripcion: string;
  fecha: string;
  duracionMin: number;
  lugar: string;
  enlace: string | null;
  cupos: number;
  modalidad: string;
  facilitador: string;
  agenda: any[];
  portada: string | null;
}
export type Taller = Omit<DatosTaller, 'agenda'> & {
  id: number; agenda: Json; estado: string; creadoPor: number | null; creadoEn: string; actualizadoEn: string;
};
export type TallerDelSocio = Omit<DatosTaller, 'agenda' | 'enlace'> & {
  id: number; estado: string; inscritos: number; miEstado: string | null; miAsistencia: string | null; valorado: boolean;
};

export interface RepositorioTalleres {
  porId(id: number, tx?: Tx, lectura?: Lectura): Promise<Taller | undefined>;
  /** Cuántas personas están inscritas. */
  inscritos(id: number, tx?: Tx): Promise<number>;
  /** Para el equipo: todos, con inscritos y asistentes. */
  todos(): Promise<(Taller & { inscritos: number; asistentes: number })[]>;
  /** Para el socio: los próximos publicados y los suyos desde `desde`, con su inscripción. */
  delSocio(usuarioId: number, ahora: string, desde: string): Promise<TallerDelSocio[]>;
  inscripcion(tallerId: number, usuarioId: number, tx?: Tx): Promise<{ estado: string; asistencia: string | null } | undefined>;
  valoro(tallerId: number, usuarioId: number): Promise<boolean>;
  crear(taller: DatosTaller, creadoPor: number, fecha: string): Promise<Taller>;
  editar(id: number, taller: DatosTaller, fecha: string, tx: Tx): Promise<Taller>;
  /** Cancela el taller, anula sus inscripciones y devuelve a quiénes hay que avisar. */
  cancelar(id: number, fecha: string, tx: Tx): Promise<number[]>;
  inscribir(tallerId: number, usuarioId: number, fecha: string, tx: Tx): Promise<void>;
  /** Devuelve false si no estaba inscrito. */
  anular(tallerId: number, usuarioId: number, tx: Tx): Promise<boolean>;
  listaDeInscritos(tallerId: number): Promise<{ id: number; nombre: string; asistencia: string | null }[]>;
  /** Devuelve false si esa persona no está inscrita. */
  marcarAsistencia(tallerId: number, usuarioId: number, asistio: boolean, tx: Tx): Promise<boolean>;
  publicadosEntre(desde: string, hasta: string): Promise<Taller[]>;
  inscritosIds(tallerId: number): Promise<number[]>;
}

/* ---------- Capacitaciones (HU-039, HU-040) ---------- */
export interface DatosCapacitacion {
  titulo: string;
  descripcion: string;
  tema: string;
  nivel: string;
  duracionMin: number;
  puntajeMinimo: number;
  aleatorio: boolean;
  mostrarRespuestas: boolean;
  portada: string | null;
  aprendizajes: string[];
  requisitos: string[];
}
export type Capacitacion = Omit<DatosCapacitacion, 'aprendizajes' | 'requisitos'> & {
  id: number; aprendizajes: Json; requisitos: Json; estado: string; generadoIA: boolean; creadoPor: number | null;
  creadoEn: string; actualizadoEn: string; publicadaEn: string | null;
};
export interface DatosModulo {
  titulo: string;
  descripcion: string;
}
export type ModuloCapacitacion = DatosModulo & { id: number; capacitacionId: number; orden: number };
export interface DatosLeccion {
  tipo: string;
  titulo: string;
  url?: string | null;
  archivoId?: number | null;
  contenido?: string | null;
  transcripcion: string;
  minutos: number;
}
export interface Leccion {
  id: number;
  capacitacionId: number;
  moduloId: number | null;
  tipo: string;
  titulo: string;
  url: string | null;
  archivoId: number | null;
  contenido: string | null;
  transcripcion: string;
  minutos: number;
  orden: number;
}
export interface DatosPregunta {
  tipo: string;
  enunciado: string;
  opciones: string[];
  correctas: number[];
  tema: string;
  explicacion: string;
}
export type Pregunta = Omit<DatosPregunta, 'opciones' | 'correctas'> & {
  id: number; capacitacionId: number; moduloId: number | null; opciones: Json; correctas: Json; orden: number;
};
/** Capacitación completa hecha con IA. */
export interface CapacitacionGenerada {
  capacitacion: { titulo: string; descripcion: string; tema: string; nivel: string; aprendizajes: string[] };
  modulos: (DatosModulo & { lecciones: { titulo: string; contenido: string; minutos: number }[]; preguntas: DatosPregunta[] })[];
  final: DatosPregunta[];
  minutos: number;
  creadoPor: number;
  fecha: string;
}
export interface Certificado {
  codigo: string;
  puntaje: number;
  fecha: string;
}

export interface RepositorioCapacitaciones {
  /** La capacitación con sus módulos, lecciones (con el archivo, si tiene) y preguntas; null si no existe. */
  completa(id: number, tx?: Tx): Promise<{
    capacitacion: Capacitacion;
    modulos: ModuloCapacitacion[];
    materiales: (Leccion & { archivoNombre: string | null; archivoTipo: string | null })[];
    preguntas: Pregunta[];
  } | null>;
  publicada(id: number): Promise<{ titulo: string } | undefined>;
  /** Para el equipo: todas, con su tamaño y resultados. */
  todas(): Promise<(Capacitacion & { modulos: number; lecciones: number; preguntas: number; participantes: number; aprobados: number })[]>;
  /** Para el socio: las publicadas, con el código de su certificado y si está inscrito. */
  catalogo(usuarioId: number, limite: number, salto: number): Promise<Pagina<
    Pick<Capacitacion, 'id' | 'titulo' | 'descripcion' | 'tema' | 'nivel' | 'portada' | 'duracionMin' | 'puntajeMinimo'>
    & { certificado: string | null; inscrito: boolean; modulos: number; estudiantes: number }
  >>;
  /** Cuántas personas están inscritas. */
  estudiantes(id: number): Promise<number>;
  valorada(id: number, usuarioId: number): Promise<boolean>;
  crear(capacitacion: DatosCapacitacion, creadoPor: number, fecha: string): Promise<Capacitacion>;
  editar(id: number, capacitacion: DatosCapacitacion, fecha: string): Promise<Capacitacion | undefined>;
  cambiarEstado(id: number, estado: string, fecha: string): Promise<Capacitacion>;
  /** Guarda en BORRADOR, todo o nada. Devuelve su id. */
  guardarGenerada(generada: CapacitacionGenerada): Promise<number>;

  /* Módulos, lecciones y preguntas. Lo que se quita se devuelve, o undefined si no existía */
  modulo(id: number, moduloId: number, tx?: Tx): Promise<ModuloCapacitacion | undefined>;
  agregarModulo(id: number, modulo: DatosModulo, fecha: string): Promise<ModuloCapacitacion>;
  editarModulo(id: number, moduloId: number, modulo: DatosModulo): Promise<ModuloCapacitacion | undefined>;
  quitarModulo(id: number, moduloId: number): Promise<{ titulo: string } | undefined>;
  archivoExiste(archivoId: number): Promise<boolean>;
  agregarLeccion(id: number, moduloId: number, leccion: DatosLeccion, fecha: string): Promise<Leccion>;
  quitarLeccion(id: number, leccionId: number): Promise<{ titulo: string } | undefined>;
  /** Sin módulo, la pregunta va a la prueba final. */
  agregarPregunta(id: number, moduloId: number | null, pregunta: DatosPregunta, fecha: string): Promise<Pregunta>;
  quitarPregunta(id: number, preguntaId: number): Promise<{ enunciado: string } | undefined>;

  /* Avance del socio */
  inscripcion(usuarioId: number, id: number, tx?: Tx, lectura?: Lectura):
    Promise<{ capacitacionId: number; usuarioId: number; completadas: Json; modulosAprobados: Json; creadoEn: string; actualizadoEn: string } | undefined>;
  /** Devuelve false si ya estaba inscrito. */
  inscribir(id: number, usuarioId: number, fecha: string): Promise<boolean>;
  guardarAvance(id: number, usuarioId: number, avance: { completadas: number[]; modulosAprobados: number[] }, fecha: string, tx: Tx): Promise<void>;
  registrarIntento(intento: {
    id: number; moduloId: number | null; usuarioId: number; respuestas: object; puntaje: number; aprobado: boolean; temasRevisar: string[]; fecha: string;
  }, tx: Tx): Promise<void>;

  /* Certificados */
  certificado(usuarioId: number, id: number, tx?: Tx): Promise<Certificado | undefined>;
  /** Devuelve false si ya tenía certificado: los puntos solo se dan la primera vez. */
  certificar(certificado: Certificado & { usuarioId: number; id: number }, tx: Tx): Promise<boolean>;
  certificadosDe(usuarioId: number):
    Promise<(Certificado & { capacitacionId: number; titulo: string; tema: string; portada: string | null })[]>;
  /** Para el PDF: solo su dueño lo descarga. */
  certificadoDe(codigo: string, usuarioId: number): Promise<(Certificado & { titulo: string; nombre: string }) | undefined>;
  /** Para la verificación pública. */
  porCodigo(codigo: string): Promise<{ fecha: string; titulo: string; nombre: string } | undefined>;
}

/* ---------- Archivos que sirven de fuente a la IA; se guardan solo 24 horas ---------- */
export interface RepositorioFuentesIA {
  olvidarAnteriores(fecha: string): Promise<void>;
  /** Devuelve su id. */
  guardar(nombre: string, texto: string, creadoPor: number, fecha: string): Promise<number>;
  /** Solo quien la subió puede usarla. */
  de(id: number, usuarioId: number): Promise<{ nombre: string; texto: string } | undefined>;
}

/** Cifras para el tablero y las portadas: los demás módulos las reciben por este contrato. */
export interface Reportes {
  inscripcionesTaller(): Promise<number>;
  /** RF-45-3: participantes y personas que completaron la trivia y cada juego. */
  participacion(): Promise<{ nombre: string; tipo: string; participantes: number; completaron: number }[]>;
  contenidos(): Promise<{ juegos: number; capacitaciones: number; talleres: number; borradores: number }>;
  recientes(limite: number): Promise<{ tipo: string; titulo: string; estado: string; fecha: string }[]>;
  proximosTalleres(limite: number): Promise<{ id: number; titulo: string; fecha: string; lugar: string; modalidad: string }[]>;
  /** Partidas e inscripciones de cada uno de los últimos 7 días. */
  participacionSemanal(): Promise<{ dia: string; total: number }[]>;
}
