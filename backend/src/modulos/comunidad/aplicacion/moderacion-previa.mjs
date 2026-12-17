/** Moderación previa (RF-26-1, RF-27-1, RF-30, RNF-12): el servidor revisa el texto antes de publicarlo. */
import { fail, text } from '../../../comun/entrada.mjs';
import { FiltroContenido, LIMITE_TEXTO, MENSAJE_BLOQUEO } from '../dominio/moderacion.mjs';

/**
 * Si el texto incumple las normas responde 422 con un mensaje general (sin revelar la regla ni la palabra)
 * y deja constancia en la bitácora sin guardar el texto.
 * @param {{ parametros: import('./puertos.mjs').Parametros, registrar: import('./puertos.mjs').Registrar }} puertos
 * @returns {import('./puertos.mjs').Moderar}
 */
export const crearModeracionPrevia = ({ parametros, registrar }) => async (actor, tipo, texto) => {
  if (!Object.hasOwn(LIMITE_TEXTO, tipo)) fail('Indica si es una publicación o un comentario.');
  const limpio = text(texto, LIMITE_TEXTO[tipo], 'texto');
  if (!limpio) fail('Escribe algo antes de publicar.', 400, { texto: 'Escribe algo antes de publicar.' });
  const { palabrasBloqueadas } = await parametros(['palabrasBloqueadas']);
  const resultado = new FiltroContenido(FiltroContenido.terminosDe(palabrasBloqueadas)).revisar(limpio);
  if (!resultado.permitido) {
    await registrar(actor, 'Contenido bloqueado', tipo === 'comentario' ? 'Comentario' : 'Publicación', undefined, {
      datos: { tipo, motivo: resultado.motivo, caracteres: limpio.length },
    });
    fail(MENSAJE_BLOQUEO[tipo], 422, { texto: MENSAJE_BLOQUEO[tipo] });
  }
  return limpio;
};
