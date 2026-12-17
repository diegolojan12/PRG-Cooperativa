/**
 * Traduce los fallos de PostgreSQL a errores que la persona entiende (RF-49, guía §8.3):
 * un conflicto (409) o un dato inválido (400) no se reintenta igual que una caída temporal (503).
 */
import { errorDeDominio } from '../comun/dominio/errores.mjs';

const CORREO = ['Ese correo ya está registrado. Usa otro correo.', { correo: 'Ese correo ya existe. Escribe uno diferente.' }];
/** Restricción de unicidad → mensaje y campo. Las que no estén aquí reciben un mensaje general. */
export const DUPLICADOS = {
  Usuario_correo_key: CORREO,
  usuario_correo_indice: CORREO,
  referido_correo_activo: CORREO,
  referido_correo_indice: CORREO,
  usuario_cedula_indice: ['Esa cédula ya está registrada.', { cedula: 'Revisa el número o inicia sesión con tu cuenta.' }],
  premio_nombre: ['Ya existe un premio con ese nombre.', { nombre: 'Usa un nombre diferente.' }],
  Nivel_umbral_key: ['Dos niveles no pueden pedir los mismos puntos.', undefined],
  solicitud_abierta: ['Ya tienes una solicitud abierta para ese producto.', undefined],
};
/** Sin conexión, demasiadas conexiones, apagado del servidor, interbloqueo o choque entre transacciones. */
const TEMPORALES = /^(08|53|57P|40P01$|40001$|ECONN|ETIMEDOUT$|ENOTFOUND$|EPIPE$)/;

/** @returns el mismo error si ya trae su estado HTTP; si viene de la base, uno con mensaje y estado. */
export function traducirErrorBd(error) {
  const codigo = String(error?.code ?? '');
  if (error?.status || !codigo) return error;
  if (codigo === '23505') {
    const [mensaje, campos] = DUPLICADOS[error.constraint] ?? ['Ese registro ya existe. Actualiza la página y vuelve a intentarlo.'];
    return errorDeDominio(mensaje, 409, campos);
  }
  if (codigo === '23503') return errorDeDominio('Ese registro está en uso o ya no existe. Actualiza la página.', 409);
  // Restricciones CHECK, campos obligatorios y valores fuera de rango o con otro formato.
  if (/^(23514|23502|22)/.test(codigo)) return errorDeDominio('Alguno de los datos no es válido. Revísalos y vuelve a intentarlo.', 400);
  if (TEMPORALES.test(codigo)) return errorDeDominio('SUMA no está disponible en este momento. Inténtalo en unos segundos.', 503);
  return error;
}
