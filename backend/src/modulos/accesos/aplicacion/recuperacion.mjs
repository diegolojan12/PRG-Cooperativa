/** Enlace de un solo uso para crear o recuperar la contraseña (RF-07). */
import { email, fail, now, password, text } from '../../../comun/entrada.mjs';
import { CodigoVerificacion } from '../dominio/acceso.mjs';
import { hashPassword } from '../dominio/clave.mjs';

const RECUPERACION_MS = 30 * 60_000; // RF-07-1
const huella = CodigoVerificacion.huella;

/**
 * @param {{ recuperaciones: import('./puertos.mjs').RepositorioRecuperacion, cuentas: import('./puertos.mjs').RepositorioCuentas,
 *   sesiones: import('./puertos.mjs').RepositorioSesiones, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, correo: import('./puertos.mjs').Correo, sitio: string }} puertos
 */
export function crearRecuperacion({ recuperaciones, cuentas, sesiones, transaccion, registrar, correo, sitio }) {
  /** Crea el enlace y guarda, en la misma transacción, el correo que lo entrega. */
  async function crearEnlace(usuarioId, ms, tx, mensaje) {
    const token = CodigoVerificacion.token();
    const vence = new Date(Date.now() + ms).toISOString();
    const enlace = `${sitio}/recuperar-contrasena?token=${token}`;
    await recuperaciones.crear(huella(token), usuarioId, vence, tx);
    await correo.guardarCorreo(mensaje(enlace), { vence, vigencia: ['RECUPERACION', huella(token)] }, tx);
    return enlace;
  }
  return {
    crearEnlace,
    /** No dice si el correo existe: la respuesta es la misma. */
    async solicitar(ip, pedido) {
      const destino = email(pedido);
      const usuario = await cuentas.porCorreo(correo.claveCorreo(destino));
      const resultado = { message: 'Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.' };
      if (usuario?.activo && (correo.correoTransaccional.disponible || correo.devExpose())) {
        const url = await transaccion((tx) => crearEnlace(usuario.id, RECUPERACION_MS, tx, (enlace) => ({
          to: destino,
          subject: 'Recupera tu acceso a SUMA',
          text: `Crea una nueva contraseña: ${enlace}\nEl enlace vence en 30 minutos. Si no lo solicitaste, ignora este mensaje.`,
        })));
        if (correo.devExpose()) resultado.devResetUrl = url;
        await registrar({ usuario, ip }, 'Recuperación solicitada', 'Se generó un enlace temporal');
      }
      return resultado;
    },
    /** Cambia la contraseña y cierra todas las sesiones y códigos pendientes. */
    async restablecer(ip, pedido) {
      const clave = password(pedido.clave);
      const token = text(pedido.token, 64);
      await transaccion(async (tx) => {
        const usuarioId = (await recuperaciones.consumir(huella(token), now(), tx)) ?? fail('El enlace venció o ya se utilizó. Solicita uno nuevo.');
        await cuentas.nuevaClave(usuarioId, hashPassword(clave), tx);
        await sesiones.cerrarDe(usuarioId, tx);
        await sesiones.olvidarDesafios(usuarioId, tx);
        const usuario = (await cuentas.porId(usuarioId, tx)) ?? fail('No se encontró el usuario.', 404);
        await registrar({ usuario, ip }, 'Contraseña actualizada', 'Se cerraron todas las sesiones anteriores', tx);
      });
      return { message: 'Contraseña actualizada. Ya puedes iniciar sesión.' };
    },
  };
}
