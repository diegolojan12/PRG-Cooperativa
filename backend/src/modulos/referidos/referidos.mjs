import QRCode from 'qrcode';
import { despues } from '../../comun/despues.mjs';
import { finDelDia, inicioDelDia, toDate } from '../../comun/dominio/calendario.mjs';
import { provincia } from '../../comun/dominio/provincias.mjs';
import { csv, fail, fecha, now, pagina, person, text } from '../../comun/entrada.mjs';
import { CuentaCooperativa, publicUser } from '../accesos/dominio/acceso.mjs';
import { CodigoReferido, ESTADOS_ABIERTOS, ESTADOS_REFERIDO, Referido } from './dominio/referidos.mjs';

const ASOCIACION_DIAS = 30; // RF-11-5
const POR_PAGINA_SOCIO = 10;
const POR_PAGINA_REFERIDOS = 20; // RF-11-3
const STATES = Referido.estados;

export function rutasReferidos({
  claveCorreo, cifrar, correoIndice, participa, validacion, current, ROLES_PARTICIPANTES,
  db, generarCodigo, route, esParticipante, rate, log, exigirNoCliente, notify, admin,
}) {
  /* ---------- Referidos (RF-11-3 a RF-11-6) ---------- */
  function referralFilters(req, user, soloPendientes = false) {
    const where = ['r."eliminadoEn" IS NULL'],
      values = [];
    const add = (sql, value) => {
      values.push(value);
      where.push(sql.replace('?', `$${values.length}`));
    };
    if (!user.esAdmin) add('r."socioId"=?', user.id);
    const q = req.query;
    if (soloPendientes) add('r.estado = ANY(?)', ESTADOS_ABIERTOS);
    else if (q.estado) {
      if (!STATES.includes(q.estado)) fail('Estado no válido.');
      add('r.estado=?', q.estado);
    }
    const desde = fecha(q.desde, 'desde'),
      hasta = fecha(q.hasta, 'hasta');
    if (desde && hasta && desde > hasta) fail('La fecha inicial debe ser anterior o igual a la final.', 400, { hasta: 'Selecciona una fecha igual o posterior al inicio.' });
    if (desde) add('r."creadoEn">=?', inicioDelDia(desde));
    if (hasta) add('r."creadoEn"<=?', finDelDia(hasta));
    if (user.esAdmin) {
      if (q.campania) add('r.campania=?', text(q.campania, 100, 'campania'));
      if (q.provincia) add('r.provincia=?', text(q.provincia, 100, 'provincia'));
    }
    const buscar = text(q.buscar, 100, 'buscar').toLowerCase();
    if (buscar) {
      if (user.esAdmin) {
        values.push('%' + buscar + '%');
        const n = '$' + values.length;
        values.push(claveCorreo(buscar));
        const correo = '$' + values.length;
        where.push('(LOWER(r.nombre) LIKE ' + n + ' OR COALESCE(r."correoIndice",r.correo)=' + correo + ' OR LOWER(u.nombre) LIKE ' + n + ')');
      } else {
        // RF-39-1: el socio solo busca por el nombre de pila de sus referidos.
        add("LOWER(SPLIT_PART(TRIM(r.nombre), ' ', 1)) LIKE ?", '%' + buscar + '%');
      }
    }
    return { sql: where.join(' AND '), values };
  }
  /** RF-11-3: estado, etapas del seguimiento, causa y último intento. */
  const shapeReferral = (r) => new Referido(r).consultaAdmin();
  route('get', '/referidos', async (req, res) => {
    const user = await current(req, 'referidos');
    const { sql, values } = referralFilters(req, user);
    const porPagina = user.esAdmin ? POR_PAGINA_REFERIDOS : POR_PAGINA_SOCIO;
    const actual = pagina(req.query.pagina);
    const from = 'FROM "Referido" r JOIN "Usuario" u ON u.id=r."socioId"';
    const [{ total }] = await db.query(`SELECT COUNT(*) AS total ${from} WHERE ${sql}`, values);
    const rows = await db.query(
      `SELECT r.*,u.nombre AS socio ${from} WHERE ${sql} ORDER BY r.id DESC LIMIT ${porPagina} OFFSET ${(actual - 1) * porPagina}`,
      values,
    );
    const scope = user.esAdmin ? '' : 'AND "socioId"=$1';
    const counts = await db.query(
      `SELECT estado, COUNT(*) AS total FROM "Referido" WHERE "eliminadoEn" IS NULL ${scope} GROUP BY estado`,
      user.esAdmin ? [] : [user.id],
    );
    let filtros;
    if (user.esAdmin) {
      const opciones = await db.query('SELECT DISTINCT campania, provincia FROM "Referido" WHERE "eliminadoEn" IS NULL');
      const valores = (campo) => [...new Set(opciones.map((r) => r[campo]).filter(Boolean))].sort();
      filtros = { campanias: valores('campania'), provincias: valores('provincia') };
    }
    res.json({
      items: rows.map((r) => user.esAdmin ? shapeReferral(r) : new Referido(r).consultaSocio()),
      total: Number(total),
      pagina: actual,
      porPagina,
      filtros,
      porEstado: Object.fromEntries(
        STATES.map((s) => [s, Number(counts.find((c) => c.estado === s)?.total || 0)]),
      ),
    });
  });
  route('get', '/referidos/exportar', async (req, res) => {
    const user = await admin(req, 'referidos');
    const { sql, values } = referralFilters(req, { esAdmin: true }, true);
    const rows = await db.query(
      'SELECT r.nombre,r.correo,r.celular,u.nombre AS socio,r."creadoEn" FROM "Referido" r JOIN "Usuario" u ON u.id=r."socioId" WHERE ' + sql + ' ORDER BY r.id DESC',
      values,
    );
    const lineas = [
      ['Nombre', 'Correo', 'Celular', 'Socio referidor', 'Fecha de registro'],
      ...rows.map((r) => [r.nombre, r.correo, r.celular, r.socio, r.creadoEn]),
    ];
    // HU-024: la descarga de datos personales queda en la bitácora; el contacto no decide el estado.
    await log(req, user, 'Exportación de referidos pendientes', rows.length + ' registros para contacto comercial', undefined, {
      datos: { registros: rows.length },
    });
    res.attachment('SUMA-referidos.csv').type('text/csv').send('\uFEFF' + lineas.map((fila) => fila.map(csv).join(',')).join('\r\n'));
  });
  route('post', '/referidos/mi-codigo', async (req, res) => {
    const user = await current(req, 'referidos');
    const codigo = await db.transaction(async (client) => {
      const [actual] = await db.query(
        'SELECT id,rol,activo,"cuentaEstado","codigoReferido" FROM "Usuario" WHERE id=$1 FOR UPDATE',
        [user.id], client,
      );
      if (!actual?.activo || !(await participa(actual.rol, client)) || !CuentaCooperativa.estaAprobada(actual.cuentaEstado))
        fail('Necesitas una cuenta de la Cooperativa aprobada para generar tu enlace.', 403);
      return generarCodigo(actual, client);
    });
    const enlace = new CodigoReferido(codigo).enlace(process.env.FRONTEND_URL || 'http://localhost:4200');
    res.json({ codigo, enlace, qr: await QRCode.toDataURL(enlace, { width: 256 }) });
  });
  route('post', '/referidos', async (req, res) => {
    const user = await current(req, 'referidos'),
      p = person(req.body),
      provinciaReferido = provincia(req.body.provincia, { opcional: true });
    // El socio invita con su enlace o QR y la persona se registra sola; cargar datos a mano es solo de administración.
    if (!user.esAdmin)
      fail('Invita con tu enlace o tu código QR: la persona se registra por sí misma en SUMA.', 403);
    // Administración puede registrar el referido a nombre de un socio con cuenta aprobada.
    let socioId = user.id;
    if (req.body.socioId != null) {
      const [dueno] = await db.query('SELECT id,activo,"cuentaEstado" FROM "Usuario" WHERE id=$1', [Number(req.body.socioId) || 0]);
      if (!dueno?.activo || !CuentaCooperativa.estaAprobada(dueno.cuentaEstado))
        fail('El socio referidor debe tener una cuenta aprobada.', 409, { socioId: 'Selecciona un socio con cuenta verificada.' });
      socioId = dueno.id;
    }
    if (p.correo === user.correo) fail('Usa los datos de otra persona. No puedes referirte a ti mismo.', 400, {
      correo: 'Escribe el correo de la persona que quieres referir.',
    });
    if (req.body.consentimiento !== true)
      fail('Confirma que tienes autorización para compartir estos datos.', 400, {
        consentimiento: 'Marca la casilla para confirmar que la persona te autorizó.',
      });
    // Nueva lógica: solo se refiere a quien NO es cliente de la Cooperativa (consulta por correo: el socio no conoce su cédula).
    await exigirNoCliente({ correo: p.correo }, 'correo', 'Este correo ya es de un cliente de la Cooperativa. Refiere a otra persona.');
    const row = await db.transaction(async (client) => {
      const [ref] = await db.query(
        'INSERT INTO "Referido" (nombre,correo,celular,"socioId","creadoEn",notas,"correoIndice",provincia) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
        [p.nombre, cifrar('correo', p.correo), cifrar('celular', p.celular), socioId, now(), text(req.body.notas, 500, 'notas'), correoIndice(p.correo), provinciaReferido],
        client,
      );
      await log(req, user, 'Referido registrado', `Referido #${ref.id}: ${p.nombre}`, client, {
        objetivoId: ref.id,
      });
      await notify(socioId, 'Referido registrado', new Referido(ref).nombreDePila + ' se añadió a tus referidos.', client);
      return ref;
    });
    // Si la persona ya tiene cuenta en SUMA, recibe el enlace de apertura y pasa a En revisión.
    await despues(() => validacion.reevaluarReferido(row.id));
    const [actual] = await db.query('SELECT * FROM "Referido" WHERE id=$1', [row.id]);
    res.status(201).json(user.esAdmin ? shapeReferral(actual) : new Referido(actual).consultaSocio());
  });
  async function findReferral(id, user, client) {
    const numero = Number(id);
    if (!Number.isSafeInteger(numero) || numero < 1) fail('No se encontró el referido.', 404);
    const [ref] = await db.query(
      'SELECT * FROM "Referido" WHERE id=$1 AND "eliminadoEn" IS NULL' + ' FOR UPDATE',
      [numero],
      client,
    );
    if (!ref || (!user.esAdmin && ref.socioId !== user.id))
      fail('No se encontró el referido.', 404);
    return ref;
  }
  route('patch', '/referidos/:id', async (req, res) => {
    const user = await current(req, 'referidos');
    if (!user.esAdmin) fail('Solo administración corrige los datos de un referido.', 403);
    await db.transaction(async (client) => {
      const ref = await findReferral(req.params.id, user, client);
      if (ref.estado !== ESTADOS_REFERIDO.INICIAL)
        fail('Solo se editan referidos en estado Inicial. El estado lo decide la validación automática.', 403);
      if (ref.usuarioId) fail('Los datos de esta persona están vinculados a su cuenta.', 409);
      const p = person(req.body);
      await exigirNoCliente({ correo: p.correo }, 'correo', 'Este correo ya es de un cliente de la Cooperativa. Refiere a otra persona.');
      const provinciaReferido = provincia(req.body.provincia, { opcional: true }) ?? ref.provincia ?? null;
      await db.query(
        'UPDATE "Referido" SET nombre=$2,correo=$3,celular=$4,notas=$5,"correoIndice"=$6,provincia=$7 WHERE id=$1',
        [ref.id, p.nombre, cifrar('correo', p.correo), cifrar('celular', p.celular), text(req.body.notas, 500, 'notas'), correoIndice(p.correo), provinciaReferido],
        client,
      );
      await log(req, user, 'Referido actualizado', `Referido #${ref.id}: ${p.nombre}`, client, {
        objetivoId: ref.id,
      });
    });
    // RF-11: corregir la asociación inicia una nueva validación automática.
    await despues(() => validacion.reevaluarReferido(Number(req.params.id)));
    res.json({ ok: true });
  });
  // RF-11-4 / RNF-12: nadie dictamina a mano, ni siquiera administración; el sistema decide.
  route('patch', '/referidos/:id/dictamen', async (req) => {
    await current(req, 'referidos');
    fail('El estado del referido lo decide la validación automática. Administración solo consulta.', 403);
  });
  // RF-11-6: baja lógica que conserva el historial.
  route('patch', '/referidos/:id/baja', async (req, res) => {
    const user = await current(req, 'referidos');
    // El socio no borra referidos: si la persona no abre su cuenta en el plazo, queda Rechazada sola.
    if (!user.esAdmin) fail('Solo administración da de baja un referido.', 403);
    const motivo = text(req.body.motivo, 300, 'motivo');
    if (motivo.length < 5)
      fail('Indica el motivo de la baja.', 400, {
        motivo: 'Escribe al menos 5 caracteres, por ejemplo: Datos duplicados.',
      });
    await db.transaction(async (client) => {
      const ref = await findReferral(req.params.id, user, client);
      if (!user.esAdmin && !Referido.abierto(ref.estado))
        fail('Solo puedes dar de baja referidos que siguen en curso.', 403);
      await db.query(
        'UPDATE "Referido" SET "eliminadoEn"=$2,"eliminadoPor"=$3,"motivoBaja"=$4 WHERE id=$1',
        [ref.id, now(), user.id, motivo],
        client,
      );
      await log(req, user, 'Referido dado de baja', `Referido #${ref.id}: ${ref.nombre}`, client, {
        objetivoId: ref.id,
        datos: { motivo },
      });
    });
    res.json({ ok: true });
  });
  // RF-11-5: asociación manual de un usuario registrado sin código (máx. 30 días).
  const limiteAsociacion = () => new Date(Date.now() - ASOCIACION_DIAS * 86400000);
  route('get', '/referidos/asociables', async (req, res) => {
    await admin(req, 'referidos');
    const users = await db.query(
      'SELECT u.* FROM "Usuario" u WHERE u.rol IN (' + ROLES_PARTICIPANTES + ') AND u.activo=$1 AND u."creadoEn">=$2 AND NOT EXISTS (SELECT 1 FROM "Referido" r WHERE r."usuarioId"=u.id OR (COALESCE(r."correoIndice",r.correo)=COALESCE(u."correoIndice",u.correo) AND r."eliminadoEn" IS NULL)) ORDER BY u.id DESC',
      [true, limiteAsociacion()],
    );
    const socios = await db.query(
      'SELECT id,nombre,correo FROM "Usuario" WHERE rol IN (' + ROLES_PARTICIPANTES + ') AND activo=$1 AND "cuentaEstado" IN ($2,$3) ORDER BY nombre',
      [true, 'APROBADA', 'APROBADO'],
    );
    res.json({
      usuarios: users.filter((u) => toDate(u.creadoEn) >= limiteAsociacion()).map(publicUser),
      socios,
    });
  });
  route('post', '/referidos/asociar', async (req, res) => {
    const user = await admin(req, 'referidos');
    const usuarioId = Number(req.body.usuarioId),
      socioId = Number(req.body.socioId);
    if (![usuarioId, socioId].every((id) => Number.isSafeInteger(id) && id > 0) || usuarioId === socioId)
      fail('Elige un usuario y un socio referidor distintos.', 400, {
        socioId: 'El socio referidor debe ser otra persona.',
      });
    const row = await db.transaction(async (client) => {
      const [target] = await db.query(
        'SELECT * FROM "Usuario" WHERE id=$1 AND rol IN (' + ROLES_PARTICIPANTES + ') AND activo=$2 FOR UPDATE',
        [usuarioId, true], client,
      );
      const [socio] = await db.query(
        'SELECT * FROM "Usuario" WHERE id=$1 AND rol IN (' + ROLES_PARTICIPANTES + ') AND activo=$2',
        [socioId, true],
        client,
      );
      if (!target || !socio) fail('No se encontró el usuario o el socio.', 404);
      if (!CuentaCooperativa.estaAprobada(socio.cuentaEstado))
        fail('El socio referidor debe tener una cuenta aprobada.', 409, { socioId: 'Selecciona un socio con cuenta verificada.' });
      if (toDate(target.creadoEn) < limiteAsociacion())
        fail('Solo se puede asociar dentro de los 30 días siguientes al registro.', 409);
      const [existente] = await db.query(
        'SELECT id FROM "Referido" WHERE "usuarioId"=$1 OR (COALESCE("correoIndice",correo)=$2 AND "eliminadoEn" IS NULL)',
        [target.id, claveCorreo(target.correo)], client,
      );
      if (existente) fail('Este usuario ya tiene un referido asociado.', 409);
      await exigirNoCliente(target, 'usuarioId', 'Esta persona ya es cliente de la Cooperativa; no se puede referir.');
      const [ref] = await db.query(
        'INSERT INTO "Referido" (nombre,correo,celular,"socioId","creadoEn",notas,"usuarioId","correoIndice",provincia) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
        [
          target.nombre,
          cifrar('correo', target.correo),
          cifrar('celular', target.celular || ''),
          socio.id,
          now(),
          'Asociación manual por administración',
          target.id,
          correoIndice(target.correo),
          target.provincia ?? null,
        ],
        client,
      );
      await log(req, user, 'Asociación manual', `${target.nombre} → ${socio.nombre}`, client, {
        objetivoId: ref.id,
        datos: { usuarioId: target.id, socioId: socio.id },
      });
      await notify(socio.id, 'Nuevo referido asociado', new Referido(ref).nombreDePila + ' se asoció a tus referidos.', client);
      return ref;
    });
    // Asociar no equivale a aprobar: se aplican las mismas reglas automáticas.
    await despues(() => validacion.reevaluarReferido(row.id));
    const [actual] = await db.query('SELECT * FROM "Referido" WHERE id=$1', [row.id]);
    res.status(201).json(shapeReferral(actual));
  });

  // Se registra después de /referidos/asociables para no capturar esa ruta.
  /**
   * La persona referida consulta en qué etapa va su invitación (Inicial → En revisión → Exitoso).
   * Responde null si la cuenta no llegó por una invitación.
   */
  route('get', '/mi-invitacion', async (req, res) => {
    const user = await current(req);
    const [ref] = await db.query(
      `SELECT r.*, s.nombre AS "nombreSocio" FROM "Referido" r JOIN "Usuario" s ON s.id=r."socioId"
        WHERE r."usuarioId"=$1 AND r."eliminadoEn" IS NULL ORDER BY r."creadoEn" DESC LIMIT 1`,
      [user.id],
    );
    if (ref) return res.json(new Referido(ref).consultaInvitado(ref.nombreSocio));
    // Quien se registró sin invitación y aún no tiene cuenta de ahorro ve el mismo camino, sin socio.
    if (!esParticipante(user.rolInfo) || publicUser(user).cuentaVerificada) return res.json(null);
    const etapa = (clave, titulo, estado, fecha = null) => ({ clave, titulo, estado, fecha });
    res.json({
      socio: null,
      estado: 'EN_REVISION',
      causa: null,
      progreso: [
        etapa('INICIAL', 'Registro en SUMA', 'HECHA', user.creadoEn ?? null),
        etapa('EN_REVISION', 'Apertura de cuenta', 'EN_CURSO'),
        etapa('EXITOSO', 'Cuenta verificada', 'PENDIENTE'),
      ],
    });
  });

  route('get', '/referidos/:id', async (req, res) => {
    const user = await current(req, 'referidos');
    if (!user.esAdmin) fail('Solo administración consulta los datos completos de un referido.', 403);
    const ref = await db.transaction((client) => findReferral(req.params.id, user, client));
    res.json({
      id: ref.id, nombre: ref.nombre, correo: ref.correo, celular: ref.celular,
      notas: ref.notas ?? '', provincia: ref.provincia ?? null, estado: ref.estado,
    });
  });

  /**
   * HU-019 / RF-11-5: quien ya tenía cuenta abre un enlace de invitación e inicia sesión.
   * Se asocia al socio con las mismas reglas de la asociación manual (cuenta de 30 días o menos y
   * sin referidor previo). Asociar no equivale a aprobar: el estado lo decide la validación automática.
   */
  route('post', '/referidos/aceptar-invitacion', async (req, res) => {
    rate(req, 'aceptar-invitacion', 10);
    const user = await current(req);
    const codigo = new CodigoReferido(text(req.body.codigoReferido, 8, 'codigoReferido').toUpperCase());
    if (!esParticipante(user.rolInfo))
      fail('Las invitaciones son para socios y clientes.', 403, { codigoReferido: 'Tu tipo de cuenta no participa en referidos.' });
    const ref = await db.transaction(async (client) => {
      const [persona] = await db.query('SELECT * FROM "Usuario" WHERE id=$1 FOR UPDATE', [user.id], client);
      const [socio] = await db.query(
        'SELECT id,nombre,correo,"cuentaEstado" FROM "Usuario" WHERE "codigoReferido"=$1 AND activo=$2 AND rol IN (' + ROLES_PARTICIPANTES + ')',
        [codigo.codigo, true], client,
      );
      if (!socio || !CuentaCooperativa.estaAprobada(socio.cuentaEstado))
        fail('El código no pertenece a un socio con una cuenta aprobada.', 400, { codigoReferido: 'Revisa el enlace que recibiste.' });
      if (socio.id === persona.id) fail('No puedes usar tu propio enlace de invitación.', 409, { codigoReferido: 'Comparte tu enlace con otra persona.' });
      const [existente] = await db.query(
        'SELECT id,"socioId" FROM "Referido" WHERE "usuarioId"=$1 OR (COALESCE("correoIndice",correo)=$2 AND "eliminadoEn" IS NULL)',
        [persona.id, claveCorreo(persona.correo)], client,
      );
      if (existente)
        fail(existente.socioId === socio.id ? 'Ya eres referido de este socio.' : 'Tu cuenta ya está asociada a otro socio referidor.', 409, {
          codigoReferido: 'Solo se puede tener un socio referidor.',
        });
      await exigirNoCliente(persona, 'codigoReferido', 'Tu correo ya tiene una cuenta en la Cooperativa; las invitaciones son para personas nuevas.');
      if (toDate(persona.creadoEn) < limiteAsociacion())
        fail('Las invitaciones solo se asocian a cuentas creadas en los últimos ' + ASOCIACION_DIAS + ' días.', 409, {
          codigoReferido: 'Tu cuenta tiene más de ' + ASOCIACION_DIAS + ' días; las invitaciones son para personas nuevas.',
        });
      const [nuevo] = await db.query(
        'INSERT INTO "Referido" (nombre,correo,celular,"socioId","creadoEn",notas,"usuarioId","correoIndice",provincia) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
        [
          persona.nombre, cifrar('correo', persona.correo), cifrar('celular', persona.celular || ''), socio.id, now(),
          'Asociado por enlace al iniciar sesión', persona.id, correoIndice(persona.correo), persona.provincia ?? null,
        ],
        client,
      );
      await log(req, user, 'Referido asociado por enlace', 'Cuenta existente asociada al iniciar sesión con invitación', client, {
        objetivoId: nuevo.id, datos: { socioId: socio.id },
      });
      await notify(socio.id, 'Nuevo referido asociado', new Referido(nuevo).nombreDePila + ' aceptó tu invitación.', client);
      return { id: nuevo.id, socio: new Referido(socio).nombreDePila };
    });
    await despues(() => validacion.reevaluarReferido(ref.id));
    const [actual] = await db.query('SELECT estado,causa FROM "Referido" WHERE id=$1', [ref.id]);
    res.status(201).json({ asociado: true, socio: ref.socio, estado: actual.estado, causa: actual.causa });
  });
}
