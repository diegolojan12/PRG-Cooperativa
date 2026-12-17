import { Notificacion } from '../../comun/dominio/registro.mjs';
import { fail, pagina } from '../../comun/entrada.mjs';
import { CodigoVerificacion, publicUser } from '../accesos/dominio/acceso.mjs';

const digest = CodigoVerificacion.huella;

export function rutasNotificaciones({ db, readToken, route, current, avisosEnVivo }) {
  /* ---------- Notificaciones ---------- */
  route('get', '/notificaciones', async (req, res) => {
    const user = await current(req, 'notificaciones', false);
    res.json(
      await db.query(
        'SELECT * FROM "Notificacion" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT 100',
        [user.id],
      ),
    );
  });
  route('get', '/notificaciones/bandeja', async (req, res) => {
    const user = await current(req, 'notificaciones', false);
    const actual = pagina(req.query.pagina);
    const [conteos] = await db.query(
      'SELECT COUNT(*) AS total, SUM(CASE WHEN leida=$2 THEN 1 ELSE 0 END) AS "sinLeer" FROM "Notificacion" WHERE "usuarioId"=$1', [user.id, false],
    );
    const items = await db.query(
      'SELECT id,titulo,mensaje,leida,fecha FROM "Notificacion" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT 20 OFFSET ' + (actual - 1) * 20, [user.id],
    );
    const { cuentaEstado, cuentaVerificada } = publicUser(user);
    res.json({ items, pagina: actual, porPagina: 20, total: Number(conteos.total), sinLeer: Number(conteos.sinLeer), cuentaEstado, cuentaVerificada });
  });
  /** RF-39: conexión abierta (SSE) que avisa cuando cambia la bandeja; tampoco renueva la sesión. */
  route('get', '/notificaciones/eventos', async (req, res) => {
    const user = await current(req, 'notificaciones', false);
    if (!(await avisosEnVivo.abrir(user.id, digest(readToken(req)), res)))
      fail('Tienes SUMA abierta en demasiadas pestañas.', 429);
  });
  route('patch', '/notificaciones/:id/leer', async (req, res) => {
    const user = await current(req, 'notificaciones');
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) fail('No se encontró la notificación.', 404);
    const n = new Notificacion(user.id);
    n.marcarLeida();
    const [actualizada] = await db.query('UPDATE "Notificacion" SET leida=$3 WHERE id=$1 AND "usuarioId"=$2 RETURNING id', [id, n.usuarioId, n.leida]);
    if (!actualizada) fail('No se encontró la notificación.', 404);
    res.json({ ok: true });
  });
  route('patch', '/notificaciones/leer', async (req, res) => {
    const user = await current(req, 'notificaciones');
    await db.query('UPDATE "Notificacion" SET leida=$2 WHERE "usuarioId"=$1', [user.id, true]);
    res.json({ ok: true });
  });
}
