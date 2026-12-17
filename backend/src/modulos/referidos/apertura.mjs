import { fail } from '../../comun/entrada.mjs';
import { publicUser } from '../accesos/dominio/acceso.mjs';

export function rutasApertura({ rate, log, db, cooperativa, route, current, admin, esParticipante, validacion }) {
  /* ---------- Formulario virtual de apertura (demostración): SUMA solo lo reenvía a la Cooperativa ---------- */
  route('get', '/apertura/opciones', async (_, res) => {
    res.json(await cooperativa.catalogo());
  });
  route('post', '/apertura/solicitudes', async (req, res) => {
    rate(req, 'apertura', 10);
    // Desde el panel de SUMA los datos que identifican a la persona son los de su propio perfil.
    if (req.body.desdeSuma === true) {
      const usuario = await current(req);
      if (!esParticipante(usuario.rolInfo)) fail('La apertura desde SUMA es para socios y referidos.', 403);
      if (publicUser(usuario).cuentaVerificada) fail('Tu cuenta de la Cooperativa ya está verificada.', 409);
      if (!usuario.cedula) fail('Primero registra tu cédula en Mi cuenta.', 409, { cedula: 'Regístrala en Mi cuenta.' });
      if (String(req.body.cedula ?? '').trim() !== usuario.cedula)
        fail('Usa la cédula de tu perfil de SUMA.', 400, { cedula: 'Debe ser la misma que registraste en SUMA.' });
      if (String(req.body.correo ?? '').trim().toLowerCase() !== usuario.correo)
        fail('Usa el correo de tu cuenta de SUMA.', 400, { correo: 'Debe ser el mismo correo con el que ingresas a SUMA.' });
    }
    const { desdeSuma: _desdeSuma, ...datos } = req.body;
    res.status(201).json(await cooperativa.solicitarCuenta(datos));
  });
  route('get', '/apertura/solicitudes/:id', async (req, res) => {
    res.json(await cooperativa.consultarSolicitud(req.params.id));
  });

  /* ---------- Verificación con la Cooperativa: estado y ejecución a pedido (administración) ---------- */
  let verificacionManual = null;
  route('get', '/cooperativa/verificaciones', async (req, res) => {
    await admin(req, 'usuarios');
    res.json({
      conectada: await cooperativa.disponible(),
      horas: validacion.turnos.horas,
      proxima: validacion.turnos.proximo().toISOString(),
      ultimas: await db.query(
        'SELECT id,origen,fecha,completa,consultadas,"nuevosSocios" FROM "VerificacionCooperativa" ORDER BY id DESC LIMIT 5',
      ),
    });
  });
  route('post', '/cooperativa/verificaciones', async (req, res) => {
    rate(req, 'verificar-cooperativa', 30);
    const usuario = await admin(req, 'usuarios');
    // Dos pedidos a la vez comparten la misma ejecución.
    verificacionManual ??= validacion.verificarConCooperativa('MANUAL').finally(() => (verificacionManual = null));
    const resultado = await verificacionManual;
    await log(req, usuario, 'Verificación con la Cooperativa', resultado.completa ? 'Completa' : 'Sin respuesta completa', undefined, {
      datos: { consultadas: resultado.consultadas, nuevosSocios: resultado.nuevosSocios },
    });
    res.json(resultado);
  });
}
