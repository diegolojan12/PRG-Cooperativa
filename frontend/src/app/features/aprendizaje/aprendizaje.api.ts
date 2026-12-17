import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

export interface PreguntaTrivia {
  id: number;
  enunciado: string;
  opciones: string[];
  correcta?: number;
  explicacion?: string;
  tema: string;
  dificultad: string;
  activa?: boolean;
}
export interface EstadoTrivia {
  restantes: number;
  maximo: number;
  proxima: string | null;
  disponible: boolean;
  preguntas: number;
  segundos: number;
  puntosMaximos: number;
  historial: { id: number; inicio: string; aciertos: number; puntos: number }[];
}
export interface Partida {
  id: number;
  inicio: string;
  segundos: number;
  preguntas: PreguntaTrivia[];
}
export interface Material {
  id: number;
  tipo: 'VIDEO' | 'PDF' | 'ENLACE' | 'TEXTO';
  titulo: string;
  url: string | null;
  archivoId: number | null;
  archivoNombre?: string | null;
  contenido: string | null;
  transcripcion: string;
}
export interface PreguntaCurso {
  id: number;
  tipo: 'UNICA' | 'MULTIPLE' | 'VF' | 'ABIERTA';
  enunciado: string;
  opciones: string[];
  correctas?: number[];
  tema: string;
  moduloId?: number | null;
  explicacion?: string;
}
/** Módulo tal como lo ve el gestor (con lecciones y preguntas completas). */
export interface ModuloGestion {
  id: number;
  titulo: string;
  descripcion: string;
  orden: number;
  lecciones: (Material & { minutos: number; moduloId: number })[];
  preguntas: PreguntaCurso[];
}
export interface Capacitacion {
  id: number;
  titulo: string;
  descripcion: string;
  tema: string;
  duracionMin: number;
  estado?: 'BORRADOR' | 'PUBLICADA' | 'INACTIVA';
  puntajeMinimo: number;
  aleatorio?: boolean;
  mostrarRespuestas?: boolean;
  certificado?: string | { codigo: string; puntaje: number; fecha: string } | null;
  mejorPuntaje?: number | null;
  nivel?: string;
  portada?: string | null;
  inscrito?: boolean;
  porcentaje?: number;
  modulos?: number | ModuloGestion[];
  estudiantes?: number;
  valoracion?: Valoracion;
  aprendizajes?: string[];
  requisitos?: string[];
  final?: PreguntaCurso[];
  materiales?: Material[];
  preguntas?: PreguntaCurso[];
  intentosRestantes?: number;
  proximoIntento?: string | null;
  valorada?: boolean;
  encuesta?: string[];
  faltan?: string[];
  participantes?: number;
  aprobados?: number;
  lecciones?: number;
  generadoIA?: boolean;
}
export interface Valoracion {
  promedio: number;
  total: number;
}
export interface Leccion {
  id: number;
  tipo: 'VIDEO' | 'PDF' | 'ENLACE' | 'TEXTO';
  titulo: string;
  minutos: number;
  url?: string | null;
  archivoId?: number | null;
  archivoNombre?: string | null;
  contenido?: string | null;
  transcripcion?: string;
}
export interface ModuloCurso {
  id: number;
  titulo: string;
  descripcion: string;
  minutos: number;
  lecciones: Leccion[];
  numPreguntas: number;
  preguntas: PreguntaCurso[];
}
export interface Progreso {
  completadas: number[];
  modulosAprobados: number[];
  finalAprobado: boolean;
  porcentaje: number;
}
export interface CertificadoCurso {
  codigo: string;
  puntaje: number;
  fecha: string;
}
export type TipoJuego = 'CLASIFICA' | 'PAREJAS' | 'SIMULADOR';
export type EstadoJuego = 'BORRADOR' | 'PUBLICADO' | 'INACTIVO';
export interface ContenidoClasifica {
  canastas: { nombre: string }[];
  tarjetas: { texto: string; canasta: number; explicacion: string }[];
}
export interface ContenidoParejas {
  parejas: { concepto: string; definicion: string }[];
}
export interface Efecto {
  dinero: number;
  ahorro: number;
  deuda: number;
}
export interface OpcionSimulador {
  texto: string;
  efecto: Efecto;
  recomendada: boolean;
  explicacion: string;
}
export interface ContenidoSimulador {
  personaje: string;
  ingreso: number;
  situaciones: { titulo: string; texto: string; opciones: OpcionSimulador[] }[];
}
export type ContenidoJuego = ContenidoClasifica | ContenidoParejas | ContenidoSimulador;
export interface JuegoResumen {
  id: number;
  tipo: TipoJuego;
  titulo: string;
  descripcion: string;
  tema: string;
  estado?: EstadoJuego;
  generadoIA?: boolean;
  partidas?: number;
  actualizadoEn?: string;
  mejor?: number | null;
  ganado?: boolean;
}
export interface Juego extends JuegoResumen {
  contenido: ContenidoJuego;
  puntos?: number;
}
export interface ListaJuegos {
  gestion: boolean;
  items: JuegoResumen[];
  tipos: Record<TipoJuego, string>;
  temas?: string[];
  puntos: number;
}
export interface BorradorJuego {
  tipo?: TipoJuego;
  titulo: string;
  descripcion: string;
  tema: string;
  contenido: ContenidoJuego;
  generadoIA?: boolean;
  proveedor?: string;
  modelo?: string;
}
/** Fuente del borrador: una capacitación existente o un archivo subido. */
export interface FuenteIA {
  capacitacionId?: number;
  fuenteId?: number;
}
/** Certificado en la lista «Mis certificados». */
export interface MiCertificado extends CertificadoCurso {
  capacitacionId: number;
  titulo: string;
  tema: string;
  portada: string | null;
}
/** Capacitación vista por el socio: temario siempre; contenido y preguntas al inscribirse. */
export interface Curso {
  id: number;
  titulo: string;
  descripcion: string;
  tema: string;
  nivel: string;
  portada: string | null;
  duracionMin: number;
  puntajeMinimo: number;
  aprendizajes: string[];
  requisitos: string[];
  mostrarRespuestas: boolean;
  valoracion: Valoracion;
  estudiantes: number;
  puntos: number;
  incluye: { videos: number; lecturas: number; descargables: number; enlaces: number; evaluaciones: number };
  modulos: ModuloCurso[];
  final: { numPreguntas: number; preguntas: PreguntaCurso[] };
  inscrito: boolean;
  progreso: Progreso;
  certificado: CertificadoCurso | null;
  valorada: boolean;
  encuesta: string[];
}
export interface ResultadoIntento {
  moduloId: number | null;
  puntaje: number;
  minimo: number;
  aprobado: boolean;
  aciertos: number;
  total: number;
  temasRevisar: string[];
  puntos: number;
  certificado: CertificadoCurso | null;
  detalle?: { id: number; correcta?: boolean; abierta?: boolean; elegidas?: number[]; correctas?: number[]; explicacion?: string }[];
  progreso: Progreso;
}
export interface Taller {
  id: number;
  titulo: string;
  descripcion: string;
  fecha: string;
  duracionMin: number;
  lugar: string;
  enlace: string | null;
  cupos: number;
  estado: 'PUBLICADO' | 'CANCELADO';
  inscritos: number | string;
  asistentes?: number | string;
  libres?: number;
  miEstado?: 'INSCRITO' | 'ANULADA' | null;
  miAsistencia?: 'ASISTIO' | 'NO_ASISTIO' | null;
  valorado?: boolean;
  puedeAnular?: boolean;
  modalidad?: 'PRESENCIAL' | 'VIRTUAL';
  facilitador?: string;
  portada?: string | null;
  agenda?: string[];
  valoracion?: Valoracion;
  encuesta?: string[];
}

/** Capacitaciones, talleres, trivia, juegos y borradores con IA. */
@Injectable({ providedIn: 'root' })
export class AprendizajeApi {
  private http = inject(HttpClient);

  preguntasTrivia = (filtros: Record<string, string>) =>
    this.http.get<{ items: PreguntaTrivia[]; temas: string[]; dificultades: string[]; activas: number }>('/api/v1/trivia/preguntas', { params: filtros });
  guardarPregunta = (datos: object, id?: number) =>
    id ? this.http.put<PreguntaTrivia>(`/api/v1/trivia/preguntas/${id}`, datos) : this.http.post<PreguntaTrivia>('/api/v1/trivia/preguntas', datos);
  activarPregunta = (id: number, activa: boolean) => this.http.patch(`/api/v1/trivia/preguntas/${id}/estado`, { activa });
  estadoTrivia = () => this.http.get<EstadoTrivia>('/api/v1/trivia/estado');
  nuevaPartida = () => this.http.post<Partida>('/api/v1/trivia/partidas', {});
  responder = (id: number, indice: number, opcion: number | null) =>
    this.http.post<{ correcta: boolean; aTiempo: boolean; respuesta: number; explicacion: string; restantes: number }>(`/api/v1/trivia/partidas/${id}/respuestas`, { indice, opcion });
  terminarPartida = (id: number) => this.http.post<{ aciertos: number; total: number; puntos: number }>(`/api/v1/trivia/partidas/${id}/fin`, {});
  capacitaciones = (pagina = 1) =>
    this.http.get<{ gestion: boolean; items: Capacitacion[]; total?: number; pagina?: number; porPagina?: number; puntos?: number; temas?: string[]; tiposMaterial?: Record<string, string>; tiposPregunta?: Record<string, string> }>(
      '/api/v1/capacitaciones', { params: { pagina: String(pagina) } },
    );
  capacitacion = (id: number) => this.http.get<Capacitacion>(`/api/v1/capacitaciones/${id}`);
  guardarCapacitacion = (datos: object, id?: number) =>
    id ? this.http.put<Capacitacion>(`/api/v1/capacitaciones/${id}`, datos) : this.http.post<Capacitacion>('/api/v1/capacitaciones', datos);
  estadoCapacitacion = (id: number, estado: string, revisado = false) => this.http.patch<Capacitacion>(`/api/v1/capacitaciones/${id}/estado`, { estado, revisado });
  agregarMaterial = (id: number, datos: object) => this.http.post<Material>(`/api/v1/capacitaciones/${id}/materiales`, datos);
  quitarMaterial = (id: number, mid: number) => this.http.delete(`/api/v1/capacitaciones/${id}/materiales/${mid}`);
  agregarPregunta = (id: number, datos: object) => this.http.post<PreguntaCurso>(`/api/v1/capacitaciones/${id}/preguntas`, datos);
  quitarPregunta = (id: number, pid: number) => this.http.delete(`/api/v1/capacitaciones/${id}/preguntas/${pid}`);
  subirArchivo = (archivo: File) =>
    this.http.post<{ id: number; nombre: string }>('/api/v1/archivos', archivo, {
      headers: { 'Content-Type': archivo.type || 'application/octet-stream', 'X-Nombre-Archivo': encodeURIComponent(archivo.name) },
    });
  curso = (id: number) => this.http.get<Curso>(`/api/v1/capacitaciones/${id}`);
  inscribirseCurso = (id: number) => this.http.post<{ ok: boolean }>(`/api/v1/capacitaciones/${id}/inscripcion`, {});
  completarLeccion = (id: number, leccionId: number) => this.http.post<Progreso>(`/api/v1/capacitaciones/${id}/lecciones/${leccionId}/completar`, {});
  rendir = (id: number, moduloId: number | null, respuestas: Record<number, unknown>) =>
    this.http.post<ResultadoIntento>(`/api/v1/capacitaciones/${id}/intentos`, { moduloId, respuestas });
  guardarModulo = (id: number, datos: object, moduloId?: number) =>
    moduloId ? this.http.put<ModuloGestion>(`/api/v1/capacitaciones/${id}/modulos/${moduloId}`, datos) : this.http.post<ModuloGestion>(`/api/v1/capacitaciones/${id}/modulos`, datos);
  quitarModulo = (id: number, moduloId: number) => this.http.delete(`/api/v1/capacitaciones/${id}/modulos/${moduloId}`);
  juegos = () => this.http.get<ListaJuegos>('/api/v1/juegos');
  juego = (id: number) => this.http.get<Juego & { ganado: boolean }>(`/api/v1/juegos/${id}`);
  guardarJuego = (datos: object, id?: number) => (id ? this.http.put<Juego>(`/api/v1/juegos/${id}`, datos) : this.http.post<Juego>('/api/v1/juegos', datos));
  estadoJuego = (id: number, estado: EstadoJuego, revisado = false) => this.http.patch<Juego>(`/api/v1/juegos/${id}/estado`, { estado, revisado });
  jugarJuego = (id: number, respuestas: number[], intentos?: number) =>
    this.http.post<{ aciertos: number; total: number; puntos: number; yaGanado: boolean }>(`/api/v1/juegos/${id}/partidas`, { respuestas, intentos });
  estadoIA = () => this.http.get<{ disponible: boolean; proveedores: string[] }>('/api/v1/ia/estado');
  subirFuenteIA = (archivo: File) =>
    this.http.post<{ id: number; nombre: string; caracteres: number; recortado: boolean }>('/api/v1/ia/fuentes', archivo, {
      headers: { 'Content-Type': archivo.type || 'text/plain', 'X-Nombre-Archivo': encodeURIComponent(archivo.name) },
    });
  borradorJuego = (datos: FuenteIA & { tipo: TipoJuego; tema: string; cantidad?: number }) => this.http.post<BorradorJuego>('/api/v1/ia/borradores/juego', datos);
  borradorTrivia = (datos: FuenteIA & { tema: string; dificultad: string; cantidad: number }) =>
    this.http.post<{ preguntas: { enunciado: string; opciones: string[]; correcta: number; explicacion: string; tema: string; dificultad: string }[]; proveedor: string; modelo: string }>(
      '/api/v1/ia/borradores/trivia',
      datos,
    );
  borradorTaller = (titulo: string, notas: string) => this.http.post<{ descripcion: string; agenda: string[]; proveedor: string }>('/api/v1/ia/borradores/taller', { titulo, notas });
  capacitacionIA = (datos: FuenteIA & { tema: string; nivel: string; modulos: number }) =>
    this.http.post<{ id: number; titulo: string; modulos: number; proveedor: string; modelo: string }>('/api/v1/ia/capacitaciones', datos);
  misCertificados = () => this.http.get<{ items: MiCertificado[] }>('/api/v1/certificados');
  verificarCertificado = (codigo: string) =>
    this.http.get<{ valido: boolean; codigo: string; nombre?: string; capacitacion?: string; fecha?: string }>(`/api/v1/certificados/verificar/${encodeURIComponent(codigo)}`);
  talleres = () => this.http.get<{ gestion: boolean; items: Taller[]; encuesta?: string[] }>('/api/v1/talleres');
  taller = (id: number) => this.http.get<Taller>(`/api/v1/talleres/${id}`);
  guardarTaller = (datos: object, id?: number) => (id ? this.http.put<Taller>(`/api/v1/talleres/${id}`, datos) : this.http.post<Taller>('/api/v1/talleres', datos));
  cancelarTaller = (id: number) => this.http.patch(`/api/v1/talleres/${id}/cancelar`, {});
  inscribirse = (id: number) => this.http.post(`/api/v1/talleres/${id}/inscripcion`, {});
  anularInscripcion = (id: number) => this.http.delete(`/api/v1/talleres/${id}/inscripcion`);
  inscritos = (id: number) =>
    this.http.get<{ taller: Taller; puedeMarcar: boolean; items: { id: number; nombre: string; asistencia: string | null }[] }>(`/api/v1/talleres/${id}/inscritos`);
  guardarAsistencia = (id: number, asistencia: { usuarioId: number; asistio: boolean }[]) =>
    this.http.put<{ marcados: number; asistentes: number }>(`/api/v1/talleres/${id}/asistencia`, { asistencia });
  valorar = (actividad: 'CAPACITACION' | 'TALLER', actividadId: number, respuestas: number[], comentario: string) =>
    this.http.post('/api/v1/valoraciones', { actividad, actividadId, respuestas, comentario });
  resumenValoraciones = () =>
    this.http.get<{ preguntas: string[]; items: { actividad: string; actividadId: number; respuestas: number; promedios: number[]; comentarios: string[] }[] }>('/api/v1/valoraciones/resumen');
}
