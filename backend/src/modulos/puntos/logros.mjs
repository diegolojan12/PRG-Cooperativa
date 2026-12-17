/** Insignias y retos. */
import { finDelDia, hoyEcuador, inicioDelDia } from '../../comun/dominio/calendario.mjs';
import { fail, idDe, now } from '../../comun/entrada.mjs';
import { INSIGNIAS_INICIALES, NIVELES_INICIALES } from './dominio/contenido-inicial.mjs';
import { ACTIVIDADES_RETO, ICONOS_INSIGNIA, Insignia, Reto, TIPOS_LOGRO, TemporadaPuntos } from './dominio/gamificacion.mjs';

export function crearLogros({ db, route, conteo, gestor, log, admin, esGestion, current, evaluarRetos }) {
  /* ---------- HU-033 / HU-034: insignias (RF-17) ---------- */
  route('get', '/insignias', async (req, res) => {
    await admin(req, 'configuracion');
    res.json({
      items: await db.query(
        `SELECT i.*, (SELECT COUNT(*) FROM "InsigniaUsuario" x WHERE x."insigniaId"=i.id) AS otorgadas FROM "Insignia" i ORDER BY i.id`,
      ),
      tipos: TIPOS_LOGRO,
      iconos: ICONOS_INSIGNIA,
    });
  });
  route('post', '/insignias', async (req, res) => {
    const user = await admin(req, 'configuracion');
    const i = Insignia.validar(req.body);
    const [creada] = await db.query(
      'INSERT INTO "Insignia" (nombre,descripcion,icono,"tipoLogro",meta,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
      [i.nombre, i.descripcion, i.icono, i.tipoLogro, i.meta, now()],
    );
    await log(req, user, 'Insignia creada', i.nombre, undefined, { objetivoId: creada.id });
    res.status(201).json(creada);
  });
  route('patch', '/insignias/:id', async (req, res) => {
    const user = await admin(req, 'configuracion');
    const id = idDe(req.params.id, 'No se encontró la insignia.');
    if (typeof req.body.activa !== 'boolean') fail('Indica si la insignia queda activa.');
    const [fila] = await db.query('UPDATE "Insignia" SET activa=$2 WHERE id=$1 RETURNING *', [id, req.body.activa]);
    if (!fila) fail('No se encontró la insignia.', 404);
    await log(req, user, req.body.activa ? 'Insignia activada' : 'Insignia inactivada', fila.nombre, undefined, { objetivoId: id });
    res.json(fila);
  });

  /* ---------- HU-035 / HU-036: retos (RF-18) ---------- */
  route('get', '/retos', async (req, res) => {
    const user = await current(req, 'retos');
    if (esGestion(user)) {
      res.json({
        gestion: true,
        actividades: ACTIVIDADES_RETO,
        items: await db.query(
          `SELECT r.*, (SELECT COUNT(*) FROM "RetoCumplido" c WHERE c."retoId"=r.id) AS cumplidos FROM "Reto" r ORDER BY r.estado, r.fin DESC`,
        ),
      });
      return;
    }
    await db.transaction((client) => evaluarRetos(user.id, client));
    const hoy = hoyEcuador();
    const retos = await db.query(`SELECT * FROM "Reto" WHERE estado='ACTIVO' AND inicio<=$1 AND fin>=$1 ORDER BY fin`, [hoy]);
    const items = [];
    for (const r of retos) {
      const n = await conteo(user.id, r.actividad, inicioDelDia(r.inicio), finDelDia(r.fin));
      const [c] = await db.query('SELECT fecha FROM "RetoCumplido" WHERE "retoId"=$1 AND "usuarioId"=$2', [r.id, user.id]);
      items.push({
        ...r, actividadNombre: ACTIVIDADES_RETO[r.actividad], avance: Reto.avance(n, r.meta), hechos: Math.min(n, r.meta),
        cumplido: Boolean(c), diasRestantes: TemporadaPuntos.diasRestantes(r.fin, hoy) + 1,
      });
    }
    res.json({ gestion: false, items });
  });
  const guardarReto = async (req, user, id) => {
    const r = Reto.validar(req.body);
    if (!id && r.fin < hoyEcuador()) fail('El reto ya terminó en esa fecha.', 400, { fin: 'Elige una fecha futura.' });
    const [fila] = id
      ? await db.query(
        `UPDATE "Reto" SET titulo=$2,descripcion=$3,actividad=$4,meta=$5,puntos=$6,inicio=$7,fin=$8 WHERE id=$1 AND estado='ACTIVO' RETURNING *`,
        [id, r.titulo, r.descripcion, r.actividad, r.meta, r.puntos, r.inicio, r.fin],
      )
      : await db.query(
        'INSERT INTO "Reto" (titulo,descripcion,actividad,meta,puntos,inicio,fin,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
        [r.titulo, r.descripcion, r.actividad, r.meta, r.puntos, r.inicio, r.fin, now()],
      );
    if (!fila) fail('No se encontró el reto activo.', 404);
    await log(req, user, id ? 'Reto editado' : 'Reto creado', r.titulo, undefined, { objetivoId: fila.id });
    return fila;
  };
  route('post', '/retos', async (req, res) => {
    const user = await gestor(req, 'retos');
    res.status(201).json(await guardarReto(req, user));
  });
  route('put', '/retos/:id', async (req, res) => {
    const user = await gestor(req, 'retos');
    res.json(await guardarReto(req, user, idDe(req.params.id)));
  });
  route('patch', '/retos/:id/finalizar', async (req, res) => {
    const user = await gestor(req, 'retos');
    const [fila] = await db.query(`UPDATE "Reto" SET estado='FINALIZADO' WHERE id=$1 AND estado='ACTIVO' RETURNING *`, [idDe(req.params.id)]);
    if (!fila) fail('No se encontró el reto activo.', 404);
    await log(req, user, 'Reto finalizado', fila.titulo, undefined, { objetivoId: fila.id });
    res.json(fila);
  });

  /** Contenido de partida (idempotente). */
  async function sembrar() {
    if (!(await db.query('SELECT 1 FROM "Nivel" LIMIT 1')).length)
      for (const n of NIVELES_INICIALES)
        await db.query('INSERT INTO "Nivel" (nombre,umbral,orden) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [n.nombre, n.umbral, n.orden]);
    if (!(await db.query('SELECT 1 FROM "Insignia" LIMIT 1')).length)
      for (const i of INSIGNIAS_INICIALES)
        await db.query('INSERT INTO "Insignia" (nombre,descripcion,icono,"tipoLogro",meta,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6)', [
          i.nombre, i.descripcion, i.icono, i.tipoLogro, i.meta, now(),
        ]);
  }

  return { sembrar };
}
