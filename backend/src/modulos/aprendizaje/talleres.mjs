import { DIA_MS, HORA_MS } from '../../comun/dominio/calendario.mjs';
import { fail, idDe, json, now } from '../../comun/entrada.mjs';
import { PREGUNTAS_ENCUESTA, Taller } from './dominio/aprendizaje.mjs';

export function crearTalleres({ db, route, acreditar, log, valoracionDe, notify, participante, current, esGestion, gestor }) {
  /* ---------- HU-041 a HU-043: talleres (RF-23 a RF-25) ---------- */
  const taller = async (id, client, bloquear = false) => {
    const [t] = await db.query('SELECT * FROM "Taller" WHERE id=$1' + (bloquear ? ' FOR UPDATE' : ''), [id], client);
    if (!t) fail('No se encontró el taller.', 404);
    return t;
  };
  const inscritosDe = async (id, client) =>
    Number((await db.query(`SELECT COUNT(*) AS n FROM "InscripcionTaller" WHERE "tallerId"=$1 AND estado='INSCRITO'`, [id], client))[0].n);
  route('get', '/talleres', async (req, res) => {
    const user = await current(req, 'aprende');
    if (esGestion(user)) {
      res.json({
        gestion: true,
        items: await db.query(
          `SELECT t.*, (SELECT COUNT(*) FROM "InscripcionTaller" i WHERE i."tallerId"=t.id AND i.estado='INSCRITO') AS inscritos,
             (SELECT COUNT(*) FROM "InscripcionTaller" i WHERE i."tallerId"=t.id AND i.asistencia='ASISTIO') AS asistentes
           FROM "Taller" t ORDER BY t.fecha DESC`,
        ).then((filas) => filas.map((t) => ({ ...t, agenda: json(t.agenda) }))),
      });
      return;
    }
    const desde = new Date(Date.now() - 30 * DIA_MS).toISOString();
    const items = await db.query(
      `SELECT t.id,t.titulo,t.descripcion,t.fecha,t."duracionMin",t.lugar,t.cupos,t.estado,t.modalidad,t.facilitador,t.portada,
         (SELECT COUNT(*) FROM "InscripcionTaller" i WHERE i."tallerId"=t.id AND i.estado='INSCRITO') AS inscritos,
         i.estado AS "miEstado", i.asistencia AS "miAsistencia",
         EXISTS (SELECT 1 FROM "Valoracion" v WHERE v.actividad='TALLER' AND v."actividadId"=t.id AND v."usuarioId"=$1) AS valorado
       FROM "Taller" t LEFT JOIN "InscripcionTaller" i ON i."tallerId"=t.id AND i."usuarioId"=$1
       WHERE (t.estado='PUBLICADO' AND t.fecha>$2) OR (i."usuarioId" IS NOT NULL AND t.fecha>$3)
       ORDER BY t.fecha`,
      [user.id, now(), desde],
    );
    const valoracion = await valoracionDe('TALLER', items.map((t) => t.id));
    res.json({
      gestion: false,
      items: items.map((t) => ({ ...t, valoracion: valoracion(t.id), libres: Math.max(0, t.cupos - Number(t.inscritos)), puedeAnular: Taller.puedeAnular(t.fecha) })),
      encuesta: PREGUNTAS_ENCUESTA,
    });
  });
  /** Resumen del taller. El enlace de la sesión virtual solo se entrega a quien está inscrito. */
  route('get', '/talleres/:id', async (req, res) => {
    const user = await current(req, 'aprende');
    const t = await taller(idDe(req.params.id, 'No se encontró el taller.'));
    const agenda = json(t.agenda);
    if (esGestion(user)) {
      res.json({ ...t, agenda, inscritos: await inscritosDe(t.id) });
      return;
    }
    const [i] = await db.query('SELECT estado,asistencia FROM "InscripcionTaller" WHERE "tallerId"=$1 AND "usuarioId"=$2', [t.id, user.id]);
    if (t.estado !== 'PUBLICADO' && !i) fail('Este taller no está disponible.', 404);
    const [valorado] = await db.query(`SELECT 1 FROM "Valoracion" WHERE actividad='TALLER' AND "actividadId"=$1 AND "usuarioId"=$2`, [t.id, user.id]);
    const inscritos = await inscritosDe(t.id);
    const inscrito = i?.estado === 'INSCRITO';
    res.json({
      id: t.id, titulo: t.titulo, descripcion: t.descripcion, fecha: t.fecha, duracionMin: t.duracionMin, lugar: t.lugar,
      modalidad: t.modalidad, facilitador: t.facilitador, portada: t.portada, agenda, cupos: t.cupos, estado: t.estado,
      enlace: inscrito && t.modalidad === 'VIRTUAL' ? t.enlace : null,
      inscritos, libres: Math.max(0, t.cupos - inscritos),
      miEstado: i?.estado ?? null, miAsistencia: i?.asistencia ?? null,
      puedeAnular: Taller.puedeAnular(t.fecha),
      valoracion: (await valoracionDe('TALLER', [t.id]))(t.id),
      valorado: Boolean(valorado),
      encuesta: PREGUNTAS_ENCUESTA,
    });
  });
  route('post', '/talleres', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const t = Taller.validar(req.body);
    const [fila] = await db.query(
      `INSERT INTO "Taller" (titulo,descripcion,fecha,"duracionMin",lugar,enlace,cupos,modalidad,facilitador,agenda,portada,"creadoPor","creadoEn","actualizadoEn")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13) RETURNING *`,
      [t.titulo, t.descripcion, t.fecha, t.duracionMin, t.lugar, t.enlace, t.cupos, t.modalidad, t.facilitador, JSON.stringify(t.agenda), t.portada, user.id, now()],
    );
    await log(req, user, 'Taller publicado', t.titulo, undefined, { objetivoId: fila.id });
    res.status(201).json(fila);
  });
  route('put', '/talleres/:id', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id);
    const fila = await db.transaction(async (client) => {
      const actual = await taller(id, client, true);
      if (actual.estado === 'CANCELADO') fail('El taller está cancelado.', 409);
      const t = Taller.validar(req.body, new Date(), await inscritosDe(id, client));
      const [f] = await db.query(
        `UPDATE "Taller" SET titulo=$2,descripcion=$3,fecha=$4,"duracionMin"=$5,lugar=$6,enlace=$7,cupos=$8,modalidad=$9,facilitador=$10,agenda=$11,portada=$12,"actualizadoEn"=$13
         WHERE id=$1 RETURNING *`,
        [id, t.titulo, t.descripcion, t.fecha, t.duracionMin, t.lugar, t.enlace, t.cupos, t.modalidad, t.facilitador, JSON.stringify(t.agenda), t.portada, now()],
        client,
      );
      await log(req, user, 'Taller editado', t.titulo, client, { objetivoId: id });
      return f;
    });
    res.json(fila);
  });
  route('patch', '/talleres/:id/cancelar', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id);
    await db.transaction(async (client) => {
      const t = await taller(id, client, true);
      if (t.estado === 'CANCELADO') fail('El taller ya estaba cancelado.', 409);
      await db.query(`UPDATE "Taller" SET estado='CANCELADO',"actualizadoEn"=$2 WHERE id=$1`, [id, now()], client);
      // RF-23-4: se liberan todas las inscripciones y se avisa a cada inscrito.
      const inscritos = await db.query(`UPDATE "InscripcionTaller" SET estado='ANULADA' WHERE "tallerId"=$1 AND estado='INSCRITO' RETURNING "usuarioId"`, [id], client);
      for (const { usuarioId } of inscritos)
        await notify(usuarioId, 'Taller cancelado', t.titulo + ' se canceló. Te avisaremos cuando haya una nueva fecha.', client, 'taller-cancelado:' + id + ':' + usuarioId);
      await log(req, user, 'Taller cancelado', t.titulo, client, { objetivoId: id, datos: { inscritos: inscritos.length } });
    });
    res.json({ ok: true });
  });
  route('post', '/talleres/:id/inscripcion', async (req, res) => {
    const user = await participante(req, 'aprende');
    const id = idDe(req.params.id);
    await db.transaction(async (client) => {
      const t = await taller(id, client, true);
      if (t.estado !== 'PUBLICADO' || new Date(t.fecha) <= new Date()) fail('Este taller ya no recibe inscripciones.', 409);
      const [previa] = await db.query('SELECT estado FROM "InscripcionTaller" WHERE "tallerId"=$1 AND "usuarioId"=$2', [id, user.id], client);
      if (previa?.estado === 'INSCRITO') fail('Ya estás inscrito en este taller.', 409);
      if ((await inscritosDe(id, client)) >= t.cupos) fail('No quedan cupos en este taller.', 409);
      await db.query(
        `INSERT INTO "InscripcionTaller" ("tallerId","usuarioId",estado,"creadoEn") VALUES ($1,$2,'INSCRITO',$3)
         ON CONFLICT ("tallerId","usuarioId") DO UPDATE SET estado='INSCRITO',"creadoEn"=$3`,
        [id, user.id, now()],
        client,
      );
    });
    res.status(201).json({ ok: true });
  });
  route('delete', '/talleres/:id/inscripcion', async (req, res) => {
    const user = await participante(req, 'aprende');
    const id = idDe(req.params.id);
    await db.transaction(async (client) => {
      const t = await taller(id, client, true);
      if (!Taller.puedeAnular(t.fecha)) fail('Solo puedes anular hasta 24 horas antes del taller.', 409);
      const [fila] = await db.query(`UPDATE "InscripcionTaller" SET estado='ANULADA' WHERE "tallerId"=$1 AND "usuarioId"=$2 AND estado='INSCRITO' RETURNING 1`, [id, user.id], client);
      if (!fila) fail('No estás inscrito en este taller.', 404);
    });
    res.json({ ok: true });
  });
  route('get', '/talleres/:id/inscritos', async (req, res) => {
    await gestor(req, 'aprende');
    const id = idDe(req.params.id);
    const t = await taller(id);
    const filas = await db.query(
      `SELECT u.id, u.nombre, i.asistencia FROM "InscripcionTaller" i JOIN pub_persona u ON u.id=i."usuarioId"
       WHERE i."tallerId"=$1 AND i.estado='INSCRITO' ORDER BY u.nombre`,
      [id],
    );
    res.json({ taller: t, puedeMarcar: Taller.puedeMarcarAsistencia(t.fecha), items: filas });
  });
  route('put', '/talleres/:id/asistencia', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id);
    const lista = req.body.asistencia;
    if (!Array.isArray(lista) || !lista.length || lista.length > 1000) fail('Envía la lista de asistencia.');
    const resumen = await db.transaction(async (client) => {
      const t = await taller(id, client, true);
      // RF-25-3: desde la hora de inicio hasta 48 h después.
      if (!Taller.puedeMarcarAsistencia(t.fecha)) fail('La asistencia se registra desde la hora del taller hasta 48 horas después.', 409);
      let asistentes = 0;
      for (const item of lista) {
        if (!Number.isSafeInteger(item?.usuarioId) || typeof item?.asistio !== 'boolean') fail('Marca Asistió o No asistió en cada inscrito.');
        const [fila] = await db.query(
          `UPDATE "InscripcionTaller" SET asistencia=$3 WHERE "tallerId"=$1 AND "usuarioId"=$2 AND estado='INSCRITO' RETURNING 1`,
          [id, item.usuarioId, item.asistio ? 'ASISTIO' : 'NO_ASISTIO'],
          client,
        );
        if (!fila) fail('Una de las personas no está inscrita.', 404);
        // RF-25-2: los puntos se acreditan una sola vez.
        if (item.asistio) {
          asistentes++;
          await acreditar('TALLER', id, item.usuarioId, client, { detalle: 'Asistencia a taller: ' + t.titulo });
          await notify(item.usuarioId, '¿Qué te pareció el taller?', 'Califica ' + t.titulo + ' en Capacitaciones y talleres. Nos ayuda a mejorar.', client, 'taller-encuesta:' + id + ':' + item.usuarioId);
        }
      }
      await log(req, user, 'Asistencia registrada', t.titulo, client, { objetivoId: id, datos: { marcados: lista.length, asistentes } });
      return { marcados: lista.length, asistentes };
    });
    res.json(resumen);
  });

  /** Se revisa cada hora. Devuelve cuántos recordatorios nuevos envió. */
  async function recordar(ahora = new Date()) {
    let enviados = 0;
    // RF-40-1: recordatorio de taller entre 24 y 25 h antes.
    const talleres = await db.query(
      `SELECT * FROM "Taller" WHERE estado='PUBLICADO' AND fecha > $1 AND fecha <= $2`,
      [new Date(+ahora + 24 * HORA_MS).toISOString(), new Date(+ahora + 25 * HORA_MS).toISOString()],
    );
    for (const tl of talleres) {
      const inscritos = await db.query(`SELECT "usuarioId" FROM "InscripcionTaller" WHERE "tallerId"=$1 AND estado='INSCRITO'`, [tl.id]);
      for (const { usuarioId } of inscritos) {
        enviados += (await notify(usuarioId, 'Mañana es tu taller', tl.titulo + ' · ' + tl.lugar, undefined, 'taller-recordatorio:' + tl.id + ':' + usuarioId, ahora.toISOString())).length;
      }
    }
    return enviados;
  }

  return { recordar };
}
