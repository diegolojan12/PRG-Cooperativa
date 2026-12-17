/** Productos, asesor comercial y marcas aliadas. */
import { fail, idDe, json, now, pagina } from '../../comun/entrada.mjs';
import { CONVENIOS_INICIALES } from './dominio/convenios-iniciales.mjs';
import { CANALES, ESTADOS_SOLICITUD, HORARIOS, PRODUCTOS_INICIALES, SolicitudContacto } from './dominio/oportunidades.mjs';

export function crearAsesoria({ db, route, ajustes, saldo, log, notify, participante, current, esGestion }) {
  /* ---------- HU-065 / HU-066: productos y asesor comercial ---------- */
  route('get', '/productos', async (req, res) => {
    const user = await participante(req, 'productos');
    const productos = await db.query('SELECT clave,nombre,tipo,icono,resumen,condiciones FROM "ProductoCooperativa" WHERE activo ORDER BY orden');
    const solicitudes = await db.query(
      'SELECT id,producto,canal,horario,estado,"creadoEn","actualizadoEn" FROM "SolicitudContacto" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT 20',
      [user.id],
    );
    const s = await saldo(user.id);
    const { puntosAtencionPreferente } = await ajustes(['puntosAtencionPreferente']);
    res.json({
      productos, solicitudes, canales: CANALES, horarios: HORARIOS, estados: ESTADOS_SOLICITUD,
      atencionPreferente: s.acumulado >= Number(puntosAtencionPreferente ?? 300),
      umbralPreferente: Number(puntosAtencionPreferente ?? 300),
    });
  });
  route('post', '/productos/solicitudes', async (req, res) => {
    const user = await participante(req, 'productos');
    const [producto] = await db.query('SELECT clave,nombre FROM "ProductoCooperativa" WHERE clave=$1 AND activo', [String(req.body.producto ?? '')]);
    if (!producto) fail('Elige un producto.', 400, { producto: 'Elige un producto de la lista.' });
    const datos = SolicitudContacto.validar(req.body);
    const [abierta] = await db.query(
      `SELECT estado FROM "SolicitudContacto" WHERE "usuarioId"=$1 AND producto=$2 AND estado = ANY($3)`,
      [user.id, producto.clave, SolicitudContacto.ABIERTAS],
    );
    if (abierta) fail('Ya pediste información de este producto. Estado: ' + ESTADOS_SOLICITUD[abierta.estado] + '.', 409);
    const fecha = now();
    const [fila] = await db.query(
      `INSERT INTO "SolicitudContacto" ("usuarioId",producto,canal,horario,mensaje,"consentimientoEn","creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$6,$6,$6) RETURNING id`,
      [user.id, producto.clave, datos.canal, datos.horario, datos.mensaje, fecha],
    );
    await log(req, user, 'Solicitud de contacto creada', producto.nombre + ' · ' + CANALES[datos.canal], undefined, { objetivoId: fila.id });
    const asesores = await db.query(
      `SELECT u.id FROM "Usuario" u JOIN "RolPermiso" p ON p.rol=u.rol WHERE u.activo AND p.modulos::jsonb ? 'oportunidades' AND u.rol IN (SELECT clave FROM "Rol" WHERE NOT "alcanceGlobal")`,
    );
    for (const a of asesores) await notify(a.id, 'Nueva solicitud de contacto', producto.nombre + ' · ' + CANALES[datos.canal] + ' · ' + HORARIOS[datos.horario]);
    await notify(user.id, 'Recibimos tu solicitud', 'Un asesor te contactará por ' + CANALES[datos.canal].toLowerCase() + ' sobre ' + producto.nombre + '.');
    res.status(201).json({ id: fila.id });
  });
  route('get', '/oportunidades', async (req, res) => {
    const user = await current(req, 'oportunidades');
    if (!esGestion(user)) fail('Esta sección es para asesores.', 403);
    const actual = pagina(req.query.pagina);
    const estado = Object.hasOwn(ESTADOS_SOLICITUD, req.query.estado) ? req.query.estado : null;
    const producto = typeof req.query.producto === 'string' && req.query.producto ? req.query.producto.slice(0, 40) : null;
    const filtros = [estado, producto];
    const where = `WHERE ($1::text IS NULL OR s.estado=$1) AND ($2::text IS NULL OR s.producto=$2)`;
    const [{ total }] = await db.query(`SELECT COUNT(*) AS total FROM "SolicitudContacto" s ${where}`, filtros);
    const filas = await db.query(
      `SELECT s.*, p.nombre AS "productoNombre", u.nombre, u.correo, u.celular, u.provincia, a.nombre AS "asesorNombre"
       FROM "SolicitudContacto" s JOIN "ProductoCooperativa" p ON p.clave=s.producto JOIN "Usuario" u ON u.id=s."usuarioId"
       LEFT JOIN "Usuario" a ON a.id=s."asesorId" ${where} ORDER BY (s.estado='NUEVA') DESC, s."actualizadoEn" DESC LIMIT 20 OFFSET ${(actual - 1) * 20}`,
      filtros,
    );
    const conteos = await db.query('SELECT estado, COUNT(*) AS n FROM "SolicitudContacto" GROUP BY estado');
    res.json({
      items: filas.map((f) => ({ ...f, notas: json(f.notas) })),
      total: Number(total), pagina: actual, porPagina: 20,
      conteos: Object.fromEntries(conteos.map((c) => [c.estado, Number(c.n)])),
      estados: ESTADOS_SOLICITUD, canales: CANALES, horarios: HORARIOS,
      productos: await db.query('SELECT clave,nombre FROM "ProductoCooperativa" ORDER BY orden'),
    });
  });
  route('patch', '/oportunidades/:id', async (req, res) => {
    const user = await current(req, 'oportunidades');
    if (!esGestion(user)) fail('Esta sección es para asesores.', 403);
    const id = idDe(req.params.id, 'No se encontró la solicitud.');
    const fila = await db.transaction(async (client) => {
      const [s] = await db.query('SELECT s.*, p.nombre AS "productoNombre" FROM "SolicitudContacto" s JOIN "ProductoCooperativa" p ON p.clave=s.producto WHERE s.id=$1 FOR UPDATE OF s', [id], client);
      if (!s) fail('No se encontró la solicitud.', 404);
      const cambio = SolicitudContacto.cambiarEstado(s.estado, req.body.estado, req.body.nota);
      const notas = [...json(s.notas), { fecha: now(), autor: user.nombre, estado: cambio.estado, nota: cambio.nota }];
      const [f] = await db.query(
        'UPDATE "SolicitudContacto" SET estado=$2,notas=$3,"asesorId"=$4,"actualizadoEn"=$5 WHERE id=$1 RETURNING *',
        [id, cambio.estado, JSON.stringify(notas), user.id, now()],
        client,
      );
      await log(req, user, 'Solicitud actualizada', s.productoNombre + ': ' + ESTADOS_SOLICITUD[s.estado] + ' → ' + ESTADOS_SOLICITUD[cambio.estado], client, {
        objetivoId: id, datos: { anterior: s.estado, nuevo: cambio.estado },
      });
      await notify(s.usuarioId, 'Tu solicitud: ' + ESTADOS_SOLICITUD[cambio.estado], s.productoNombre + (cambio.estado === 'CONTACTADA' ? ': un asesor ya se comunicó contigo.' : '.'), client);
      return f;
    });
    res.json({ ...fila, notas: json(fila.notas) });
  });

  /* ---------- HU-067: marcas aliadas (público) ---------- */
  route('get', '/convenios', async (_req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    res.json(await db.query('SELECT marca AS nombre,logo,fondo,categoria,beneficio,ciudad,vigente FROM "Convenio" WHERE activo ORDER BY vigente DESC, orden'));
  });

  /** Contenido de partida (idempotente). */
  async function sembrar() {
    let orden = 0;
    for (const p of PRODUCTOS_INICIALES)
      await db.query(
        'INSERT INTO "ProductoCooperativa" (clave,nombre,tipo,icono,resumen,condiciones,orden) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (clave) DO NOTHING',
        [p.clave, p.nombre, p.tipo, p.icono, p.resumen, p.condiciones, (orden += 10)],
      );
    orden = 0;
    for (const c of CONVENIOS_INICIALES)
      await db.query(
        'INSERT INTO "Convenio" (marca,logo,fondo,categoria,beneficio,ciudad,vigente,orden) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (marca) DO NOTHING',
        [c.nombre, c.logo ?? null, c.fondo ?? null, c.categoria, c.beneficio, c.ciudad, c.vigente, (orden += 10)],
      );
  }

  return { sembrar };
}
