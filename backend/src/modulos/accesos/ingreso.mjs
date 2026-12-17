/** Inicio y cierre de sesión con segundo factor (RF-04, RNF-06). */
import { randomBytes } from 'node:crypto';
import { email, fail, mask, now, text } from '../../comun/entrada.mjs';
import { CodigoVerificacion } from './dominio/acceso.mjs';
import { verifyPassword } from './dominio/clave.mjs';

const BLOQUEO_MS = 15 * 60_000; // RF-04-2
const MAX_INTENTOS = 5; // RF-04-2
const CODIGO_2FA_MS = 5 * 60_000; // RNF-06
const digest = CodigoVerificacion.huella;

export function rutasIngreso({
  rate, db, exigirCorreoDisponible, route, cargarRol, guardarCorreo, claveCorreo, log,
  openSession, readToken, perfil, devExpose, current, confirmacionCorreo,
}) {
  /* ---------- Autenticación (RF-04, RNF-06) ---------- */
  route('post', '/auth/login', async (req, res) => {
    rate(req, 'login', 30);
    const correo = email(req.body.correo),
      clave = req.body.clave;
    if (typeof clave !== 'string' || clave.length > 128)
      fail('Correo o contraseña incorrectos.', 401);
    const [user] = await db.query('SELECT * FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1', [claveCorreo(correo)]);
    if (user?.bloqueadoHasta && user.bloqueadoHasta > now())
      return res.status(423).json({
        message: 'Tu cuenta está bloqueada 15 minutos por 5 intentos fallidos consecutivos.',
        bloqueadoHasta: user.bloqueadoHasta,
      });
    if (!user || !user.activo || !verifyPassword(clave, user.passwordHash)) {
      if (user) {
        const ahora = now();
        const hasta = new Date(Date.now() + BLOQUEO_MS).toISOString();
        const [actualizado] = await db.query(
          `UPDATE "Usuario" SET "intentosFallidos"=CASE WHEN "intentosFallidos"+1 >= $2 THEN 0 ELSE "intentosFallidos"+1 END,
          "bloqueadoHasta"=CASE WHEN "intentosFallidos"+1 >= $2 THEN $3 ELSE NULL END
          WHERE id=$1 AND ("bloqueadoHasta" IS NULL OR "bloqueadoHasta"<=$4) AND "passwordHash"=$5
          RETURNING "bloqueadoHasta"`,
          [user.id, MAX_INTENTOS, hasta, ahora, user.passwordHash],
        );
        const bloquear = actualizado?.bloqueadoHasta;
        if (bloquear) {
          await log(req, user, 'Cuenta bloqueada', `${MAX_INTENTOS} intentos fallidos consecutivos`);
          return res.status(423).json({
            message: 'Tu cuenta está bloqueada 15 minutos por 5 intentos fallidos consecutivos.',
            bloqueadoHasta: hasta,
          });
        }
      }
      fail('Correo o contraseña incorrectos.', 401);
    }
    const requiereSegundoFactor = Boolean(user.correoVerificado && (await cargarRol(user.rol))?.requiereSegundoFactor);
    if (requiereSegundoFactor) exigirCorreoDisponible();
    const desafioId = requiereSegundoFactor ? randomBytes(16).toString('hex') : null;
    const codigo = requiereSegundoFactor ? CodigoVerificacion.segundoFactor() : null;
    await db.transaction(async (client) => {
      const [actual] = await db.query(
        'UPDATE "Usuario" SET "intentosFallidos"=0, "bloqueadoHasta"=NULL WHERE id=$1 AND "passwordHash"=$2 AND rol=$3 AND activo=$4 AND ("bloqueadoHasta" IS NULL OR "bloqueadoHasta"<=$5) RETURNING id',
        [user.id, user.passwordHash, user.rol, true, now()], client,
      );
      if (!actual) fail('No se pudo iniciar sesión. Intenta de nuevo más tarde.', 401);
      if (requiereSegundoFactor) {
        const vence = new Date(Date.now() + CODIGO_2FA_MS).toISOString();
        await db.query('DELETE FROM "DosFactor" WHERE "usuarioId"=$1 OR expira<$2', [user.id, now()], client);
        await db.query(
          'INSERT INTO "DosFactor" (id,"usuarioId",codigo,expira) VALUES ($1,$2,$3,$4)',
          [digest(desafioId), user.id, digest(codigo), vence],
          client,
        );
        await guardarCorreo({
          to: user.correo,
          subject: 'Tu código de acceso a SUMA',
          text: `Tu código de verificación es ${codigo}. Vence en 5 minutos y solo funciona una vez.`,
        }, { vence, vigencia: ['DOS_FACTOR', digest(desafioId)] }, client);
      }
    });
    if (!user.correoVerificado) {
      const token = await confirmacionCorreo.reanudar(user.id);
      if (token) return res.json({ requiereConfirmacion: true, token, destino: mask(user.correo) });
      fail('Vuelve a intentar iniciar sesión.', 409);
    }
    if (requiereSegundoFactor) {
      return res.json({
        requiere2fa: true,
        desafioId,
        destino: mask(user.correo),
        ...(devExpose() ? { devCodigo: codigo } : {}),
      });
    }
    res.json(await openSession(req, res, user));
  });
  route('post', '/auth/2fa', async (req, res) => {
    rate(req, '2fa', 20);
    const desafioId = text(req.body.desafioId, 64),
      codigo = text(req.body.codigo, 6);
    const [challenge] = await db.query('SELECT * FROM "DosFactor" WHERE id=$1 AND expira>$2', [
      digest(desafioId),
      now(),
    ]);
    if (!challenge) fail('El código venció. Vuelve a iniciar sesión para recibir uno nuevo.', 401);
    if (!/^\d{6}$/.test(codigo) || !new CodigoVerificacion(challenge.codigo, challenge.expira).esValido(codigo)) {
      await db.query('UPDATE "DosFactor" SET intentos=intentos+1 WHERE id=$1 AND intentos<$2', [challenge.id, MAX_INTENTOS]);
      fail('El código no es correcto. Revisa los 6 dígitos que enviamos a tu correo.', 401, {
        codigo: 'Escribe los 6 dígitos del correo, por ejemplo 482913.',
      });
    }
    const [user] = await db.transaction(async (client) => {
      // Bloquea primero al usuario, igual que login, cambio de rol y recuperación.
      const [usuario] = await db.query(
        'SELECT * FROM "Usuario" WHERE id=$1' + ' FOR UPDATE', [challenge.usuarioId], client,
      );
      if (!usuario?.activo || !(await cargarRol(usuario.rol, client))?.requiereSegundoFactor)
        fail('Vuelve a iniciar sesión.', 401);
      const [consumido] = await db.query(
        'DELETE FROM "DosFactor" WHERE id=$1 AND expira>$2 AND intentos<$3 RETURNING id',
        [challenge.id, now(), MAX_INTENTOS], client,
      );
      if (!consumido) fail('El código venció o ya se utilizó. Vuelve a iniciar sesión.', 401);
      return [usuario];
    });
    res.json(await openSession(req, res, user));
  });
  route('post', '/auth/logout', async (req, res) => {
    const user = await current(req);
    await db.query('DELETE FROM "Sesion" WHERE token=$1', [digest(readToken(req))]);
    await log(req, user, 'Cierre de sesión', 'Sesión cerrada por el usuario');
    res.clearCookie('suma_session', { path: '/' }).json({ ok: true });
  });
  route('get', '/auth/me', async (req, res) => {
    res.json(await perfil(await current(req)));
  });
}
