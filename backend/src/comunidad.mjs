/**
 * Sprint 5 · Comunidad: muro, comentarios, reacciones, contenido oficial y moderación (HU-047 a HU-050).
 * Todo texto pasa antes por la moderación previa (`moderar`).
 */
import express from 'express';
import {
  CATEGORIAS_OFICIALES,
  diasDeFijacion,
  ENLACES_OFICIALES,
  firma,
  IMAGEN_MAX_BYTES,
  motivoDe,
  MOTIVOS_REPORTE,
  MURO,
  PUBLICACIONES_DEMO,
  tipoDeImagen,
} from './dominio/muro.mjs';
import { crearAlmacenamiento } from './infraestructura/almacenamiento.mjs';

const TABLAS = { publicacion: 'Publicacion', comentario: 'Comentario' };
const NOMBRES = { publicacion: 'publicación', comentario: 'comentario' };
const ACCIONES = {
  OCULTAR: ['OCULTA', 'Contenido ocultado', 'El equipo lo ocultó porque puede incumplir las normas de la comunidad.'],
  RESTAURAR: ['ACTIVA', 'Contenido restaurado', 'Cumple las normas y ya está visible otra vez.'],
  ELIMINAR: ['ELIMINADA', 'Contenido eliminado por moderación', 'El equipo lo eliminó porque incumple las normas de la comunidad.'],
};

export function crearComunidad({ db, route, current, admin, log, auditar, notify, text, fail, pagina, now, moderar, rate, demo }) {
  const almacenamiento = crearAlmacenamiento();
  const esGestion = (user) => user.rolInfo?.interfaz === 'ADMINISTRACION';
  /** Entra quien ve el muro (socios) o quien lo gestiona (publicaciones). */
  async function miembro(req) {
    const user = await current(req);
    if (!user.modulos.includes(esGestion(user) ? 'publicaciones' : 'comunidad')) fail('No tienes permiso para acceder a este módulo.', 403);
    return user;
  }
  const idDe = (valor, mensaje) => {
    const id = Number(valor);
    if (!Number.isSafeInteger(id) || id < 1) fail(mensaje, 404);
    return id;
  };
  const leer = async (tipo, id, client, bloquear = false) => {
    const mensaje = tipo === 'comentario' ? 'No se encontró el comentario.' : 'No se encontró la publicación.';
    const [fila] = await db.query(
      `SELECT * FROM "${TABLAS[tipo]}" WHERE id=$1 AND estado<>'ELIMINADA'` + (bloquear ? ' FOR UPDATE' : ''),
      [idDe(id, mensaje)],
      client,
    );
    if (!fila) fail(mensaje, 404);
    return fila;
  };
  const activa = async (tipo, id, client, bloquear) => {
    const fila = await leer(tipo, id, client, bloquear);
    if (fila.estado !== 'ACTIVA') fail('Este contenido está en revisión.', 409);
    if (tipo === 'comentario') await activa('publicacion', fila.publicacionId, client);
    return fila;
  };

  /* ---------- Muro ---------- */
  const vista = (p) => ({
    id: p.id,
    autor: p.oficial ? 'Cooperativa Padre Julián Lorente' : firma(p.autorNombre),
    oficial: p.oficial,
    categoria: p.categoria,
    titulo: p.titulo,
    texto: p.texto,
    imagenId: p.imagenId,
    portada: p.portada,
    enlace: p.enlace,
    enlaceTexto: ENLACES_OFICIALES[p.enlace] ?? null,
    fijada: Boolean(p.fijada),
    fijadaHasta: p.fijada ? p.fijadaHasta : null,
    creadoEn: p.creadoEn,
    editada: Boolean(p.actualizadoEn),
    meGusta: p.meGusta,
    reportada: p.reportada,
    mia: p.mia,
    reacciones: p.reacciones,
    comentarios: p.comentarios,
  });
  const consultar = (donde, valores, user, resto = '') =>
    db.query(
      `SELECT p.*, u.nombre AS "autorNombre", (p."fijadaHasta" IS NOT NULL AND p."fijadaHasta">$2) AS fijada, p."autorId"=$1 AS mia,
         (SELECT COUNT(*)::int FROM "Reaccion" r WHERE r."publicacionId"=p.id) AS reacciones,
         (SELECT COUNT(*)::int FROM "Comentario" c WHERE c."publicacionId"=p.id AND c.estado='ACTIVA') AS comentarios,
         EXISTS (SELECT 1 FROM "Reaccion" r WHERE r."publicacionId"=p.id AND r."usuarioId"=$1) AS "meGusta",
         EXISTS (SELECT 1 FROM "ReporteContenido" x WHERE x."publicacionId"=p.id AND x."usuarioId"=$1) AS reportada
       FROM "Publicacion" p JOIN "Usuario" u ON u.id=p."autorId" WHERE ${donde} ${resto}`,
      [user.id, now(), ...valores],
    );
  const devolver = async (id, user) => vista((await consultar('p.id=$3', [id], user))[0]);

  route('get', '/muro', async (req, res) => {
    const user = await miembro(req);
    const actual = pagina(req.query.pagina);
    const pedida = String(req.query.categoria ?? '');
    const categoria = pedida === 'COMUNIDAD' || Object.hasOwn(CATEGORIAS_OFICIALES, pedida) ? pedida : null;
    const items = await consultar(
      `p.estado='ACTIVA' AND ($3::text IS NULL OR p.categoria=$3)`,
      [categoria],
      user,
      `ORDER BY fijada DESC, p.id DESC LIMIT ${MURO.POR_PAGINA} OFFSET ${(actual - 1) * MURO.POR_PAGINA}`,
    );
    const [{ total }] = await db.query(
      `SELECT COUNT(*)::int AS total FROM "Publicacion" WHERE estado='ACTIVA' AND ($1::text IS NULL OR categoria=$1)`,
      [categoria],
    );
    res.json({
      items: items.map(vista),
      total,
      pagina: actual,
      porPagina: MURO.POR_PAGINA,
      motivos: MOTIVOS_REPORTE,
      gestion: esGestion(user),
      modera: user.esAdmin,
      ...(esGestion(user) ? { categorias: CATEGORIAS_OFICIALES, enlaces: ENLACES_OFICIALES } : {}),
    });
  });
  /** Publicaciones oficiales con más interacción en los últimos 30 días. */
  route('get', '/muro/tendencias', async (req, res) => {
    const user = await miembro(req);
    const desde = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const filas = await consultar(`p.estado='ACTIVA' AND p.titulo<>'' AND p."creadoEn">=$3`, [desde], user, 'ORDER BY p.id DESC LIMIT 100');
    const interaccion = (p) => p.reacciones + p.comentarios;
    res.json(filas.map(vista).sort((a, b) => interaccion(b) - interaccion(a)).slice(0, 3));
  });

  async function contenido(req, user, previa = null) {
    const texto = await moderar(req, user, 'publicacion', req.body.texto);
    const imagenId = req.body.imagenId ?? null;
    if (imagenId !== null && imagenId !== previa?.imagenId) {
      const [a] = await db.query(
        `SELECT id FROM "Archivo" WHERE id=$1 AND tipo IN ('image/png','image/jpeg') AND "creadoPor"=$2`,
        [idDe(imagenId, 'No se encontró la imagen.'), user.id],
      );
      if (!a) fail('No se encontró la imagen.', 404);
    }
    if (!esGestion(user)) return { oficial: false, categoria: 'COMUNIDAD', titulo: '', texto, imagenId, enlace: null };
    // RF-26-4: lo que publica el equipo de gestión siempre es oficial.
    const titulo = text(req.body.titulo, 80, 'titulo');
    if (titulo.length < 3) fail('Escribe un título.', 400, { titulo: 'Usa entre 3 y 80 caracteres.' });
    await moderar(req, user, 'publicacion', titulo);
    const categoria = String(req.body.categoria ?? '');
    if (!Object.hasOwn(CATEGORIAS_OFICIALES, categoria)) fail('Elige una categoría.', 400, { categoria: 'Elige una categoría de la lista.' });
    const enlace = req.body.enlace ? String(req.body.enlace) : null;
    if (enlace && !Object.hasOwn(ENLACES_OFICIALES, enlace)) fail('Elige una sección.', 400, { enlace: 'Elige una sección de la lista.' });
    return { oficial: true, categoria, titulo, texto, imagenId, enlace };
  }
  route('post', '/muro', async (req, res) => {
    const user = await miembro(req);
    rate(req, 'muro:' + user.id, 30);
    const p = await contenido(req, user);
    const [fila] = await db.query(
      `INSERT INTO "Publicacion" ("autorId",oficial,categoria,titulo,texto,"imagenId",enlace,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [user.id, p.oficial, p.categoria, p.titulo, p.texto, p.imagenId, p.enlace, now()],
    );
    await log(req, user, 'Publicación creada', p.titulo || 'Publicación de la comunidad', undefined, { objetivoId: fila.id });
    res.status(201).json(await devolver(fila.id, user));
  });
  route(
    'post',
    '/muro/imagenes',
    async (req, res) => {
      // El administrador también la usa para las fotos del catálogo de premios.
      const user = await current(req);
      if (!['comunidad', 'publicaciones', 'recompensas'].some((m) => user.modulos.includes(m))) fail('No tienes permiso para acceder a este módulo.', 403);
      rate(req, 'imagen:' + user.id, 30);
      const [tipo, extension] = tipoDeImagen(req.body);
      const clave = await almacenamiento.guardar(req.body, extension);
      const [fila] = await db.query(
        'INSERT INTO "Archivo" (nombre,tipo,tamano,clave,"creadoPor","creadoEn") VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
        ['imagen.' + extension, tipo, req.body.length, clave, user.id, now()],
      );
      res.status(201).json(fila);
    },
    express.raw({ type: ['image/*', 'application/octet-stream'], limit: IMAGEN_MAX_BYTES + 1 }),
  );
  /** RF-26-5 y RF-27-3: solo su autor. */
  const propia = (fila, user) => {
    if (fila.autorId !== user.id) fail('Solo su autor puede hacer este cambio.', 403);
  };
  route('put', '/muro/:id', async (req, res) => {
    const user = await miembro(req);
    const actual = await activa('publicacion', req.params.id);
    propia(actual, user);
    const p = await contenido(req, user, actual);
    await db.query(
      `UPDATE "Publicacion" SET categoria=$2,titulo=$3,texto=$4,"imagenId"=$5,enlace=$6,"actualizadoEn"=$7 WHERE id=$1 AND estado='ACTIVA'`,
      [actual.id, p.categoria, p.titulo, p.texto, p.imagenId, p.enlace, now()],
    );
    await log(req, user, 'Publicación editada', p.titulo || 'Publicación de la comunidad', undefined, { objetivoId: actual.id });
    res.json(await devolver(actual.id, user));
  });
  route('delete', '/muro/:id', async (req, res) => {
    const user = await miembro(req);
    const p = await leer('publicacion', req.params.id);
    propia(p, user);
    await db.query(`UPDATE "Publicacion" SET estado='ELIMINADA',"fijadaHasta"=NULL WHERE id=$1`, [p.id]);
    await log(req, user, 'Publicación eliminada', p.titulo || 'Publicación de la comunidad', undefined, { objetivoId: p.id });
    res.json({ ok: true });
  });
  /** RF-29: fija contenido oficial; `dias: 0` lo suelta. */
  route('put', '/muro/:id/fijar', async (req, res) => {
    const user = await miembro(req);
    if (!esGestion(user)) fail('Esta acción es para el equipo que administra el contenido.', 403);
    const dias = req.body.dias === 0 ? 0 : diasDeFijacion(req.body.dias);
    const id = await db.transaction(async (client) => {
      // Un solo cambio a la vez: así dos gestores no superan juntos el máximo.
      await db.query('SELECT pg_advisory_xact_lock(15274029)', [], client);
      const p = await activa('publicacion', req.params.id, client, true);
      if (!p.oficial) fail('Solo se fijan las publicaciones oficiales.', 409);
      if (dias) {
        const [{ n }] = await db.query(
          `SELECT COUNT(*)::int AS n FROM "Publicacion" WHERE estado='ACTIVA' AND "fijadaHasta">$1 AND id<>$2`,
          [now(), p.id],
          client,
        );
        if (n >= MURO.FIJADAS_MAX) fail('Ya hay ' + MURO.FIJADAS_MAX + ' publicaciones fijadas. Suelta una para fijar otra.', 409);
      }
      const hasta = dias ? new Date(Date.now() + dias * 86_400_000).toISOString() : null;
      await db.query('UPDATE "Publicacion" SET "fijadaHasta"=$2 WHERE id=$1', [p.id, hasta], client);
      await log(req, user, dias ? 'Publicación fijada' : 'Publicación soltada', p.titulo + (dias ? ' · ' + dias + ' día(s)' : ''), client, { objetivoId: p.id });
      return p.id;
    });
    res.json(await devolver(id, user));
  });

  /* ---------- Comentarios y reacciones ---------- */
  route('get', '/muro/:id/comentarios', async (req, res) => {
    const user = await miembro(req);
    const p = await activa('publicacion', req.params.id);
    const filas = await db.query(
      `SELECT c.id,c.texto,c."creadoEn",c."autorId"=$2 AS mio,u.nombre,
         EXISTS (SELECT 1 FROM "ReporteContenido" x WHERE x."comentarioId"=c.id AND x."usuarioId"=$2) AS reportado
       FROM "Comentario" c JOIN "Usuario" u ON u.id=c."autorId" WHERE c."publicacionId"=$1 AND c.estado='ACTIVA' ORDER BY c.id LIMIT 200`,
      [p.id, user.id],
    );
    res.json(filas.map(({ nombre, ...c }) => ({ ...c, autor: firma(nombre) })));
  });
  route('post', '/muro/:id/comentarios', async (req, res) => {
    const user = await miembro(req);
    rate(req, 'comentario:' + user.id, 60);
    const p = await activa('publicacion', req.params.id);
    const texto = await moderar(req, user, 'comentario', req.body.texto);
    const [fila] = await db.query(
      'INSERT INTO "Comentario" ("publicacionId","autorId",texto,"creadoEn") VALUES ($1,$2,$3,$4) RETURNING id,texto,"creadoEn"',
      [p.id, user.id, texto, now()],
    );
    await log(req, user, 'Comentario creado', 'En la publicación ' + p.id, undefined, { objetivoId: fila.id });
    res.status(201).json({ ...fila, autor: firma(user.nombre), mio: true, reportado: false });
  });
  route('delete', '/muro/comentarios/:id', async (req, res) => {
    const user = await miembro(req);
    const c = await leer('comentario', req.params.id);
    propia(c, user);
    await db.query(`UPDATE "Comentario" SET estado='ELIMINADA' WHERE id=$1`, [c.id]);
    await log(req, user, 'Comentario eliminado', 'En la publicación ' + c.publicacionId, undefined, { objetivoId: c.id });
    res.json({ ok: true });
  });
  route('put', '/muro/:id/reaccion', async (req, res) => {
    const user = await miembro(req);
    if (typeof req.body.meGusta !== 'boolean') fail('Indica si te gusta la publicación.');
    const p = await activa('publicacion', req.params.id);
    if (req.body.meGusta)
      await db.query('INSERT INTO "Reaccion" ("publicacionId","usuarioId","creadoEn") VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [p.id, user.id, now()]);
    else await db.query('DELETE FROM "Reaccion" WHERE "publicacionId"=$1 AND "usuarioId"=$2', [p.id, user.id]);
    const [{ n }] = await db.query('SELECT COUNT(*)::int AS n FROM "Reaccion" WHERE "publicacionId"=$1', [p.id]);
    res.json({ meGusta: req.body.meGusta, reacciones: n });
  });

  /* ---------- Reportes y moderación (RF-30) ---------- */
  const reportar = (tipo) => async (req, res) => {
    const user = await miembro(req);
    const motivo = motivoDe(req.body.motivo);
    const columna = `"${tipo}Id"`;
    await db.transaction(async (client) => {
      const fila = await activa(tipo, req.params.id, client, true);
      if (fila.autorId === user.id) fail('No puedes reportar tu propio contenido.', 409);
      const [creado] = await db.query(
        `INSERT INTO "ReporteContenido" (${columna},"usuarioId",motivo,"creadoEn") VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id`,
        [fila.id, user.id, motivo, now()],
        client,
      );
      if (!creado) fail('Ya reportaste este contenido.', 409);
      await log(req, user, 'Contenido reportado', MOTIVOS_REPORTE[motivo], client, { objetivoId: fila.id, datos: { tipo } });
      const [{ n }] = await db.query(`SELECT COUNT(*)::int AS n FROM "ReporteContenido" WHERE ${columna}=$1 AND NOT resuelto`, [fila.id], client);
      if (n < MURO.REPORTES_PARA_OCULTAR) return;
      await db.query(`UPDATE "${TABLAS[tipo]}" SET estado='OCULTA' WHERE id=$1`, [fila.id], client);
      await auditar('Contenido ocultado por reportes', 'Se ocultó: ' + NOMBRES[tipo], client, { objetivoId: fila.id, datos: { tipo, reportes: n } });
      await notify(fila.autorId, 'Revisamos tu ' + NOMBRES[tipo], 'Varias personas lo reportaron. Está oculto mientras el equipo lo revisa.', client);
    });
    res.status(201).json({ ok: true });
  };
  route('post', '/muro/comentarios/:id/reportes', reportar('comentario'));
  route('post', '/muro/:id/reportes', reportar('publicacion'));

  route('get', '/moderacion', async (req, res) => {
    await admin(req, 'publicaciones');
    const parte = (tipo) => `SELECT '${tipo}' AS tipo,x.id,x.texto,x.estado,x."creadoEn",u.nombre AS autor,
        (SELECT COALESCE(json_object_agg(m.motivo,m.n),'{}'::json) FROM
          (SELECT motivo,COUNT(*)::int AS n FROM "ReporteContenido" r WHERE r."${tipo}Id"=x.id AND NOT r.resuelto GROUP BY motivo) m) AS motivos,
        (SELECT COUNT(*)::int FROM "ReporteContenido" r WHERE r."${tipo}Id"=x.id AND NOT r.resuelto) AS reportes
      FROM "${TABLAS[tipo]}" x JOIN "Usuario" u ON u.id=x."autorId"
      WHERE x.estado='OCULTA' OR (x.estado='ACTIVA' AND EXISTS (SELECT 1 FROM "ReporteContenido" r WHERE r."${tipo}Id"=x.id AND NOT r.resuelto))`;
    res.json({
      items: await db.query(
        `SELECT * FROM (${parte('publicacion')} UNION ALL ${parte('comentario')}) t ORDER BY (estado='OCULTA') DESC, reportes DESC, "creadoEn" DESC LIMIT 100`,
      ),
      motivos: MOTIVOS_REPORTE,
    });
  });
  route('patch', '/moderacion/:tipo/:id', async (req, res) => {
    const user = await admin(req, 'publicaciones');
    const { tipo } = req.params;
    if (!Object.hasOwn(TABLAS, tipo)) fail('Ruta no encontrada.', 404);
    const pedida = String(req.body.accion ?? '');
    if (!Object.hasOwn(ACCIONES, pedida)) fail('Elige ocultar, restaurar o eliminar.');
    const [estado, accion, aviso] = ACCIONES[pedida];
    await db.transaction(async (client) => {
      const fila = await leer(tipo, req.params.id, client, true);
      await db.query(`UPDATE "${TABLAS[tipo]}" SET estado=$2 WHERE id=$1`, [fila.id, estado], client);
      // Al decidir se cierran los reportes: volver a ocultarlo exige otros 3.
      if (estado !== 'OCULTA') await db.query(`UPDATE "ReporteContenido" SET resuelto=TRUE WHERE "${tipo}Id"=$1`, [fila.id], client);
      await log(req, user, accion, NOMBRES[tipo] + ' ' + fila.id, client, { objetivoId: fila.id, datos: { tipo, anterior: fila.estado, nuevo: estado } });
      if (fila.estado !== estado) await notify(fila.autorId, 'Revisamos tu ' + NOMBRES[tipo], aviso, client);
    });
    res.json({ ok: true, estado });
  });

  async function sembrar() {
    if (!demo || (await db.query('SELECT 1 FROM "Publicacion" LIMIT 1')).length) return;
    const [gestor] = await db.query(`SELECT id FROM "Usuario" WHERE rol='GESTOR' ORDER BY id LIMIT 1`);
    if (!gestor) return;
    for (const [i, p] of PUBLICACIONES_DEMO.entries())
      await db.query(
        `INSERT INTO "Publicacion" ("autorId",oficial,categoria,titulo,texto,portada,enlace,"creadoEn") VALUES ($1,TRUE,$2,$3,$4,$5,$6,$7)`,
        [gestor.id, p.categoria, p.titulo, p.texto, p.portada, p.enlace, new Date(Date.now() - (PUBLICACIONES_DEMO.length - i) * 3_600_000).toISOString()],
      );
  }
  return { sembrar };
}
