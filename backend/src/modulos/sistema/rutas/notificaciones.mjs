/** Rutas de la bandeja de avisos. Consultarla no renueva la sesión: el navegador lo hace solo. */
import { fail, idDe, pagina } from '../../../comun/entrada.mjs';
import { CodigoVerificacion } from '../../accesos/dominio/acceso.mjs';

export function rutasNotificaciones({ route, current, readToken, avisosEnVivo, notificaciones }) {
  route('get', '/notificaciones', async (req, res) => {
    const user = await current(req, 'notificaciones', false);
    res.json(await notificaciones.ultimas(user.id));
  });
  route('get', '/notificaciones/bandeja', async (req, res) => {
    const user = await current(req, 'notificaciones', false);
    res.json(await notificaciones.bandeja(user, pagina(req.query.pagina)));
  });
  /** RF-39: conexión abierta (SSE) que avisa cuando cambia la bandeja; tampoco renueva la sesión. */
  route('get', '/notificaciones/eventos', async (req, res) => {
    const user = await current(req, 'notificaciones', false);
    if (!(await avisosEnVivo.abrir(user.id, CodigoVerificacion.huella(readToken(req)), res)))
      fail('Tienes SUMA abierta en demasiadas pestañas.', 429);
  });
  route('patch', '/notificaciones/:id/leer', async (req, res) => {
    const user = await current(req, 'notificaciones');
    await notificaciones.leer(user.id, idDe(req.params.id, 'No se encontró la notificación.'));
    res.json({ ok: true });
  });
  route('patch', '/notificaciones/leer', async (req, res) => {
    const user = await current(req, 'notificaciones');
    await notificaciones.leerTodas(user.id);
    res.json({ ok: true });
  });
}
