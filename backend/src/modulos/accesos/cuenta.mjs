/** Cédula y cuenta de la Cooperativa de la persona (RF-05, RF-50). */
import { despues } from '../../comun/despues.mjs';
import { cedulaDe, fail, now } from '../../comun/entrada.mjs';
import { CuentaCooperativa, publicUser } from './dominio/acceso.mjs';

export function rutasCuenta({
  db, route, cifrar, validacion, log, baseClientes, participa, cedulaIndice, validarCuentaDisponible,
  cuentaIndice, perfilActualizado, current, exigirCedulaLibre, esParticipante, rate,
}) {
  route('get', '/auth/cuenta', async (req, res) => {
    const usuario = await current(req);
    if (!esParticipante(usuario.rolInfo)) fail('La vinculación es para socios y clientes.', 403);
    const cuenta = usuario.cuenta
      ? new CuentaCooperativa(usuario.cuenta, usuario.tipoCuenta, usuario.cuentaEstado)
      : null;
    if (!cuenta) return res.json(null);
    // RNF-16: distingue rechazo confirmado, requisito pendiente y falla técnica con reintento.
    const [ultima] = await db.query(
      'SELECT estado,"tipoCausa",causa,intentos,"ultimoIntento","siguienteReintento" FROM "ValidacionCuenta" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT 1',
      [usuario.id],
    );
    res.json({
      numero: req.query.mostrar === '1' ? cuenta.numeroCuenta : cuenta.numeroEnmascarado(),
      tipo: cuenta.tipoCuenta, estado: publicUser(usuario).cuentaEstado,
      causa: ultima?.causa ?? usuario.cuentaCausa ?? null,
      tipoCausa: ultima?.tipoCausa ?? null,
      ultimoIntento: ultima?.ultimoIntento ?? null,
      siguienteReintento: ultima?.siguienteReintento ?? null,
    });
  });
  // La cuenta se abre en persona: se consulta a la Cooperativa si la cédula ya tiene una cuenta activa.
  route('post', '/auth/cuenta/reconocer', async (req, res) => {
    rate(req, 'reconocer', 60);
    const usuario = await current(req);
    if (!esParticipante(usuario.rolInfo)) fail('La verificación de cuenta es para socios y clientes.', 403);
    let respuesta = null;
    if (!publicUser(usuario).cuentaVerificada && usuario.cedula) {
      respuesta = await baseClientes.buscar(usuario).catch(() => ({ disponible: false }));
      if (respuesta.disponible) await validacion.aplicarConsulta(usuario.id, new Date(), respuesta);
    }
    const [actual] = await db.query('SELECT "cuentaEstado" FROM "Usuario" WHERE id=$1', [usuario.id]);
    const cuentaVerificada = CuentaCooperativa.estaAprobada(actual?.cuentaEstado);
    res.json({
      reconocida: cuentaVerificada && !publicUser(usuario).cuentaVerificada,
      cuentaVerificada,
      // No distingue «no existe» de «los datos no coinciden»: diría quién es socio de la Cooperativa.
      motivo: cuentaVerificada ? null : !usuario.cedula ? 'FALTA_CEDULA' : respuesta?.disponible ? 'SIN_CUENTA' : 'SIN_RESPUESTA',
      proximaVerificacion: validacion.turnos.proximo().toISOString(),
    });
  });
  /** Registra o corrige la cédula. Con la cuenta ya verificada no se cambia. */
  route('put', '/auth/cedula', async (req, res) => {
    rate(req, 'cedula', 10);
    const usuario = await current(req);
    if (!esParticipante(usuario.rolInfo)) fail('La cédula se pide solo a socios y referidos.', 403);
    const cedula = cedulaDe(req.body.cedula);
    await db.transaction(async (client) => {
      await exigirCedulaLibre(cedula, usuario.id, client);
      const [cambiada] = await db.query(
        `UPDATE "Usuario" SET cedula=$2,"cedulaIndice"=$3
         WHERE id=$1 AND (cedula IS NULL OR COALESCE("cuentaEstado",'') NOT IN ('APROBADO','APROBADA')) RETURNING id`,
        [usuario.id, cifrar('cedula', cedula), cedulaIndice(cedula)], client,
      );
      if (!cambiada) fail('Tu cuenta ya está verificada: la cédula no se puede cambiar. Escribe a soporte.', 409);
      await log(req, usuario, 'Cédula registrada', usuario.cedula ? 'Cédula corregida' : 'Cédula añadida al perfil', client, { objetivoId: usuario.id });
    });
    await despues(() => validacion.alCambiarUsuario(usuario.id));
    res.json(await perfilActualizado(usuario.id));
  });
  /**
   * Vincula una cuenta de la Cooperativa al usuario y la valida al momento contra la fuente institucional.
   */
  async function vincularCuenta(usuario, cuenta, req) {
    await db.transaction(async (client) => {
      const [actual] = await db.query(
        'SELECT "cuentaEstado",rol,activo FROM "Usuario" WHERE id=$1 FOR UPDATE', [usuario.id], client,
      );
      if (!actual?.activo || !(await participa(actual.rol, client))) fail('No tienes permiso para vincular una cuenta.', 403);
      if (actual.cuentaEstado && !['RECHAZADA','RECHAZADO'].includes(actual.cuentaEstado))
        fail('Ya tienes una cuenta vinculada o en validación.', 409);
      await validarCuentaDisponible(cuenta.numeroCuenta, client);
      await db.query(
        'UPDATE "Usuario" SET cuenta=$2,"tipoCuenta"=$3,"cuentaIndice"=$4,"cuentaEstado"=$5,"cuentaSolicitadaEn"=$6,"cuentaRevisadaEn"=NULL,"cuentaCausa"=NULL WHERE id=$1',
        [usuario.id, cifrar('cuenta', cuenta.numeroCuenta), cuenta.tipoCuenta, cuentaIndice(cuenta.numeroCuenta), cuenta.estado, now()], client,
      );
      // RF-05-6: un nuevo intento conserva el historial de validaciones anteriores.
      const id = await validacion.solicitar(usuario.id, cuenta.tipoCuenta, client);
      const extra = { objetivoId: usuario.id, datos: { validacionId: id } };
      await log(req, usuario, 'Vinculación solicitada', 'Validación automática iniciada', client, extra);
      return id;
    });
    // RF-05 / RF-50: la validación automática responde en la misma petición cuando la fuente está disponible.
    const [solicitud] = await db.query('SELECT id FROM "ValidacionCuenta" WHERE "usuarioId"=$1 AND estado=$2', [usuario.id, 'PENDIENTE']);
    return solicitud ? await despues(() => validacion.validarCuenta(solicitud.id)) : null;
  }
  route('post', '/auth/cuenta', async (req, res) => {
    const usuario = await current(req);
    if (!esParticipante(usuario.rolInfo)) fail('La vinculación es para socios y clientes.', 403);
    const cuenta = new CuentaCooperativa(req.body.cuenta, req.body.tipoCuenta);
    const resultado = await vincularCuenta(usuario, cuenta, req);
    const estado = resultado?.estado ?? 'PENDIENTE';
    res.status(201).json({
      cuentaEstado: estado,
      cuentaVerificada: estado === 'APROBADO',
      causa: resultado?.causa ?? null,
      tipoCausa: resultado?.tipoCausa ?? null,
    });
  });
}
