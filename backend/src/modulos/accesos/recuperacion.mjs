/** Enlace de un solo uso para crear o recuperar la contraseña (RF-07). */
import { email, fail, now, password, text } from '../../comun/entrada.mjs';
import { CodigoVerificacion } from './dominio/acceso.mjs';
import { hashPassword } from './dominio/clave.mjs';

const RECUPERACION_MS = 30 * 60_000; // RF-07-1
const digest = CodigoVerificacion.huella;

export function crearRecuperacion({ db, guardarCorreo, route, correoTransaccional, claveCorreo, log, devExpose, rate }) {
  const resetUrl = (token) =>
    `${process.env.FRONTEND_URL || 'http://localhost:4200'}/recuperar-contrasena?token=${token}`;
  /** Crea el enlace de un solo uso y guarda, en la misma transacción, el correo que lo entrega. */
  async function createResetLink(userId, ms, client, mensaje) {
    const token = CodigoVerificacion.token();
    const vence = new Date(Date.now() + ms).toISOString();
    await db.query('SELECT id FROM "Usuario" WHERE id=$1' + ' FOR UPDATE', [userId], client);
    await db.query('DELETE FROM "Recuperacion" WHERE "usuarioId"=$1', [userId], client);
    await db.query('INSERT INTO "Recuperacion" (token,"usuarioId",expira) VALUES ($1,$2,$3)', [
      digest(token), userId, vence,
    ], client);
    await guardarCorreo(mensaje(resetUrl(token)), { vence, vigencia: ['RECUPERACION', digest(token)] }, client);
    return resetUrl(token);
  }
  route('post', '/auth/forgot', async (req, res) => {
    rate(req, 'forgot', 5);
    const correo = email(req.body.correo);
    const [user] = await db.query('SELECT * FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1', [claveCorreo(correo)]);
    const result = {
      message: 'Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.',
    };
    if (user?.activo && (correoTransaccional.disponible || devExpose())) {
      const url = await db.transaction((client) => createResetLink(user.id, RECUPERACION_MS, client, (enlace) => ({
        to: correo,
        subject: 'Recupera tu acceso a SUMA',
        text: `Crea una nueva contraseña: ${enlace}\nEl enlace vence en 30 minutos. Si no lo solicitaste, ignora este mensaje.`,
      })));
      if (devExpose()) result.devResetUrl = url;
      await log(req, user, 'Recuperación solicitada', 'Se generó un enlace temporal');
    }
    res.json(result);
  });
  route('post', '/auth/reset', async (req, res) => {
    rate(req, 'reset', 10);
    const clave = password(req.body.clave),
      token = text(req.body.token, 64);
    await db.transaction(async (client) => {
      const [pendiente] = await db.query('SELECT "usuarioId" FROM "Recuperacion" WHERE token=$1 AND expira>$2', [digest(token), now()], client);
      if (!pendiente) fail('El enlace venció o ya se utilizó. Solicita uno nuevo.');
      await db.query('SELECT id FROM "Usuario" WHERE id=$1' + ' FOR UPDATE', [pendiente.usuarioId], client);
      const [reset] = await db.query(
        'DELETE FROM "Recuperacion" WHERE token=$1 AND expira>$2 RETURNING "usuarioId"',
        [digest(token), now()],
        client,
      );
      if (!reset) fail('El enlace venció o ya se utilizó. Solicita uno nuevo.');
      await db.query(
        'UPDATE "Usuario" SET "passwordHash"=$2, "intentosFallidos"=0, "bloqueadoHasta"=NULL WHERE id=$1',
        [reset.usuarioId, hashPassword(clave)],
        client,
      );
      await db.query('DELETE FROM "Sesion" WHERE "usuarioId"=$1', [reset.usuarioId], client);
      await db.query('DELETE FROM "DosFactor" WHERE "usuarioId"=$1', [reset.usuarioId], client);
      const [user] = await db.query('SELECT * FROM "Usuario" WHERE id=$1', [reset.usuarioId], client);
      await log(req, user, 'Contraseña actualizada', 'Se cerraron todas las sesiones anteriores', client);
    });
    res.json({ message: 'Contraseña actualizada. Ya puedes iniciar sesión.' });
  });

  return { createResetLink };
}
