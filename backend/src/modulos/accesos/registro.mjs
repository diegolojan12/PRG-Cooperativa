/** Registro de una persona y confirmación de su correo (RF-01, RF-47). */
import { despues } from '../../comun/despues.mjs';
import { PROVINCIAS, provincia } from '../../comun/dominio/provincias.mjs';
import { cedulaDe, fail, mask, now, password, person, text } from '../../comun/entrada.mjs';
import { CodigoReferido } from '../referidos/dominio/referidos.mjs';
import { AceptacionTerminos, CuentaCooperativa } from './dominio/acceso.mjs';
import { hashPassword } from './dominio/clave.mjs';

export function rutasRegistro({
  exigirCorreoDisponible, asociarAlRegistrarse, validacion, cifrar, correoIndice, cuentaIndice,
  baseClientes, ROLES_PARTICIPANTES, confirmacionCorreo, guardarCorreo, rate, enviarEnlaceApertura,
  db, route, log, validarCuentaDisponible, exigirNoCliente, fijarAvisoInicial, avisoVigente,
  cedulaIndice, notify, celularIndice, exigirCedulaLibre, devExpose,
}) {
  const enviarConfirmacion = (correo, prueba, client) => guardarCorreo({
    to: correo,
    subject: 'Confirma tu correo en SUMA',
    text: 'Tu código de confirmación es ' + prueba.codigo + '. Vence en 10 minutos y es de un solo uso.',
  }, { vence: prueba.vence, vigencia: ['CONFIRMACION', prueba.huella] }, client);
  route('get', '/auth/provincias', async (_, res) => {
    res.json(PROVINCIAS);
  });
  route('post', '/auth/confirmar-correo', async (req, res) => {
    rate(req, 'confirmar-correo', 30);
    const usuarioId = await confirmacionCorreo.confirmar(req.body.token, req.body.codigo);
    if (!usuarioId)
      fail('El código no es correcto, venció o agotó sus intentos. Solicita otro.', 400, {
        codigo: 'Verifica los seis dígitos o solicita un código nuevo.',
      });
    // RF-11-4 / RF-50: con el correo confirmado se valida la cuenta y se reevalúa su referido.
    await despues(() => validacion.alCambiarUsuario(usuarioId));
    res.json({ ok: true });
  });
  route('post', '/auth/reenviar-confirmacion', async (req, res) => {
    rate(req, 'reenviar-confirmacion', 15);
    exigirCorreoDisponible();
    const prueba = await confirmacionCorreo.reenviar(req.body.token, enviarConfirmacion);
    res.json({ ok: true, ...(devExpose() ? { devCodigo: prueba.codigo } : {}) });
  });

  route('post', '/auth/register', async (req, res) => {
    rate(req, 'register', 12);
    const [setting] = await db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', [
      'registroAbierto',
    ]);
    if (setting?.valor !== 'true') fail('El registro está cerrado. Contacta a la cooperativa.', 403);
    const p = person(req.body),
      cedula = cedulaDe(req.body.cedula),
      provinciaUsuario = provincia(req.body.provincia),
      clave = password(req.body.clave);
    if (clave !== req.body.confirmacionClave)
      fail('Las contraseñas no coinciden.', 400, { confirmacionClave: 'Repite exactamente la contraseña.' });
    const aviso = await avisoVigente();
    const aceptacion = new AceptacionTerminos(aviso, req.body.aceptaTerminos, req.body.versionAviso, now());
    exigirCorreoDisponible();
    const codigo = req.body.codigoReferido
      ? new CodigoReferido(text(req.body.codigoReferido, 8, 'codigoReferido').toUpperCase())
      : null;
    // Quien llega con un código es referido: no tiene cuenta en la Cooperativa, así que no se le pide.
    const cuenta = req.body.cuenta && !codigo
      ? new CuentaCooperativa(req.body.cuenta, req.body.tipoCuenta)
      : null;
    if (codigo)
      await exigirNoCliente({ ...p, cedula }, 'codigoReferido',
        'Ya tienes una cuenta en la Cooperativa. Quita el código para registrarte como socio.');
    const prueba = await db.transaction(async (client) => {
      let socio;
      if (codigo) {
        [socio] = await db.query(
          'SELECT id,correo,"cuentaEstado" FROM "Usuario" WHERE "codigoReferido"=$1 AND activo=$2 AND rol IN (' + ROLES_PARTICIPANTES + ') FOR UPDATE',
          [codigo.codigo, true], client,
        );
        if (!CuentaCooperativa.estaAprobada(socio?.cuentaEstado) || socio.correo === p.correo)
          fail('El código no pertenece a un socio con una cuenta aprobada.', 400, {
            codigoReferido: 'Revisa el código o continúa sin él.',
          });
      }
      if (cuenta) await validarCuentaDisponible(cuenta.numeroCuenta, client);
      let validacionId = null;
      const indice = celularIndice(p.celular);
      await db.query('SELECT pg_advisory_xact_lock(15274004, hashtext($1))', [indice ?? p.celular], client);
      const [duplicado] = await db.query(
        'SELECT id FROM "Usuario" WHERE COALESCE("celularIndice",celular)=$1', [indice ?? p.celular], client,
      );
      if (duplicado) fail('Ese celular ya está registrado.', 409, { celular: 'Escribe otro número o recupera tu cuenta.' });
      await exigirCedulaLibre(cedula, null, client);
      // RF-47-4: si el administrador publicó otra versión mientras la persona se registraba, debe aceptarla.
      await db.query('LOCK TABLE "AvisoPrivacidad" IN SHARE ROW EXCLUSIVE MODE', [], client);
      const vigente = await avisoVigente(client);
      if (vigente.version !== aviso.version || vigente.terminos !== aviso.terminos || vigente.privacidad !== aviso.privacidad)
        fail('Se publicó una nueva versión de los términos. Ábrela y acéptala para continuar.', 409, {
          aceptaTerminos: 'Vuelve a abrir los textos vigentes y marca la casilla.',
        });
      await fijarAvisoInicial(aviso, client);
      const [user] = await db.query(
        'INSERT INTO "Usuario" (nombre,correo,celular,"passwordHash",cuenta,"tipoCuenta","cuentaEstado","correoIndice","cuentaIndice","cuentaSolicitadaEn","celularIndice","correoVerificado",provincia,cedula,"cedulaIndice") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *',
        [
          p.nombre,
          cifrar('correo', p.correo),
          cifrar('celular', p.celular),
          hashPassword(clave),
          cifrar('cuenta', cuenta?.numeroCuenta ?? null),
          cuenta?.tipoCuenta ?? null,
          cuenta?.estado ?? null,
          correoIndice(p.correo),
          cuentaIndice(cuenta?.numeroCuenta),
          cuenta ? now() : null,
          indice,
          false,
          provinciaUsuario,
          cifrar('cedula', cedula),
          cedulaIndice(cedula),
        ],
        client,
      );
      await db.query('INSERT INTO "AceptacionTerminos" ("usuarioId",version,fecha) VALUES ($1,$2,$3)',
        [user.id, aceptacion.version, aceptacion.fecha], client);
      if (cuenta) validacionId = await validacion.solicitar(user.id, cuenta.tipoCuenta, client);
      if (socio) await asociarAlRegistrarse({ req, user, socio, persona: p, provincia: provinciaUsuario }, client);
      await log(req, user, 'Registro', 'Nuevo socio registrado', client, { objetivoId: user.id });
      await notify(
        user.id,
        'Bienvenido a SUMA',
        cuenta
          ? 'Validaremos tu cuenta de la Cooperativa automáticamente cuando confirmes tu correo.'
          : 'Para invitar necesitas una cuenta de ahorro. Se abre en persona, en cualquier agencia de la Cooperativa: da el mismo correo o celular que usas aquí y la reconoceremos por tu cédula.',
        client,
      );
      const emitida = await confirmacionCorreo.iniciar(user.id, client);
      await enviarConfirmacion(p.correo, emitida, client);
      return { ...emitida, usuarioId: user.id, validacionId, referido: !!socio };
    });
    // Registra la causa inicial (correo sin confirmar) y el estado del referido asociado.
    // El referido recibe el enlace de apertura al pasar a En revisión de cuenta.
    await despues(() => validacion.alCambiarUsuario(prueba.usuarioId));
    // Sin código y sin cuenta: también recibe el enlace, salvo que ya sea cliente.
    if (!cuenta && !prueba.referido)
      await despues(async () => {
        const consulta = await baseClientes.buscar({ ...p, cedula });
        if (consulta.disponible && !consulta.cliente) await enviarEnlaceApertura({ persona: { nombre: p.nombre, correo: p.correo } });
      });
    res.status(201).json({
      ok: true, requiereConfirmacion: true, token: prueba.token, destino: mask(p.correo),
      ...(devExpose() ? { devCodigo: prueba.codigo } : {}),
    });
  });
}
