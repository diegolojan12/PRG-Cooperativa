/** Inicio y cierre de sesión con segundo factor (RF-04, RNF-06). */
import { randomBytes } from 'node:crypto';
import { email, fail, mask, now, text } from '../../../comun/entrada.mjs';
import { CodigoVerificacion } from '../dominio/acceso.mjs';
import { verifyPassword } from '../dominio/clave.mjs';

const BLOQUEO_MS = 15 * 60_000; // RF-04-2
const MAX_INTENTOS = 5; // RF-04-2
const CODIGO_2FA_MS = 5 * 60_000; // RNF-06
const huella = CodigoVerificacion.huella;
const CUENTA_BLOQUEADA = 'Tu cuenta está bloqueada 15 minutos por 5 intentos fallidos consecutivos.';

/**
 * @param {{ cuentas: import('./puertos.mjs').RepositorioCuentas, sesiones: import('./puertos.mjs').RepositorioSesiones,
 *   sesion: ReturnType<typeof import('./sesiones.mjs').crearSesiones>, confirmacion: ReturnType<typeof import('./confirmacion-correo.mjs').crearConfirmacionCorreo>,
 *   transaccion: import('./puertos.mjs').Transaccion, registrar: import('./puertos.mjs').Registrar, correo: import('./puertos.mjs').Correo }} puertos
 */
export function crearIngreso({ cuentas, sesiones, sesion, confirmacion, transaccion, registrar, correo }) {
  return {
    /**
     * @returns `{ sesion }` si entra directo; si no, lo que falta: confirmar el correo o el segundo factor.
     */
    async entrar(ip, pedido) {
      const destino = email(pedido.correo),
        clave = pedido.clave;
      if (typeof clave !== 'string' || clave.length > 128) fail('Correo o contraseña incorrectos.', 401);
      const user = await cuentas.porCorreo(correo.claveCorreo(destino));
      if (user?.bloqueadoHasta && user.bloqueadoHasta > now()) fail(CUENTA_BLOQUEADA, 423, undefined, { bloqueadoHasta: user.bloqueadoHasta });
      if (!user || !user.activo || !verifyPassword(clave, user.passwordHash)) {
        if (user) {
          const hasta = new Date(Date.now() + BLOQUEO_MS).toISOString();
          if (await cuentas.fallarIngreso(user, MAX_INTENTOS, hasta, now())) {
            await registrar({ usuario: user, ip }, 'Cuenta bloqueada', `${MAX_INTENTOS} intentos fallidos consecutivos`);
            fail(CUENTA_BLOQUEADA, 423, undefined, { bloqueadoHasta: hasta });
          }
        }
        fail('Correo o contraseña incorrectos.', 401);
      }
      const requiereSegundoFactor = Boolean(user.correoVerificado && (await sesion.cargarRol(user.rol))?.requiereSegundoFactor);
      if (requiereSegundoFactor) correo.exigirCorreoDisponible();
      const desafioId = requiereSegundoFactor ? randomBytes(16).toString('hex') : null;
      const codigo = requiereSegundoFactor ? CodigoVerificacion.segundoFactor() : null;
      await transaccion(async (tx) => {
        if (!(await cuentas.ingresoCorrecto(user, now(), tx))) fail('No se pudo iniciar sesión. Intenta de nuevo más tarde.', 401);
        if (requiereSegundoFactor) {
          const vence = new Date(Date.now() + CODIGO_2FA_MS).toISOString();
          await sesiones.nuevoDesafio(huella(desafioId), user.id, huella(codigo), vence, now(), tx);
          await correo.guardarCorreo({
            to: user.correo,
            subject: 'Tu código de acceso a SUMA',
            text: `Tu código de verificación es ${codigo}. Vence en 5 minutos y solo funciona una vez.`,
          }, { vence, vigencia: ['DOS_FACTOR', huella(desafioId)] }, tx);
        }
      });
      if (!user.correoVerificado) {
        const token = await confirmacion.reanudar(user.id);
        if (token) return { requiereConfirmacion: true, token, destino: mask(user.correo) };
        fail('Vuelve a intentar iniciar sesión.', 409);
      }
      if (requiereSegundoFactor)
        return { requiere2fa: true, desafioId, destino: mask(user.correo), ...(correo.devExpose() ? { devCodigo: codigo } : {}) };
      return { sesion: await sesion.abrir({ usuario: user, ip }) };
    },
    /** @returns el token y el perfil de la sesión abierta */
    async segundoFactor(ip, pedido) {
      const desafioId = text(pedido.desafioId, 64),
        codigo = text(pedido.codigo, 6);
      const desafio = (await sesiones.desafio(huella(desafioId), now())) ?? fail('El código venció. Vuelve a iniciar sesión para recibir uno nuevo.', 401);
      if (!/^\d{6}$/.test(codigo) || !new CodigoVerificacion(desafio.codigo, desafio.expira).esValido(codigo)) {
        await sesiones.fallarDesafio(desafio.id, MAX_INTENTOS);
        fail('El código no es correcto. Revisa los 6 dígitos que enviamos a tu correo.', 401, { codigo: 'Escribe los 6 dígitos del correo, por ejemplo 482913.' });
      }
      const usuario = await transaccion(async (tx) => {
        // Bloquea primero al usuario, igual que login, cambio de rol y recuperación.
        const actual = await cuentas.porId(desafio.usuarioId, tx, { bloquear: true });
        if (!actual?.activo || !(await sesion.cargarRol(actual.rol, tx))?.requiereSegundoFactor) fail('Vuelve a iniciar sesión.', 401);
        if (!(await sesiones.consumirDesafio(desafio.id, now(), MAX_INTENTOS, tx))) fail('El código venció o ya se utilizó. Vuelve a iniciar sesión.', 401);
        return actual;
      });
      return sesion.abrir({ usuario, ip });
    },
  };
}
