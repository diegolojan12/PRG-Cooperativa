/**
 * Puertos que usan los casos de uso de cualquier módulo (ADR-14). Solo son contratos: no dejan código al compilar.
 */

/** Transacción en curso: se recibe y se pasa al puerto siguiente, nunca se usa por dentro. */
export type Tx = unknown;

/** Todo o nada: si el trabajo falla, no queda ningún cambio. */
export type Transaccion = (trabajo: (tx: Tx) => Promise<any>) => Promise<any>;

/** Con `clave`, un solo aviso por evento. Devuelve el aviso creado, o una lista vacía si ya existía. */
export type Notificar = (
  usuarioId: number, titulo: string, mensaje: string, tx?: Tx, clave?: string | null, fecha?: string,
) => Promise<{ id: number }[]>;

/** Quién hace la acción. */
export interface Actor {
  usuario: { id: number; nombre: string; [dato: string]: any };
  ip: string;
}

/** Deja en la bitácora una acción del sistema. */
export type Auditar = (accion: string, detalle: string, tx?: Tx, extra?: object) => Promise<unknown>;

/** Deja en la bitácora una acción de una persona. */
export type Registrar = (actor: Actor, accion: string, detalle: string, tx?: Tx, extra?: object) => Promise<unknown>;

/** Valores de Configuración. */
export type Parametros = (claves: string[], tx?: Tx) => Promise<Record<string, string>>;

/** Una página de resultados y cuántos hay en total. */
export interface Pagina<T> {
  total: number;
  filas: T[];
}

/** `bloquear` reserva el registro hasta el final de la transacción. */
export interface Lectura {
  bloquear?: boolean;
}
