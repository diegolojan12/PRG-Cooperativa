/** Cédula y cuenta de la Cooperativa de la persona (RF-05, RF-50). */
import { despues } from '../../../comun/despues.mjs';
import { hoyEcuador } from '../../../comun/dominio/calendario.mjs';
import { cedulaDe, fail, fechaNacimientoDe, now } from '../../../comun/entrada.mjs';
import { CuentaCooperativa, publicUser } from '../dominio/acceso.mjs';

/** Espera mínima entre dos consultas de la misma persona a la Cooperativa («Volver a consultar»). */
export const ESPERA_CONSULTA_MS = 60_000;
/** Veces al día que se puede escribir la cédula y la fecha de nacimiento: evita adivinar las de otra persona. */
export const INTENTOS_IDENTIDAD_DIA = 3;

/**
 * @param {{ cuentas: import('./puertos.mjs').RepositorioCuentas, sesion: ReturnType<typeof import('./sesiones.mjs').crearSesiones>,
 *   unicidad: ReturnType<typeof import('./unicidad.mjs').crearUnicidad>, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, cifrado: import('./puertos.mjs').Cifrado,
 *   validacion: import('./puertos.mjs').Validacion, baseClientes: import('./puertos.mjs').BaseClientes }} puertos
 */
export function crearCuenta({ cuentas, sesion, unicidad, transaccion, registrar, cifrado, validacion, baseClientes }) {
  /** Última consulta de cada persona: dentro de la espera se reutiliza su respuesta, sin volver a la Cooperativa. */
  const ultimas = new Map();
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
      const identidad = usuario.cedula && usuario.fechaNacimiento ? usuario.cedula + usuario.fechaNacimiento : null;
      let respuesta = null;
      let previa = null;
      // Un cliente también puede volver a consultar: quizá ya compró sus certificados y es socio.
      if ((!yaVerificada || publicUser(usuario).vinculo !== 'SOCIO') && identidad) {
        const ahora = Date.now();
        previa = ultimas.get(usuario.id);
        if (previa && previa.identidad === identidad && ahora - previa.en < ESPERA_CONSULTA_MS) {
          respuesta = previa.respuesta;
        } else {
          previa = null;
          respuesta = await baseClientes.buscar(usuario).catch(() => ({ disponible: false }));
          if (respuesta.disponible) await validacion.aplicarConsulta(usuario.id, new Date(ahora), respuesta);
          for (const [id, u] of ultimas) if (ahora - u.en >= ESPERA_CONSULTA_MS) ultimas.delete(id);
          ultimas.set(usuario.id, { en: ahora, identidad, respuesta });
        }
      }
      const consulta = ultimas.get(usuario.id);
      const cuentaVerificada = CuentaCooperativa.estaAprobada(await cuentas.estadoCuenta(usuario.id));
      const vinculo = cuentaVerificada ? ((await cuentas.porId(usuario.id))?.vinculo ?? null) : null;
      return {
        reconocida: cuentaVerificada && !yaVerificada,
        cuentaVerificada,
        vinculo,
        // No distingue «no existe» de «los datos no coinciden»: diría quién es socio de la Cooperativa.
        // La cuenta inactiva sí se avisa: solo si coinciden la cédula y la fecha de nacimiento.
        motivo: cuentaVerificada ? null : !identidad ? 'FALTA_CEDULA' : !respuesta?.disponible ? 'SIN_RESPUESTA'
          : respuesta.cliente && !respuesta.cliente.activa && respuesta.cliente.titularConfirmado ? 'CUENTA_INACTIVA' : 'SIN_CUENTA',
        proximaVerificacion: validacion.turnos.proximo().toISOString(),
        // Cuándo podrá volver a preguntar a la Cooperativa; consultaReciente: se respondió con la consulta anterior.
        siguienteConsultaEn: respuesta && consulta ? new Date(consulta.en + ESPERA_CONSULTA_MS).toISOString() : null,
        consultaReciente: Boolean(previa),
      };
    },
    /** Registra o corrige la cédula y la fecha de nacimiento, y consulta al momento. Con la cuenta verificada no se cambian. */
    async cambiarIdentidad(actor, pedido) {
      const usuario = actor.usuario;
      soloParticipantes(usuario, 'La cédula se pide solo a quienes participan en la comunidad.');
      const cedula = cedulaDe(pedido.cedula);
      const nacimiento = fechaNacimientoDe(pedido.fechaNacimiento);
      await transaccion(async (tx) => {
        const actual = (await cuentas.porId(usuario.id, tx, { bloquear: true })) ?? fail('No se encontró el usuario.', 404);
        const mismaCedula = actual.cedula === cedula;
        if (mismaCedula && actual.fechaNacimiento === nacimiento) return; // nada nuevo: no gasta un intento
        const dia = hoyEcuador();
        const intentos = (actual.identidadDia === dia ? actual.identidadIntentos : 0) + 1;
        if (intentos > INTENTOS_IDENTIDAD_DIA)
          fail('Ya cambiaste estos datos ' + INTENTOS_IDENTIDAD_DIA + ' veces hoy. Vuelve a intentarlo mañana o escribe a soporte.', 429);
        await unicidad.exigirCedulaLibre(cedula, usuario.id, tx);
        if (!(await cuentas.cambiarIdentidad(usuario.id, {
          cedula: cifrado.cifrar('cedula', cedula), cedulaIndice: cifrado.cedulaIndice(cedula),
          fechaNacimiento: cifrado.cifrar('fechaNacimiento', nacimiento), cedulaEn: mismaCedula ? actual.cedulaEn : now(), dia, intentos,
        }, tx)))
          fail('Tu cuenta ya está verificada: la cédula no se puede cambiar. Escribe a soporte.', 409);
        await registrar(actor, 'Cédula registrada', usuario.cedula ? 'Cédula o fecha de nacimiento corregida' : 'Cédula añadida al perfil', tx, { objetivoId: usuario.id });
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
