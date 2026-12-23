/**
 * Puertos del módulo: lo que los casos de uso piden al exterior. No saben si detrás hay PostgreSQL,
 * otra base o una prueba en memoria; `modulo.mjs` conecta cada puerto con su adaptador.
 */
import type { Tx } from '../../../comun/puertos.mjs';

export type { Actor, Notificar, Parametros, Registrar, Transaccion } from '../../../comun/puertos.mjs';

/** Contenido de los archivos: disco hoy, un servicio externo mañana. */
export interface Almacenamiento {
  /** Devuelve la clave del archivo. */
  guardar(datos: Buffer, extension: string): Promise<string>;
  leer(clave: string): Promise<Buffer>;
}
/** Correos guardados que entrega el worker. */
export interface Bandeja {
  estado(): Promise<{ causa?: string; atrasados: number; fallidosHoy: number; reenviables: number }>;
  /** Devuelve cuántos se volverán a enviar. */
  reprocesar(tx: Tx): Promise<number>;
}

/* ---------- Contratos de otros módulos ---------- */
/** Contrato de Accesos. */
export interface Personas {
  conModulo(modulo: string, quienes: 'administradores' | 'equipo'): Promise<number[]>;
}
/** Contrato de Puntos. */
export interface Puntos {
  total(usuarioId: number | null): Promise<number>;
  saldo(usuarioId: number): Promise<{ disponible: number; acumulado: number; nivel: any; temporada: object }>;
}
/** Contrato de Referidos. */
export interface Referidos {
  resumen(mes: string, socioId: number | null): Promise<{ total: number; mes: number; estados: Record<string, number> }>;
}

/* ---------- Archivos (RF-21-1): aquí solo sus datos; el contenido va por `Almacenamiento` ---------- */
export interface Archivo {
  id: number;
  nombre: string;
  tipo: string;
  tamano: number;
}

export interface RepositorioArchivos {
  crear(archivo: { nombre: string; tipo: string; tamano: number; clave: string; por: number; fecha: string }): Promise<Archivo>;
  porId(id: number): Promise<(Archivo & { clave: string; creadoPor: number | null; creadoEn: string }) | undefined>;
}

/* ---------- Avisos de cada persona (RF-39) ---------- */
export interface Aviso {
  id: number;
  titulo: string;
  mensaje: string;
  leida: boolean;
  fecha: string;
}

export interface RepositorioNotificaciones {
  /** Del más reciente al más antiguo. */
  ultimas(usuarioId: number, limite: number): Promise<(Aviso & { usuarioId: number; clave: string | null })[]>;
  conteos(usuarioId: number): Promise<{ total: number; sinLeer: number }>;
  listar(usuarioId: number, limite: number, salto: number): Promise<Aviso[]>;
  /** Devuelve false si el aviso no existe o es de otra persona. */
  marcarLeida(id: number, usuarioId: number): Promise<boolean>;
  marcarTodas(usuarioId: number): Promise<void>;
}

/** Comprueba que la base responde; falla si no. */
export interface Estado {
  comprobar(): Promise<unknown>;
}
