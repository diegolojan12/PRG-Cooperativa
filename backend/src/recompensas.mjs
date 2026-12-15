/**
 * Sprint 5 · Recompensas: catálogo, canje, entrega, favoritos y meta (HU-044 a HU-046, HU-058).
 * El saldo es el de la campaña de premios vigente (HU-064); un canje no baja el nivel (RF-16-1).
 */
import { Canje, ESTADOS_CANJE, FAVORITOS_MAX, faltantes, Premio, PREMIOS_DEMO } from './dominio/recompensas.mjs';

const POR_PAGINA_CANJES = 50;

export function crearRecompensas({ db, route, current, admin, log, notify, text, fail, pagina, fecha, inicioDelDia, finDelDia, now, publicUser, sprint4, demo }) {
  const { participante, saldo } = sprint4;
  const idDe = (valor, mensaje) => {
    const id = Number(valor);
    if (!Number.isSafeInteger(id) || id < 1) fail(mensaje, 404);
    return id;
  };
  const SIN_PREMIO = 'No se encontró el premio.';
  const leerPremio = async (id, client, bloquear = false) => {
    const [p] = await db.query('SELECT * FROM "Premio" WHERE id=$1' + (bloquear ? ' FOR UPDATE' : ''), [idDe(id, SIN_PREMIO)], client);
    if (!p) fail(SIN_PREMIO, 404);
    return p;
  };
  const metaDe = async (usuarioId, disponible) => {
    const [m] = await db.query(
      'SELECT p.id,p.nombre,p.costo FROM "MetaCanje" m JOIN "Premio" p ON p.id=m."premioId" WHERE m."usuarioId"=$1 AND p.activo',
      [usuarioId],
    );
    if (!m) return null;
    return { ...m, faltan: faltantes(m.costo, disponible), progreso: Math.min(100, Math.floor((Math.max(0, disponible) / m.costo) * 100)) };
  };

  /* ---------- Catálogo ---------- */
  route('get', '/recompensas', async (req, res) => {
    const user = await current(req, 'recompensas');
    if (user.esAdmin) {
      const items = await db.query(
        `SELECT p.*, (SELECT COUNT(*)::int FROM "Canje" c WHERE c."premioId"=p.id) AS canjes FROM "Premio" p ORDER BY p.activo DESC, lower(p.nombre)`,
      );
      res.json({ gestion: true, items, estados: ESTADOS_CANJE });
      return;
    }
    await participante(req, 'recompensas');
    const s = await saldo(user.id);
    const items = await db.query(
      `SELECT p.id,p.nombre,p.descripcion,p.costo,p.stock,p."imagenId",
              EXISTS (SELECT 1 FROM "PremioFavorito" f WHERE f."premioId"=p.id AND f."usuarioId"=$1) AS favorito
       FROM "Premio" p WHERE p.activo AND p.stock>0 ORDER BY p.costo, p.id`,
      [user.id],
    );
    res.json({
      gestion: false,
      saldo: s.disponible,
      temporada: s.temporada,
      puedeCanjear: publicUser(user).cuentaVerificada,
      items: items.map((p) => ({ ...p, faltan: faltantes(p.costo, s.disponible) })),
      meta: await metaDe(user.id, s.disponible),
      estados: ESTADOS_CANJE,
    });
  });
  const comprobarImagen = async (imagenId, user) => {
    if (imagenId === null || imagenId === undefined || imagenId === '') return null;
    const [a] = await db.query(
      `SELECT id FROM "Archivo" WHERE id=$1 AND tipo IN ('image/png','image/jpeg') AND "creadoPor"=$2`,
      [idDe(imagenId, 'No se encontró la imagen.'), user.id],
    );
    if (!a) fail('No se encontró la imagen.', 404);
    return a.id;
  };
  /** Un nombre repetido se informa en su campo. */
  const sinRepetir = async (trabajo) => {
    try {
      return await trabajo();
    } catch (error) {
      if (error.code !== '23505') throw error;
      return fail('Ya existe un premio con ese nombre.', 409, { nombre: 'Usa un nombre diferente.' });
    }
  };
  route('post', '/premios', async (req, res) => {
    const user = await admin(req, 'recompensas');
    const p = Premio.validar(req.body, text);
    const imagenId = await comprobarImagen(req.body.imagenId, user);
    const fila = await sinRepetir(() =>
      db.transaction(async (client) => {
        const [creado] = await db.query(
          'INSERT INTO "Premio" (nombre,descripcion,costo,stock,"imagenId","creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$6,$6) RETURNING *',
          [p.nombre, p.descripcion, p.costo, p.stock, imagenId, now()],
          client,
        );
        await log(req, user, 'Premio creado', p.nombre, client, { objetivoId: creado.id, datos: { costo: p.costo, stock: p.stock } });
        return creado;
      }),
    );
    res.status(201).json(fila);
  });
  route('put', '/premios/:id', async (req, res) => {
    const user = await admin(req, 'recompensas');
    const p = Premio.validar(req.body, text, { nuevo: false });
    const fila = await sinRepetir(() =>
      db.transaction(async (client) => {
        const actual = await leerPremio(req.params.id, client, true);
        const nueva = req.body.imagenId ?? null;
        const imagenId = nueva !== null && Number(nueva) === actual.imagenId ? actual.imagenId : await comprobarImagen(nueva, user);
        const [editado] = await db.query(
          'UPDATE "Premio" SET nombre=$2,descripcion=$3,costo=$4,stock=$5,"imagenId"=$6,"actualizadoEn"=$7 WHERE id=$1 RETURNING *',
          [actual.id, p.nombre, p.descripcion, p.costo, p.stock, imagenId, now()],
          client,
        );
        await log(req, user, 'Premio actualizado', p.nombre, client, {
          objetivoId: actual.id,
          datos: { anterior: { costo: actual.costo, stock: actual.stock }, nuevo: { costo: p.costo, stock: p.stock } },
        });
        return editado;
      }),
    );
    res.json(fila);
  });
  route('patch', '/premios/:id/estado', async (req, res) => {
    const user = await admin(req, 'recompensas');
    if (typeof req.body.activo !== 'boolean') fail('Indica si el premio queda activo.');
    const p = await leerPremio(req.params.id);
    const [fila] = await db.query('UPDATE "Premio" SET activo=$2,"actualizadoEn"=$3 WHERE id=$1 RETURNING *', [p.id, req.body.activo, now()]);
    await log(req, user, req.body.activo ? 'Premio activado' : 'Premio inactivado', p.nombre, undefined, { objetivoId: p.id });
    res.json(fila);
  });

  /* ---------- Canje (RF-33): todo o nada ---------- */
  route('post', '/premios/:id/canje', async (req, res) => {
    const user = await participante(req, 'recompensas');
    if (!publicUser(user).cuentaVerificada) fail('Para canjear necesitas tu cuenta de ahorro de la Cooperativa verificada.', 403);
    const comprobante = await db.transaction(async (client) => {
      // Primero la persona y luego el premio: dos canjes simultáneos no gastan el mismo saldo ni la misma unidad.
      await db.query('SELECT id FROM "Usuario" WHERE id=$1 FOR UPDATE', [user.id], client);
      const premio = await leerPremio(req.params.id, client, true);
      const s = await saldo(user.id, client);
      Canje.comprobar({ saldo: s.disponible, premio });
      const instante = now();
      const [canje] = await db.query(
        `INSERT INTO "Canje" (codigo,"usuarioId","premioId",premio,costo,"creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$6,$6)
         RETURNING id,codigo,premio,costo,estado,"creadoEn"`,
        [Canje.codigo(), user.id, premio.id, premio.nombre, premio.costo, instante],
        client,
      );
      await db.query('UPDATE "Premio" SET stock=stock-1 WHERE id=$1', [premio.id], client);
      await db.query(
        `INSERT INTO "MovimientoPuntos" (clave,"usuarioId",actividad,cantidad,fecha,detalle,"temporadaId") VALUES ($1,$2,'CANJE',$3,$4,$5,$6)`,
        ['canje:' + canje.id, user.id, -premio.costo, instante, 'Canje: ' + premio.nombre, s.temporada.id],
        client,
      );
      await db.query('DELETE FROM "MetaCanje" WHERE "usuarioId"=$1 AND "premioId"=$2', [user.id, premio.id], client);
      await log(req, user, 'Canje de premio', premio.nombre + ' · ' + canje.codigo, client, { objetivoId: canje.id, datos: { costo: premio.costo } });
      await notify(
        user.id,
        'Canje registrado: ' + premio.nombre,
        'Usaste ' + premio.costo + ' puntos. Tu código es ' + canje.codigo + '. Te avisamos cuando esté listo para retirar.',
        client,
        'canje:' + canje.id + ':PENDIENTE',
      );
      return { ...canje, saldo: s.disponible - premio.costo };
    });
    res.status(201).json(comprobante);
  });
  route('get', '/canjes/mios', async (req, res) => {
    const user = await participante(req, 'recompensas');
    res.json({
      items: await db.query(
        'SELECT id,codigo,premio,costo,estado,"creadoEn","actualizadoEn" FROM "Canje" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT 100',
        [user.id],
      ),
      estados: ESTADOS_CANJE,
    });
  });
  route('get', '/canjes', async (req, res) => {
    await admin(req, 'recompensas');
    const desde = fecha(req.query.desde, 'desde');
    const hasta = fecha(req.query.hasta, 'hasta');
    if (desde && hasta && desde > hasta)
      fail('La fecha inicial debe ser anterior o igual a la final.', 400, { hasta: 'Elige una fecha igual o posterior al inicio.' });
    const estado = Object.hasOwn(ESTADOS_CANJE, req.query.estado ?? '') ? req.query.estado : null;
    const filtros = [desde && inicioDelDia(desde), hasta && finDelDia(hasta), estado];
    const where = `WHERE ($1::text IS NULL OR c."creadoEn">=$1) AND ($2::text IS NULL OR c."creadoEn"<=$2) AND ($3::text IS NULL OR c.estado=$3)`;
    const actual = pagina(req.query.pagina);
    const [{ total }] = await db.query(`SELECT COUNT(*)::int AS total FROM "Canje" c ${where}`, filtros);
    res.json({
      items: await db.query(
        `SELECT c.id,c.codigo,c.premio,c.costo,c.estado,c."creadoEn",c."actualizadoEn",u.nombre AS socio
         FROM "Canje" c JOIN "Usuario" u ON u.id=c."usuarioId" ${where}
         ORDER BY c.id DESC LIMIT ${POR_PAGINA_CANJES} OFFSET ${(actual - 1) * POR_PAGINA_CANJES}`,
        filtros,
      ),
      total,
      pagina: actual,
      porPagina: POR_PAGINA_CANJES,
      estados: ESTADOS_CANJE,
    });
  });
  route('patch', '/canjes/:id', async (req, res) => {
    const user = await admin(req, 'recompensas');
    const id = idDe(req.params.id, 'No se encontró el canje.');
    const fila = await db.transaction(async (client) => {
      const [c] = await db.query('SELECT * FROM "Canje" WHERE id=$1 FOR UPDATE', [id], client);
      if (!c) fail('No se encontró el canje.', 404);
      const estado = Canje.avanzar(c.estado, req.body.estado);
      const [nuevo] = await db.query(
        'UPDATE "Canje" SET estado=$2,"actualizadoEn"=$3 WHERE id=$1 RETURNING id,codigo,premio,costo,estado',
        [id, estado, now()],
        client,
      );
      await log(req, user, 'Estado de canje', c.premio + ' · ' + c.codigo + ': ' + ESTADOS_CANJE[c.estado] + ' → ' + ESTADOS_CANJE[estado], client, {
        objetivoId: id,
        datos: { anterior: c.estado, nuevo: estado },
      });
      const listo = estado === 'LISTO';
      await notify(
        c.usuarioId,
        listo ? 'Tu premio está listo para retirar' : 'Entregamos tu premio',
        listo ? c.premio + ': retíralo en tu agencia con tu cédula y el código ' + c.codigo + '.' : c.premio + ' · ' + c.codigo + '. ¡Disfrútalo!',
        client,
        'canje:' + id + ':' + estado,
      );
      return nuevo;
    });
    res.json(fila);
  });

  /* ---------- Favoritos y meta (RF-34, RF-35) ---------- */
  route('put', '/premios/:id/favorito', async (req, res) => {
    const user = await participante(req, 'recompensas');
    if (typeof req.body.favorito !== 'boolean') fail('Indica si el premio queda en tus favoritos.');
    const p = await leerPremio(req.params.id);
    await db.transaction(async (client) => {
      if (!req.body.favorito) {
        await db.query('DELETE FROM "PremioFavorito" WHERE "usuarioId"=$1 AND "premioId"=$2', [user.id, p.id], client);
        return;
      }
      if (!p.activo) fail('Este premio ya no está disponible.', 409);
      await db.query('SELECT id FROM "Usuario" WHERE id=$1 FOR UPDATE', [user.id], client);
      const [{ n }] = await db.query('SELECT COUNT(*)::int AS n FROM "PremioFavorito" WHERE "usuarioId"=$1 AND "premioId"<>$2', [user.id, p.id], client);
      if (n >= FAVORITOS_MAX) fail('Puedes guardar hasta ' + FAVORITOS_MAX + ' favoritos.', 409);
      await db.query('INSERT INTO "PremioFavorito" ("usuarioId","premioId","creadoEn") VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [user.id, p.id, now()], client);
    });
    res.json({ favorito: req.body.favorito });
  });
  route('put', '/recompensas/meta', async (req, res) => {
    const user = await participante(req, 'recompensas');
    if (req.body.premioId === null) await db.query('DELETE FROM "MetaCanje" WHERE "usuarioId"=$1', [user.id]);
    else {
      const p = await leerPremio(req.body.premioId);
      if (!p.activo) fail('Este premio ya no está disponible.', 409);
      await db.query(
        `INSERT INTO "MetaCanje" ("usuarioId","premioId","creadoEn") VALUES ($1,$2,$3)
         ON CONFLICT ("usuarioId") DO UPDATE SET "premioId"=$2,"creadoEn"=$3,"avisadaEn"=NULL WHERE "MetaCanje"."premioId"<>$2`,
        [user.id, p.id, now()],
      );
    }
    res.json({ meta: await metaDe(user.id, (await saldo(user.id)).disponible) });
  });
  /** RF-35-3: se revisa cada minuto; un solo aviso por meta elegida. */
  async function avisarMetas() {
    const metas = await db.query(
      `SELECT m."usuarioId",m."creadoEn",p.id,p.nombre,p.costo FROM "MetaCanje" m JOIN "Premio" p ON p.id=m."premioId"
       WHERE m."avisadaEn" IS NULL AND p.activo AND p.stock>0`,
    );
    let avisos = 0;
    for (const m of metas) {
      if ((await saldo(m.usuarioId)).disponible < m.costo) continue;
      await db.transaction(async (client) => {
        const [marcada] = await db.query(
          'UPDATE "MetaCanje" SET "avisadaEn"=$3 WHERE "usuarioId"=$1 AND "premioId"=$2 AND "avisadaEn" IS NULL RETURNING "usuarioId"',
          [m.usuarioId, m.id, now()],
          client,
        );
        if (!marcada) return;
        await notify(
          m.usuarioId,
          '¡Alcanzaste tu meta!',
          'Ya tienes los ' + m.costo + ' puntos para canjear ' + m.nombre + '.',
          client,
          'meta:' + m.usuarioId + ':' + m.id + ':' + m.creadoEn,
        );
        avisos++;
      });
    }
    return avisos;
  }

  async function sembrar() {
    if (!demo || (await db.query('SELECT 1 FROM "Premio" LIMIT 1')).length) return;
    for (const p of PREMIOS_DEMO)
      await db.query(
        'INSERT INTO "Premio" (nombre,descripcion,costo,stock,"creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$5) ON CONFLICT DO NOTHING',
        [p.nombre, p.descripcion, p.costo, p.stock, now()],
      );
  }
  return { sembrar, avisarMetas };
}
