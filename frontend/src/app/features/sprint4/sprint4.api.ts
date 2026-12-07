import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';

/* ---------- Tipos (contrato de backend/src/sprint4.mjs) ---------- */
export interface Nivel {
  id?: number;
  nombre: string;
  umbral: number;
}
export interface Temporada {
  id: number;
  nombre: string;
  inicio: string;
  fin: string;
  ultimoDia: string;
  diasRestantes: number;
}
export interface InsigniaObtenida {
  id: number;
  nombre: string;
  descripcion: string;
  icono: string;
  fecha: string;
}
export interface ResumenPuntos {
  disponible: number;
  acumulado: number;
  nivel: { actual: Nivel | null; siguiente: Nivel | null; faltan: number; progreso: number };
  temporada: Temporada;
  insignias: InsigniaObtenida[];
}
export interface FilaRanking {
  posicion: number;
  nombre: string;
  puntos: number;
  nivel: string;
  yo: boolean;
}
export interface Inicio {
  saldo: number;
  acumulado: number;
  nivel: string | null;
  siguiente: string | null;
  faltan: number;
  progreso: number;
  sinLeer: number;
  verificada: boolean;
  temporada: Temporada;
  atencionPreferente: boolean;
}
export interface Reto {
  id: number;
  titulo: string;
  descripcion: string;
  actividad: string;
  actividadNombre?: string;
  meta: number;
  puntos: number;
  inicio: string;
  fin: string;
  estado: 'ACTIVO' | 'FINALIZADO';
  avance?: number;
  hechos?: number;
  cumplido?: boolean;
  diasRestantes?: number;
  cumplidos?: number;
}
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
/* ---------- Juegos interactivos y borradores con IA ---------- */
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
export interface Producto {
  clave: string;
  nombre: string;
  tipo: 'AHORRO' | 'INVERSION' | 'CREDITO';
  icono: string;
  resumen: string;
  condiciones: string;
}
export interface Solicitud {
  id: number;
  producto: string;
  productoNombre?: string;
  canal: string;
  horario: string;
  mensaje?: string;
  estado: string;
  creadoEn: string;
  actualizadoEn: string;
  nombre?: string;
  correo?: string;
  celular?: string;
  provincia?: string;
  asesorNombre?: string | null;
  notas?: { fecha: string; autor: string; estado: string; nota: string }[];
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

/** Cliente HTTP de las funcionalidades del Sprint 4. */
@Injectable({ providedIn: 'root' })
export class Sprint4Api {
  private http = inject(HttpClient);

  resumenPuntos = () => this.http.get<ResumenPuntos>('/api/puntos/resumen');
  ranking = () => this.http.get<{ temporada: string; items: FilaRanking[]; perfilPublico: boolean }>('/api/ranking');
  inicio = () => this.http.get<Inicio>('/api/inicio');
  niveles = () => this.http.get<Nivel[]>('/api/niveles');
  guardarNiveles = (niveles: Nivel[]) => this.http.put<Nivel[]>('/api/niveles', { niveles });
  insignias = () =>
    this.http.get<{ items: (InsigniaObtenida & { tipoLogro: string; meta: number; activa: boolean; otorgadas: number })[]; tipos: Record<string, string>; iconos: string[] }>('/api/insignias');
  crearInsignia = (datos: object) => this.http.post('/api/insignias', datos);
  activarInsignia = (id: number, activa: boolean) => this.http.patch(`/api/insignias/${id}`, { activa });
  ajustarPuntos = (usuarioId: number, cantidad: number, motivo: string) =>
    this.http.post<{ anterior: number; nuevo: number }>(`/api/usuarios/${usuarioId}/ajuste-puntos`, { cantidad, motivo });

  retos = () => this.http.get<{ gestion: boolean; items: Reto[]; actividades?: Record<string, string> }>('/api/retos');
  guardarReto = (datos: object, id?: number) => (id ? this.http.put<Reto>(`/api/retos/${id}`, datos) : this.http.post<Reto>('/api/retos', datos));
  finalizarReto = (id: number) => this.http.patch<Reto>(`/api/retos/${id}/finalizar`, {});

  preguntasTrivia = (filtros: Record<string, string>) =>
    this.http.get<{ items: PreguntaTrivia[]; temas: string[]; dificultades: string[]; activas: number }>('/api/trivia/preguntas', { params: filtros });
  guardarPregunta = (datos: object, id?: number) =>
    id ? this.http.put<PreguntaTrivia>(`/api/trivia/preguntas/${id}`, datos) : this.http.post<PreguntaTrivia>('/api/trivia/preguntas', datos);
  activarPregunta = (id: number, activa: boolean) => this.http.patch(`/api/trivia/preguntas/${id}/estado`, { activa });
  estadoTrivia = () => this.http.get<EstadoTrivia>('/api/trivia/estado');
  nuevaPartida = () => this.http.post<Partida>('/api/trivia/partidas', {});
  responder = (id: number, indice: number, opcion: number | null) =>
    this.http.post<{ correcta: boolean; aTiempo: boolean; respuesta: number; explicacion: string; restantes: number }>(`/api/trivia/partidas/${id}/respuestas`, { indice, opcion });
  terminarPartida = (id: number) => this.http.post<{ aciertos: number; total: number; puntos: number }>(`/api/trivia/partidas/${id}/fin`, {});

  capacitaciones = (pagina = 1) =>
    this.http.get<{ gestion: boolean; items: Capacitacion[]; total?: number; pagina?: number; porPagina?: number; puntos?: number; temas?: string[]; tiposMaterial?: Record<string, string>; tiposPregunta?: Record<string, string> }>(
      '/api/capacitaciones', { params: { pagina: String(pagina) } },
    );
  capacitacion = (id: number) => this.http.get<Capacitacion>(`/api/capacitaciones/${id}`);
  guardarCapacitacion = (datos: object, id?: number) =>
    id ? this.http.put<Capacitacion>(`/api/capacitaciones/${id}`, datos) : this.http.post<Capacitacion>('/api/capacitaciones', datos);
  estadoCapacitacion = (id: number, estado: string, revisado = false) => this.http.patch<Capacitacion>(`/api/capacitaciones/${id}/estado`, { estado, revisado });
  agregarMaterial = (id: number, datos: object) => this.http.post<Material>(`/api/capacitaciones/${id}/materiales`, datos);
  quitarMaterial = (id: number, mid: number) => this.http.delete(`/api/capacitaciones/${id}/materiales/${mid}`);
  agregarPregunta = (id: number, datos: object) => this.http.post<PreguntaCurso>(`/api/capacitaciones/${id}/preguntas`, datos);
  quitarPregunta = (id: number, pid: number) => this.http.delete(`/api/capacitaciones/${id}/preguntas/${pid}`);
  subirArchivo = (archivo: File) =>
    this.http.post<{ id: number; nombre: string }>('/api/archivos', archivo, {
      headers: { 'Content-Type': archivo.type || 'application/octet-stream', 'X-Nombre-Archivo': encodeURIComponent(archivo.name) },
    });
  curso = (id: number) => this.http.get<Curso>(`/api/capacitaciones/${id}`);
  inscribirseCurso = (id: number) => this.http.post<{ ok: boolean }>(`/api/capacitaciones/${id}/inscripcion`, {});
  completarLeccion = (id: number, leccionId: number) => this.http.post<Progreso>(`/api/capacitaciones/${id}/lecciones/${leccionId}/completar`, {});
  rendir = (id: number, moduloId: number | null, respuestas: Record<number, unknown>) =>
    this.http.post<ResultadoIntento>(`/api/capacitaciones/${id}/intentos`, { moduloId, respuestas });
  guardarModulo = (id: number, datos: object, moduloId?: number) =>
    moduloId ? this.http.put<ModuloGestion>(`/api/capacitaciones/${id}/modulos/${moduloId}`, datos) : this.http.post<ModuloGestion>(`/api/capacitaciones/${id}/modulos`, datos);
  quitarModulo = (id: number, moduloId: number) => this.http.delete(`/api/capacitaciones/${id}/modulos/${moduloId}`);
  juegos = () => this.http.get<ListaJuegos>('/api/juegos');
  juego = (id: number) => this.http.get<Juego & { ganado: boolean }>(`/api/juegos/${id}`);
  guardarJuego = (datos: object, id?: number) => (id ? this.http.put<Juego>(`/api/juegos/${id}`, datos) : this.http.post<Juego>('/api/juegos', datos));
  estadoJuego = (id: number, estado: EstadoJuego, revisado = false) => this.http.patch<Juego>(`/api/juegos/${id}/estado`, { estado, revisado });
  jugarJuego = (id: number, respuestas: number[], intentos?: number) =>
    this.http.post<{ aciertos: number; total: number; puntos: number; yaGanado: boolean }>(`/api/juegos/${id}/partidas`, { respuestas, intentos });
  estadoIA = () => this.http.get<{ disponible: boolean; proveedores: string[] }>('/api/ia/estado');
  subirFuenteIA = (archivo: File) =>
    this.http.post<{ id: number; nombre: string; caracteres: number; recortado: boolean }>('/api/ia/fuentes', archivo, {
      headers: { 'Content-Type': archivo.type || 'text/plain', 'X-Nombre-Archivo': encodeURIComponent(archivo.name) },
    });
  borradorJuego = (datos: FuenteIA & { tipo: TipoJuego; tema: string; cantidad?: number }) => this.http.post<BorradorJuego>('/api/ia/borradores/juego', datos);
  borradorTrivia = (datos: FuenteIA & { tema: string; dificultad: string; cantidad: number }) =>
    this.http.post<{ preguntas: { enunciado: string; opciones: string[]; correcta: number; explicacion: string; tema: string; dificultad: string }[]; proveedor: string; modelo: string }>(
      '/api/ia/borradores/trivia',
      datos,
    );
  borradorTaller = (titulo: string, notas: string) => this.http.post<{ descripcion: string; agenda: string[]; proveedor: string }>('/api/ia/borradores/taller', { titulo, notas });
  capacitacionIA = (datos: FuenteIA & { tema: string; nivel: string; modulos: number }) =>
    this.http.post<{ id: number; titulo: string; modulos: number; proveedor: string; modelo: string }>('/api/ia/capacitaciones', datos);
  misCertificados = () => this.http.get<{ items: MiCertificado[] }>('/api/certificados');
  verificarCertificado = (codigo: string) =>
    this.http.get<{ valido: boolean; codigo: string; nombre?: string; capacitacion?: string; fecha?: string }>(`/api/certificados/verificar/${encodeURIComponent(codigo)}`);

  talleres = () => this.http.get<{ gestion: boolean; items: Taller[]; encuesta?: string[] }>('/api/talleres');
  taller = (id: number) => this.http.get<Taller>(`/api/talleres/${id}`);
  guardarTaller = (datos: object, id?: number) => (id ? this.http.put<Taller>(`/api/talleres/${id}`, datos) : this.http.post<Taller>('/api/talleres', datos));
  cancelarTaller = (id: number) => this.http.patch(`/api/talleres/${id}/cancelar`, {});
  inscribirse = (id: number) => this.http.post(`/api/talleres/${id}/inscripcion`, {});
  anularInscripcion = (id: number) => this.http.delete(`/api/talleres/${id}/inscripcion`);
  inscritos = (id: number) =>
    this.http.get<{ taller: Taller; puedeMarcar: boolean; items: { id: number; nombre: string; asistencia: string | null }[] }>(`/api/talleres/${id}/inscritos`);
  guardarAsistencia = (id: number, asistencia: { usuarioId: number; asistio: boolean }[]) =>
    this.http.put<{ marcados: number; asistentes: number }>(`/api/talleres/${id}/asistencia`, { asistencia });
  valorar = (actividad: 'CAPACITACION' | 'TALLER', actividadId: number, respuestas: number[], comentario: string) =>
    this.http.post('/api/valoraciones', { actividad, actividadId, respuestas, comentario });
  resumenValoraciones = () =>
    this.http.get<{ preguntas: string[]; items: { actividad: string; actividadId: number; respuestas: number; promedios: number[]; comentarios: string[] }[] }>('/api/valoraciones/resumen');

  productos = () =>
    this.http.get<{ productos: Producto[]; solicitudes: Solicitud[]; canales: Record<string, string>; horarios: Record<string, string>; estados: Record<string, string>; atencionPreferente: boolean; umbralPreferente: number }>('/api/productos');
  solicitarContacto = (datos: object) => this.http.post<{ id: number }>('/api/productos/solicitudes', datos);
  oportunidades = (filtros: Record<string, string>) =>
    this.http.get<{ items: Solicitud[]; total: number; pagina: number; porPagina: number; conteos: Record<string, number>; estados: Record<string, string>; canales: Record<string, string>; horarios: Record<string, string>; productos: { clave: string; nombre: string }[] }>(
      '/api/oportunidades', { params: filtros },
    );
  actualizarOportunidad = (id: number, estado: string, nota: string) => this.http.patch<Solicitud>(`/api/oportunidades/${id}`, { estado, nota });
  convenios = () => this.http.get<Convenio[]>('/api/convenios');
}
