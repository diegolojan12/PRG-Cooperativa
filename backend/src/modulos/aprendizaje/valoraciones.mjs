import { fail, json, now } from '../../comun/entrada.mjs';
import { PREGUNTAS_ENCUESTA, Valoracion } from './dominio/aprendizaje.mjs';

export function crearValoraciones({ db, route, participante, gestor }) {
  /* ---------- HU-061: encuestas (RF-44) ---------- */
  route('post', '/valoraciones', async (req, res) => {
    const user = await participante(req, 'aprende');
    const v = Valoracion.validar(req.body);
    const participo =
      v.actividad === 'CAPACITACION'
        ? (await db.query('SELECT 1 FROM "Certificado" WHERE "usuarioId"=$1 AND "capacitacionId"=$2', [user.id, v.actividadId])).length
        : (await db.query(`SELECT 1 FROM "InscripcionTaller" WHERE "usuarioId"=$1 AND "tallerId"=$2 AND asistencia='ASISTIO'`, [user.id, v.actividadId])).length;
    if (!participo) fail('Solo puedes calificar actividades que completaste.', 403);
    const [fila] = await db.query(
      'INSERT INTO "Valoracion" (actividad,"actividadId","usuarioId",respuestas,comentario,fecha) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING fecha',
      [v.actividad, v.actividadId, user.id, JSON.stringify(v.respuestas), v.comentario, now()],
    );
    if (!fila) fail('Ya respondiste la encuesta de esta actividad.', 409);
    res.status(201).json({ ok: true });
  });
  route('get', '/valoraciones/resumen', async (req, res) => {
    await gestor(req, 'aprende');
    const filas = await db.query('SELECT actividad,"actividadId",respuestas,comentario,fecha FROM "Valoracion" ORDER BY fecha DESC');
    const grupos = new Map();
    for (const f of filas) {
      const clave = f.actividad + ':' + f.actividadId;
      const g = grupos.get(clave) ?? { actividad: f.actividad, actividadId: f.actividadId, respuestas: 0, sumas: PREGUNTAS_ENCUESTA.map(() => 0), comentarios: [] };
      json(f.respuestas).forEach((x, i) => (g.sumas[i] += x));
      g.respuestas++;
      if (f.comentario && g.comentarios.length < 5) g.comentarios.push(f.comentario);
      grupos.set(clave, g);
    }
    res.json({
      preguntas: PREGUNTAS_ENCUESTA,
      items: [...grupos.values()].map(({ sumas, ...g }) => ({ ...g, promedios: sumas.map((s) => Math.round((s / g.respuestas) * 10) / 10) })),
    });
  });
  /** HU-061: promedio de estrellas de una actividad (media de las 3 preguntas de cada respuesta). */
  const valoracionDe = async (actividad, ids) => {
    const filas = await db.query('SELECT "actividadId",respuestas FROM "Valoracion" WHERE actividad=$1 AND "actividadId" = ANY($2)', [actividad, ids]);
    const mapa = {};
    for (const f of filas) {
      const r = json(f.respuestas);
      const g = (mapa[f.actividadId] ??= { suma: 0, total: 0 });
      g.suma += r.reduce((a, b) => a + b, 0) / (r.length || 1);
      g.total++;
    }
    return (id) => {
      const g = mapa[id];
      return g ? { promedio: Math.round((g.suma / g.total) * 10) / 10, total: g.total } : { promedio: 0, total: 0 };
    };
  };

  return { valoracionDe };
}
