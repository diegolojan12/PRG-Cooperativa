/** Configuración del perfil: HU-055 (UR-06, RF-03) y HU-056 (UR-51, RF-46). */
import { despues } from '../../../comun/despues.mjs';
import { provincia } from '../../../comun/dominio/provincias.mjs';
import { celularValido, email, fail, mask, nombreEnSuma, nombreValido, now, password, text } from '../../../comun/entrada.mjs';
import { CodigoVerificacion } from '../dominio/acceso.mjs';
import { hashPassword, verifyPassword } from '../dominio/clave.mjs';
import { PerfilPublico } from '../dominio/perfil.mjs';

const exigirClave = (usuario, clave) => {
  if (typeof clave !== 'string' || !verifyPassword(clave, usuario.passwordHash))
    fail('La contraseña no es correcta.', 400, { clave: 'Escribe tu contraseña actual.' });
};

/** El certificado lleva nombre y apellido, como en un documento. */
const nombreCertificadoDe = (valor) => {
  try {
    return nombreValido(valor);
  } catch {
    return fail('Escribe tu nombre y tu apellido para el certificado.', 400, { nombreCertificado: 'Escribe al menos un nombre y un apellido, por ejemplo Carlos Torres.' });
  }
};

/**
 * @param {{ cuentas: import('./puertos.mjs').RepositorioCuentas, sesiones: import('./puertos.mjs').RepositorioSesiones,
 *   sesion: ReturnType<typeof import('./sesiones.mjs').crearSesiones>, confirmacion: ReturnType<typeof import('./confirmacion-correo.mjs').crearConfirmacionCorreo>,
 *   unicidad: ReturnType<typeof import('./unicidad.mjs').crearUnicidad>, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, notificar: import('./puertos.mjs').Notificar, correo: import('./puertos.mjs').Correo,
 *   cifrado: import('./puertos.mjs').Cifrado, validacion: import('./puertos.mjs').Validacion, confirmaciones: import('./puertos.mjs').RepositorioConfirmaciones }} puertos
 */
export function crearPerfil({ cuentas, sesiones, sesion, confirmacion, confirmaciones, unicidad, transaccion, registrar, notificar, correo, cifrado, validacion }) {
  return {
    /** RF-03-2: nombre, celular o provincia; el celular no puede ser de otra cuenta. */
    async actualizar(actor, pedido) {
      const usuario = actor.usuario;
      const cambios = {};
      if (pedido.nombre !== undefined) cambios.nombre = nombreEnSuma(pedido.nombre);
      // Vacío: los certificados vuelven a usar el nombre de SUMA.
      if (pedido.nombreCertificado !== undefined)
        cambios.nombreCertificado = text(pedido.nombreCertificado, 100, 'nombreCertificado') ? nombreCertificadoDe(pedido.nombreCertificado) : null;
      if (pedido.celular !== undefined) cambios.celular = celularValido(pedido.celular);
      if (pedido.provincia !== undefined) cambios.provincia = provincia(pedido.provincia);
      if (!Object.keys(cambios).length) fail('No hay cambios para guardar.');
      await transaccion(async (tx) => {
        const columnas = {};
        if (cambios.celular !== undefined) {
          const indice = await unicidad.exigirCelularLibre(cambios.celular, usuario.id, tx);
          columnas.celular = cifrado.cifrar('celular', cambios.celular);
          columnas.celularIndice = indice;
        }
        if (cambios.nombre !== undefined) columnas.nombre = cambios.nombre;
        if (cambios.nombreCertificado !== undefined) columnas.nombreCertificado = cambios.nombreCertificado;
        if (cambios.provincia !== undefined) columnas.provincia = cambios.provincia;
        await cuentas.actualizar(usuario.id, columnas, tx);
        await registrar(actor, 'Perfil actualizado', 'Datos cambiados: ' + Object.keys(cambios).join(', '), tx, { objetivoId: usuario.id });
      });
      return sesion.perfilActualizado(usuario.id);
    },
    /** RF-03-2: cambio de correo, confirmado con un código enviado al correo nuevo. */
    async pedirCambioCorreo(actor, pedido) {
      const usuario = actor.usuario;
      exigirClave(usuario, pedido.clave);
      const nuevo = email(pedido.correo);
      if (nuevo === usuario.correo) fail('Ese ya es tu correo.', 400, { correo: 'Escribe un correo distinto al actual.' });
      correo.exigirCorreoDisponible();
      const codigo = await transaccion(async (tx) => {
        if (await cuentas.correoEnUso(correo.claveCorreo(nuevo), 0, tx)) fail('Ese correo ya está registrado.', 409, { correo: 'Usa otro correo.' });
        const emitido = await confirmacion.iniciarCambio(usuario.id, cifrado.cifrar('correo', nuevo), cifrado.correoIndice(nuevo), tx);
        await correo.guardarCorreo({
          to: nuevo,
          subject: 'Confirma tu nuevo correo en SUMA',
          text: 'Tu código para cambiar el correo es ' + emitido.codigo + '. Vence en 10 minutos y es de un solo uso.',
        }, { vence: emitido.vence, vigencia: ['CAMBIO_CORREO', emitido.huella] }, tx);
        return emitido;
      });
      return { ok: true, destino: mask(nuevo), ...(correo.devExpose() ? { devCodigo: codigo.codigo } : {}) };
    },
    async confirmarCambioCorreo(actor, codigo) {
      const usuario = actor.usuario;
      const cambio = await transaccion(async (tx) => {
        const nuevo = await confirmacion.confirmarCambio(usuario.id, codigo, tx);
        if (!nuevo) return null;
        if (await cuentas.correoEnUso(nuevo.correoIndice ?? nuevo.correo, usuario.id, tx)) fail('Ese correo ya está registrado.', 409, { correo: 'Usa otro correo.' });
        await cuentas.actualizar(usuario.id, { correo: nuevo.correo, correoIndice: nuevo.correoIndice }, tx);
        await registrar(actor, 'Correo actualizado', 'Correo del perfil cambiado y confirmado', tx, { objetivoId: usuario.id });
        await notificar(usuario.id, 'Correo actualizado', 'Desde ahora inicias sesión con tu correo nuevo.', tx);
        await correo.guardarCorreo({
          to: usuario.correo,
          subject: 'Tu correo de SUMA cambió',
          text: 'El correo de tu cuenta SUMA se cambió. Si no fuiste tú, contacta a soporte de inmediato.',
        }, {}, tx);
        return nuevo;
      });
      if (!cambio) fail('El código no es correcto, venció o agotó sus intentos. Solicita otro.', 400, { codigo: 'Verifica los seis dígitos o solicita un código nuevo.' });
      return sesion.perfilActualizado(usuario.id);
    },
    /** RF-03-2: cambio de contraseña; cierra las demás sesiones abiertas. @param token la sesión que se mantiene */
    async cambiarClave(actor, token, pedido) {
      const usuario = actor.usuario;
      exigirClave(usuario, pedido.actual);
      const nueva = password(pedido.nueva);
      if (nueva !== pedido.confirmacion) fail('Las contraseñas no coinciden.', 400, { confirmacion: 'Repite exactamente la contraseña nueva.' });
      if (verifyPassword(nueva, usuario.passwordHash)) fail('La contraseña nueva es igual a la actual.', 400, { clave: 'Escribe una contraseña distinta a la actual.' });
      await transaccion(async (tx) => {
        await cuentas.actualizar(usuario.id, { passwordHash: hashPassword(nueva) }, tx);
        await sesiones.cerrarDe(usuario.id, tx, CodigoVerificacion.huella(token));
        await registrar(actor, 'Contraseña cambiada', 'Desde el perfil; se cerraron las demás sesiones', tx, { objetivoId: usuario.id });
        await correo.guardarCorreo({
          to: usuario.correo,
          subject: 'Tu contraseña de SUMA cambió',
          text: 'La contraseña de tu cuenta SUMA se cambió. Si no fuiste tú, recupera tu acceso y contacta a soporte.',
        }, {}, tx);
      });
      return { ok: true };
    },
    /** HU-056 / RF-46-1: perfil Público o Privado (Privado por defecto). */
    async privacidad(actor, publico) {
      if (typeof publico !== 'boolean') fail('Elige si tu perfil es Público o Privado.', 400, { perfilPublico: 'Elige Público o Privado.' });
      await cuentas.actualizar(actor.usuario.id, { perfilPublico: publico });
      await registrar(actor, 'Privacidad del perfil', 'Perfil ' + (publico ? 'Público' : 'Privado'), undefined, { objetivoId: actor.usuario.id });
      return sesion.perfilActualizado(actor.usuario.id);
    },
    /** HU-056 / RF-46-2 y RF-46-3: lo único que otro usuario puede ver de un perfil Público. */
    async verPublico(pedido) {
      const id = Number.parseInt(pedido, 10);
      if (!Number.isSafeInteger(id) || id < 1) fail('Perfil no encontrado.', 404);
      return PerfilPublico.desde(await cuentas.publico(id));
    },
    /** RF-03-3: baja lógica; conserva el historial de referidos y puntos y la bitácora. */
    async darDeBaja(actor, pedido) {
      const usuario = actor.usuario;
      if (usuario.esAdmin) fail('Una cuenta de administrador no se da de baja desde el perfil. Pide a otro administrador que la desactive.', 409);
      exigirClave(usuario, pedido.clave);
      const motivo = text(pedido.motivo, 200, 'motivo');
      await transaccion(async (tx) => {
        await cuentas.darDeBaja(usuario.id, now(), motivo || null, tx);
        await sesiones.cerrarDe(usuario.id, tx);
        await confirmaciones.olvidarCambio(usuario.id, tx);
        await registrar(actor, 'Baja de cuenta', motivo ? 'Motivo: ' + motivo : 'Sin motivo', tx, { objetivoId: usuario.id });
      });
      // RF-11-4: un referido cuya persona se da de baja queda Rechazado con causa.
      await despues(() => validacion.alCambiarUsuario(usuario.id));
    },
  };
}
