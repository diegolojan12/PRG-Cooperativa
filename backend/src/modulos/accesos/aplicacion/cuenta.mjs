/** Cédula y cuenta de la Cooperativa de la persona (RF-05, RF-50). */
import { despues } from '../../../comun/despues.mjs';
import { cedulaDe, fail, now } from '../../../comun/entrada.mjs';
import { CuentaCooperativa, publicUser } from '../dominio/acceso.mjs';

/**
 * @param {{ cuentas: import('./puertos.mjs').RepositorioCuentas, sesion: ReturnType<typeof import('./sesiones.mjs').crearSesiones>,
 *   unicidad: ReturnType<typeof import('./unicidad.mjs').crearUnicidad>, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, cifrado: import('./puertos.mjs').Cifrado,
 *   validacion: import('./puertos.mjs').Validacion, baseClientes: import('./puertos.mjs').BaseClientes }} puertos
 */
export function crearCuenta({ cuentas, sesion, unicidad, transaccion, registrar, cifrado, validacion, baseClientes }) {
  const soloParticipantes = (usuario, mensaje) => {
    if (!sesion.esParticipante(usuario.rolInfo)) fail(mensaje, 403);
  };
  return {
    async ver(usuario, mostrar) {
      soloParticipantes(usuario, 'La vinculación es para socios y clientes.');
      if (!usuario.cuenta) return null;
      const cuenta = new CuentaCooperativa(usuario.cuenta, usuario.tipoCuenta, usuario.cuentaEstado);
      // RNF-16: distingue rechazo confirmado, requisito pendiente y falla técnica con reintento.
      const ultima = await validacion.ultimaDe(usuario.id);
      return {
        numero: mostrar ? cuenta.numeroCuenta : cuenta.numeroEnmascarado(),
        tipo: cuenta.tipoCuenta, estado: publicUser(usuario).cuentaEstado,
        causa: ultima?.causa ?? usuario.cuentaCausa ?? null,
        tipoCausa: ultima?.tipoCausa ?? null,
        ultimoIntento: ultima?.ultimoIntento ?? null,
        siguienteReintento: ultima?.siguienteReintento ?? null,
      };
    },
    /** La cuenta se abre en persona: se consulta a la Cooperativa si la cédula ya tiene una cuenta activa. */
    async reconocer(usuario) {
      soloParticipantes(usuario, 'La verificación de cuenta es para socios y clientes.');
      const yaVerificada = publicUser(usuario).cuentaVerificada;
      let respuesta = null;
      if (!yaVerificada && usuario.cedula) {
        respuesta = await baseClientes.buscar(usuario).catch(() => ({ disponible: false }));
        if (respuesta.disponible) await validacion.aplicarConsulta(usuario.id, new Date(), respuesta);
      }
      const cuentaVerificada = CuentaCooperativa.estaAprobada(await cuentas.estadoCuenta(usuario.id));
      return {
        reconocida: cuentaVerificada && !yaVerificada,
        cuentaVerificada,
        // No distingue «no existe» de «los datos no coinciden»: diría quién es socio de la Cooperativa.
        motivo: cuentaVerificada ? null : !usuario.cedula ? 'FALTA_CEDULA' : respuesta?.disponible ? 'SIN_CUENTA' : 'SIN_RESPUESTA',
        proximaVerificacion: validacion.turnos.proximo().toISOString(),
      };
    },
    /** Registra o corrige la cédula. Con la cuenta ya verificada no se cambia. */
    async cambiarCedula(actor, pedido) {
      const usuario = actor.usuario;
      soloParticipantes(usuario, 'La cédula se pide solo a socios y referidos.');
      const cedula = cedulaDe(pedido);
      await transaccion(async (tx) => {
        await unicidad.exigirCedulaLibre(cedula, usuario.id, tx);
        if (!(await cuentas.cambiarCedula(usuario.id, cifrado.cifrar('cedula', cedula), cifrado.cedulaIndice(cedula), tx)))
          fail('Tu cuenta ya está verificada: la cédula no se puede cambiar. Escribe a soporte.', 409);
        await registrar(actor, 'Cédula registrada', usuario.cedula ? 'Cédula corregida' : 'Cédula añadida al perfil', tx, { objetivoId: usuario.id });
      });
      await despues(() => validacion.alCambiarUsuario(usuario.id));
      return sesion.perfilActualizado(usuario.id);
    },
    /** Vincula una cuenta de la Cooperativa y la valida al momento contra la fuente institucional (RF-05, RF-50). */
    async vincular(actor, pedido) {
      const usuario = actor.usuario;
      soloParticipantes(usuario, 'La vinculación es para socios y clientes.');
      const cuenta = new CuentaCooperativa(pedido.cuenta, pedido.tipoCuenta);
      await transaccion(async (tx) => {
        const actual = await cuentas.porId(usuario.id, tx, { bloquear: true });
        if (!actual?.activo || !(await sesion.participa(actual.rol, tx))) fail('No tienes permiso para vincular una cuenta.', 403);
        if (actual.cuentaEstado && !['RECHAZADA', 'RECHAZADO'].includes(actual.cuentaEstado)) fail('Ya tienes una cuenta vinculada o en validación.', 409);
        await unicidad.validarCuentaDisponible(cuenta.numeroCuenta, tx);
        await cuentas.vincularCuenta(usuario.id, {
          cuenta: cifrado.cifrar('cuenta', cuenta.numeroCuenta), tipoCuenta: cuenta.tipoCuenta,
          cuentaIndice: cifrado.cuentaIndice(cuenta.numeroCuenta), estado: cuenta.estado, fecha: now(),
        }, tx);
        // RF-05-6: un nuevo intento conserva el historial de validaciones anteriores.
        const id = await validacion.solicitar(usuario.id, cuenta.tipoCuenta, tx);
        await registrar(actor, 'Vinculación solicitada', 'Validación automática iniciada', tx, { objetivoId: usuario.id, datos: { validacionId: id } });
      });
      // La validación automática responde en la misma petición cuando la fuente está disponible.
      const pendiente = await validacion.pendienteDe(usuario.id);
      const resultado = pendiente ? await despues(() => validacion.validarCuenta(pendiente)) : null;
      const estado = resultado?.estado ?? 'PENDIENTE';
      return { cuentaEstado: estado, cuentaVerificada: estado === 'APROBADO', causa: resultado?.causa ?? null, tipoCausa: resultado?.tipoCausa ?? null };
    },
  };
}
