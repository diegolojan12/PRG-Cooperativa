/**
 * Puertos del módulo: lo que los casos de uso piden al exterior. No saben si detrás hay PostgreSQL,
 * otra base o una prueba en memoria; `modulo.mjs` conecta cada puerto con su adaptador.
 */
import type { Actor, Lectura, Pagina, Tx } from '../../../comun/puertos.mjs';

export type { Actor, Auditar, Notificar, Parametros, Registrar, Transaccion } from '../../../comun/puertos.mjs';

/** Contrato de Sistema: falla si la imagen no existe o es de otra persona. */
export type ImagenPropia = (imagenId: unknown, usuarioId: number) => Promise<number | null>;
/** Contrato de Sistema. */
export type GuardarArchivo = (
  archivo: { nombre: string; tipo: string; extension: string; datos: Buffer }, usuarioId: number,
) => Promise<{ id: number }>;
/** Devuelve el texto limpio o lo rechaza. */
export type Moderar = (actor: Actor, tipo: string, texto: unknown) => Promise<string>;

/* ---------- Muro ---------- */
export type TipoContenido = 'publicacion' | 'comentario';

/** Quién mira el muro y cuándo: de eso depende qué es suyo, qué le gustó y qué sigue fijado. */
export interface Mirada {
  usuarioId: number;
  ahora: string;
}
export interface DatosPublicacion {
  oficial: boolean;
  categoria: string;
  titulo: string;
  texto: string;
  imagenId?: number | null;
  portada?: string | null;
  enlace: string | null;
}
export type Publicacion = DatosPublicacion & {
  id: number; autorId: number; estado: string; fijadaHasta: string | null; creadoEn: string; actualizadoEn: string | null;
};
export type PublicacionVista = Publicacion & {
  autorNombre: string; fijada: boolean; mia: boolean; reacciones: number; comentarios: number; meGusta: boolean; reportada: boolean;
};
export interface Comentario {
  id: number;
  publicacionId: number;
  autorId: number;
  texto: string;
  estado: string;
  creadoEn: string;
}

export interface RepositorioMuro {
  /** Las visibles, con las fijadas primero. Sin categoría, todas. */
  listar(mirada: Mirada, categoria: string | null, limite: number, salto: number): Promise<Pagina<PublicacionVista>>;
  /** Publicaciones oficiales desde esa fecha. */
  oficialesDesde(mirada: Mirada, desde: string, limite: number): Promise<PublicacionVista[]>;
  vista(mirada: Mirada, id: number): Promise<PublicacionVista>;
  /** Devuelve su id. */
  crear(autorId: number, publicacion: DatosPublicacion, fecha: string): Promise<number>;
  editar(id: number, publicacion: DatosPublicacion, fecha: string): Promise<void>;
  /** Cuántas hay fijadas además de esa. Un solo cambio a la vez: dos gestores no superan juntos el máximo. */
  otrasFijadas(id: number, ahora: string, tx: Tx): Promise<number>;
  /** Con `hasta` nulo, la suelta. */
  fijar(id: number, hasta: string | null, tx?: Tx): Promise<void>;
  hayPublicaciones(): Promise<boolean>;
  primerGestor(): Promise<number | undefined>;

  /** Contenido no eliminado: una publicación o un comentario. */
  porId(tipo: TipoContenido, id: number, tx?: Tx, lectura?: Lectura): Promise<any>;
  /** Una publicación eliminada deja de estar fijada. */
  cambiarEstado(tipo: TipoContenido, id: number, estado: string, tx?: Tx): Promise<void>;

  /** Los visibles, del más antiguo al más reciente. */
  comentarios(publicacionId: number, usuarioId: number, limite: number):
    Promise<{ id: number; texto: string; creadoEn: string; mio: boolean; nombre: string; reportado: boolean }[]>;
  comentar(publicacionId: number, autorId: number, texto: string, fecha: string): Promise<{ id: number; texto: string; creadoEn: string }>;
  /** Pone o quita el «me gusta» y devuelve cuántos quedan. */
  reaccionar(publicacionId: number, usuarioId: number, meGusta: boolean, fecha: string): Promise<number>;

  /** Devuelve cuántos reportes abiertos tiene, o null si esa persona ya lo había reportado. */
  reportar(tipo: TipoContenido, id: number, usuarioId: number, motivo: string, fecha: string, tx: Tx): Promise<number | null>;
  cerrarReportes(tipo: TipoContenido, id: number, tx: Tx): Promise<void>;
  /** Lo oculto primero y después lo que tiene más reportes abiertos. */
  porModerar(limite: number): Promise<{
    tipo: TipoContenido; id: number; texto: string; estado: string; creadoEn: string; autor: string; motivos: Record<string, number>; reportes: number;
  }[]>;
}

/** Cifras para el tablero y las portadas: los demás módulos las reciben por este contrato. */
export interface Reportes {
  publicacionesOficiales(): Promise<number>;
  /** Cuánto contenido oculto espera una decisión. */
  porModerar(): Promise<number>;
  recientes(limite: number): Promise<{ tipo: string; titulo: string; estado: string; fecha: string }[]>;
}
