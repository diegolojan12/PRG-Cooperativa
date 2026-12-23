/** Registro de una persona y confirmación de su correo (RF-01, RF-47). */
import { despues } from '../../../comun/despues.mjs';
import { provincia } from '../../../comun/dominio/provincias.mjs';
import { hoyEcuador } from '../../../comun/dominio/calendario.mjs';
import { cedulaDe, celularValido, email, fail, fechaNacimientoDe, mask, nombreEnSuma, now, password, text } from '../../../comun/entrada.mjs';
import { CodigoReferido } from '../../referidos/dominio/referidos.mjs';
import { AceptacionTerminos, CuentaCooperativa } from '../dominio/acceso.mjs';
import { hashPassword } from '../dominio/clave.mjs';

/**
 * @param {{ cuentas: import('./puertos.mjs').RepositorioCuentas, personas: import('./puertos.mjs').Personas,
 *   aviso: ReturnType<typeof import('./aviso.mjs').crearAviso>, confirmacion: ReturnType<typeof import('./confirmacion-correo.mjs').crearConfirmacionCorreo>,
 *   unicidad: ReturnType<typeof import('./unicidad.mjs').crearUnicidad>, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, notificar: import('./puertos.mjs').Notificar, parametros: import('./puertos.mjs').Parametros,
 *   correo: import('./puertos.mjs').Correo, cifrado: import('./puertos.mjs').Cifrado, validacion: import('./puertos.mjs').Validacion,
 *   baseClientes: import('./puertos.mjs').BaseClientes, invitaciones: import('./puertos.mjs').Invitaciones }} puertos
 */
export function crearRegistro({
  cuentas, personas, aviso, confirmacion, unicidad, transaccion, registrar, notificar, parametros, correo, cifrado, validacion, baseClientes, invitaciones,
}) {
  const enviarConfirmacion = (destino, prueba, tx) => correo.guardarCorreo({
    to: destino,
    subject: 'Confirma tu correo en SUMA',
    text: 'Tu código de confirmación es ' + prueba.codigo + '. Vence en 10 minutos y es de un solo uso.',
  }, { vence: prueba.vence, vigencia: ['CONFIRMACION', prueba.huella] }, tx);

  /** El código debe ser de un socio con la cuenta aprobada. */
  async function exigirInvitacion(valor) {
    const { codigo } = new CodigoReferido(text(valor, 8, 'codigoReferido').toUpperCase());
    if (!CuentaCooperativa.estaAprobada((await personas.participantePorCodigo(codigo))?.cuentaEstado))
      fail('Este código de invitación no es válido.', 400, { codigoReferido: 'Este código no es válido. Revísalo con quien te invitó o deja el campo vacío.' });
  }

  return {
    async confirmarCorreo(pedido) {
      const usuarioId = await confirmacion.confirmar(pedido.token, pedido.codigo);
      if (!usuarioId)
        fail('El código no es correcto, venció o agotó sus intentos. Solicita otro.', 400, { codigo: 'Verifica los seis dígitos o solicita un código nuevo.' });
      // RF-11-4 / RF-50: con el correo confirmado se valida la cuenta y se reevalúa su referido.
      await despues(() => validacion.alCambiarUsuario(usuarioId));
      return { ok: true };
    },
    async reenviarConfirmacion(pedido) {
      correo.exigirCorreoDisponible();
      const prueba = await confirmacion.reenviar(pedido.token, enviarConfirmacion);
      return { ok: true, ...(correo.devExpose() ? { devCodigo: prueba.codigo } : {}) };
    },

    /** Antes de pedir la cédula: ¿el código existe y puede invitar? */
    async revisarInvitacion(pedido) {
      await exigirInvitacion(pedido.codigoReferido);
      return { ok: true };
    },

    /**
     * La invitación es para personas nuevas: con la cédula se sabe antes de llenar el formulario.
     * @returns {Promise<{ estado: 'NUEVA'|'CON_CUENTA'|'CON_PERFIL'|'SIN_RESPUESTA' }>} SIN_RESPUESTA: se deja seguir y se consulta después
     */
    async revisarInvitado(pedido) {
      const cedula = cedulaDe(pedido.cedula);
      await exigirInvitacion(pedido.codigoReferido);
      if (await unicidad.cedulaRegistrada(cedula)) return { estado: 'CON_PERFIL' };
      const consulta = await baseClientes.buscar({ cedula }).catch(/** @returns {import('./puertos.mjs').RespuestaClientes} */ () => ({ disponible: false }));
      return { estado: !consulta.disponible ? 'SIN_RESPUESTA' : consulta.cliente ? 'CON_CUENTA' : 'NUEVA' };
    },

    /** Antes de pedir la contraseña: ¿el correo y el celular están libres? Dice de una vez todo lo que hay que cambiar. */
    async revisarDisponibles(pedido) {
      const campos = await unicidad.contactoOcupado(email(pedido.correo), celularValido(pedido.celular));
      const [primero] = Object.values(campos);
      if (primero) fail(primero, 409, campos);
      return { ok: true };
    },

    async registrarse(ip, pedido) {
      if ((await parametros(['registroAbierto'])).registroAbierto !== 'true') fail('El registro está cerrado. Contacta a la cooperativa.', 403);
      const p = { nombre: nombreEnSuma(pedido.nombre), correo: email(pedido.correo), celular: celularValido(pedido.celular) },
        // Solo la invitación exige la cédula; los demás la dan después, en «Mi perfil».
        conCedula = Boolean(pedido.codigoReferido || pedido.cedula),
        cedula = conCedula ? cedulaDe(pedido.cedula) : null,
        nacimiento = conCedula ? fechaNacimientoDe(pedido.fechaNacimiento) : null,
        provinciaUsuario = provincia(pedido.provincia),
        clave = password(pedido.clave);
      if (clave !== pedido.confirmacionClave) fail('Las contraseñas no coinciden.', 400, { confirmacionClave: 'Repite exactamente la contraseña.' });
      const textos = await aviso.vigente();
      const aceptacion = new AceptacionTerminos(textos, pedido.aceptaTerminos, pedido.versionAviso, now());
      correo.exigirCorreoDisponible();
      const codigo = pedido.codigoReferido ? new CodigoReferido(text(pedido.codigoReferido, 8, 'codigoReferido').toUpperCase()) : null;
      // Quien llega con un código es referido: no tiene cuenta en la Cooperativa, así que no se le pide.
      const cuenta = pedido.cuenta && !codigo ? new CuentaCooperativa(pedido.cuenta, pedido.tipoCuenta) : null;
      if (codigo)
        await invitaciones.exigirNoCliente({ ...p, cedula, fechaNacimiento: nacimiento }, 'codigoReferido', 'Ya tienes una cuenta en la Cooperativa. Regístrate sin la invitación y verifícala en «Mi perfil».');
      const prueba = await transaccion(async (tx) => {
        let socio;
        if (codigo) {
          socio = await personas.participantePorCodigo(codigo.codigo, tx, { bloquear: true });
          if (!CuentaCooperativa.estaAprobada(socio?.cuentaEstado) || socio?.correo === p.correo)
            fail('El código no pertenece a un socio con una cuenta aprobada.', 400, { codigoReferido: 'Revisa el código o continúa sin él.' });
        }
        if (cuenta) await unicidad.validarCuentaDisponible(cuenta.numeroCuenta, tx);
        const celularIndice = await unicidad.exigirCelularLibre(p.celular, null, tx, 'Escribe otro número o recupera tu cuenta.');
        if (cedula) await unicidad.exigirCedulaLibre(cedula, null, tx);
        // RF-47-4: si el administrador publicó otra versión mientras la persona se registraba, debe aceptarla.
        await aviso.bloquear(tx);
        const vigente = await aviso.vigente(tx);
        if (vigente.version !== textos.version || vigente.terminos !== textos.terminos || vigente.privacidad !== textos.privacidad)
          fail('Se publicó una nueva versión de los términos. Ábrela y acéptala para continuar.', 409, {
            aceptaTerminos: 'Vuelve a abrir los textos vigentes y marca la casilla.',
          });
        await aviso.fijarInicial(textos, tx);
        const user = await cuentas.registrar({
          nombre: p.nombre,
          correo: cifrado.cifrar('correo', p.correo),
          celular: cifrado.cifrar('celular', p.celular),
          passwordHash: hashPassword(clave),
          cuenta: cifrado.cifrar('cuenta', cuenta?.numeroCuenta ?? null),
          tipoCuenta: cuenta?.tipoCuenta ?? null,
          cuentaEstado: cuenta?.estado ?? null,
          correoIndice: cifrado.correoIndice(p.correo),
          cuentaIndice: cifrado.cuentaIndice(cuenta?.numeroCuenta),
          cuentaSolicitadaEn: cuenta ? now() : null,
          celularIndice,
          provincia: provinciaUsuario,
          cedula: cifrado.cifrar('cedula', cedula),
          cedulaIndice: cedula ? cifrado.cedulaIndice(cedula) : null,
          fechaNacimiento: cifrado.cifrar('fechaNacimiento', nacimiento),
          cedulaEn: cedula ? now() : null,
          identidadDia: cedula ? hoyEcuador() : null,
        }, tx);
        await aviso.aceptar(user.id, aceptacion, tx);
        const validacionId = cuenta ? await validacion.solicitar(user.id, cuenta.tipoCuenta, tx) : null;
        const actor = { usuario: user, ip };
        if (socio) await invitaciones.asociarAlRegistrarse(actor, { socio, persona: p, provincia: provinciaUsuario }, tx);
        await registrar(actor, 'Registro', 'Nuevo socio registrado', tx, { objetivoId: user.id });
        await notificar(
          user.id,
          'Bienvenido a SUMA',
          cuenta
            ? 'Validaremos tu cuenta de la Cooperativa automáticamente cuando confirmes tu correo.'
            : socio
              ? 'Para completar tu invitación abre tu cuenta de ahorro en cualquier agencia de la Cooperativa, con tu cédula. La reconoceremos sola.'
              : 'Ya puedes aprender, jugar y ganar puntos. ¿Tienes una cuenta en la Cooperativa? Verifícala en «Mi perfil» con tu cédula y tu fecha de nacimiento para invitar y canjear.',
          tx,
        );
        const emitida = await confirmacion.iniciar(user.id, tx);
        await enviarConfirmacion(p.correo, emitida, tx);
        return { ...emitida, usuarioId: user.id, validacionId };
      });
      // Registra la causa inicial (correo sin confirmar) y el estado del referido asociado.
      // El referido recibe el correo de apertura al pasar a En revisión de cuenta.
      await despues(() => validacion.alCambiarUsuario(prueba.usuarioId));
      return { ok: true, requiereConfirmacion: true, token: prueba.token, destino: mask(p.correo), ...(correo.devExpose() ? { devCodigo: prueba.codigo } : {}) };
    },
  };
}
