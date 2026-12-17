import { fail, text } from '../../comun/entrada.mjs';
import { FiltroContenido, LIMITE_TEXTO, MENSAJE_BLOQUEO } from './dominio/moderacion.mjs';

export function crearModeracionPrevia({ db, route, log, current }) {
  /* ---------- Comunidad: moderación previa (RF-26-1, RF-27-1, RF-30, RNF-12) ---------- */
  /**
   * El servidor revisa el texto antes de publicarlo. Si incumple las normas responde 422 con un
   * mensaje general (sin revelar la regla ni la palabra) y deja constancia en la bitácora sin guardar el texto.
   * Las rutas que persistan publicaciones y comentarios (HU-047, HU-048) deben usar `moderar()`.
   */
  const moderar = async (req, user, tipo, texto) => {
    if (!Object.hasOwn(LIMITE_TEXTO, tipo)) fail('Indica si es una publicación o un comentario.');
    const limpio = text(texto, LIMITE_TEXTO[tipo], 'texto');
    if (!limpio) fail('Escribe algo antes de publicar.', 400, { texto: 'Escribe algo antes de publicar.' });
    const [parametro] = await db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['palabrasBloqueadas']);
    const resultado = new FiltroContenido(FiltroContenido.terminosDe(parametro?.valor)).revisar(limpio);
    if (!resultado.permitido) {
      await log(req, user, 'Contenido bloqueado', tipo === 'comentario' ? 'Comentario' : 'Publicación', null, {
        datos: { tipo, motivo: resultado.motivo, caracteres: limpio.length },
      });
      fail(MENSAJE_BLOQUEO[tipo], 422, { texto: MENSAJE_BLOQUEO[tipo] });
    }
    return limpio;
  };
  route('post', '/comunidad/validar', async (req, res) => {
    const user = await current(req);
    const tipo = req.body.tipo === 'publicacion' ? 'publicacion' : req.body.tipo === 'comentario' ? 'comentario' : null;
    res.json({ permitido: true, texto: await moderar(req, user, tipo, req.body.texto) });
  });

  return { moderar };
}
