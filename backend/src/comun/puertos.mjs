/**
 * Puertos que usan los casos de uso de cualquier módulo (ADR-14). `tx` es la transacción en curso:
 * se recibe y se pasa, nunca se usa por dentro.
 *
 * @typedef {(trabajo: (tx: unknown) => Promise<any>) => Promise<any>} Transaccion  todo o nada
 * @typedef {(usuarioId: number, titulo: string, mensaje: string, tx?: unknown, clave?: string|null, fecha?: string) => Promise<{id: number}[]>} Notificar
 *   con `clave`, un solo aviso por evento; devuelve la fila creada, o ninguna si ya existía
 * @typedef {(accion: string, detalle: string, tx?: unknown, extra?: object) => Promise<unknown>} Auditar  acción del sistema
 * @typedef {{ usuario: { id: number, nombre: string }, ip: string }} Actor  quién hace la acción
 * @typedef {(actor: Actor, accion: string, detalle: string, tx?: unknown, extra?: object) => Promise<unknown>} Registrar  acción de una persona
 * @typedef {(claves: string[], tx?: unknown) => Promise<Record<string, string>>} Parametros  valores de Configuración
 */
export {};
