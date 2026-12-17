import QRCode from 'qrcode';
import { fail, idDe, json, nombreDePila, now, pagina } from '../../comun/entrada.mjs';
import { certificadoPdf } from '../../infraestructura/certificado-pdf.mjs';
import { barajar } from './barajar.mjs';
import {
  Capacitacion, Certificado, Evaluacion, PREGUNTAS_ENCUESTA, TEMAS, TIPOS_MATERIAL,
  TIPOS_PREGUNTA,
} from './dominio/aprendizaje.mjs';

export function crearCapacitaciones({ valoracionDe, current, participante, esGestion, db, route, ajustes, acreditar, log, gestor }) {
  /* ---------- HU-039 / HU-040: capacitaciones por módulos (RF-21, RF-22) ---------- */
  const conPreguntas = (p) => ({ ...p, opciones: json(p.opciones), correctas: json(p.correctas) });
  const cargarCapacitacion = async (id, client) => {
    const [c] = await db.query('SELECT * FROM "Capacitacion" WHERE id=$1', [id], client);
    if (!c) fail('No se encontró la capacitación.', 404);
    const modulos = await db.query('SELECT * FROM "ModuloCapacitacion" WHERE "capacitacionId"=$1 ORDER BY orden, id', [id], client);
    const materiales = await db.query(
      `SELECT m.*, a.nombre AS "archivoNombre", a.tipo AS "archivoTipo" FROM "MaterialCapacitacion" m
       LEFT JOIN "Archivo" a ON a.id=m."archivoId" WHERE "capacitacionId"=$1 ORDER BY orden, m.id`,
      [id],
      client,
    );
    const preguntas = (await db.query('SELECT * FROM "PreguntaCapacitacion" WHERE "capacitacionId"=$1 ORDER BY orden, id', [id], client)).map(conPreguntas);
    return {
      ...c,
      aprendizajes: json(c.aprendizajes),
      requisitos: json(c.requisitos),
      modulos: modulos.map((m) => ({
        ...m,
        lecciones: materiales.filter((x) => x.moduloId === m.id),
        preguntas: preguntas.filter((p) => p.moduloId === m.id),
      })),
      final: preguntas.filter((p) => !p.moduloId),
      materiales,
      preguntas,
    };
  };
  const calificables = (lista) => lista.filter((p) => p.tipo !== 'ABIERTA').length;
  const faltantes = (c) =>
    Capacitacion.faltantesParaPublicar(
      c.modulos.map((m) => ({ titulo: m.titulo, lecciones: m.lecciones.length, preguntas: calificables(m.preguntas) })),
      calificables(c.final),
    );
  const inscripcionDe = async (usuarioId, capacitacionId, client, bloquear = false) => {
    const [i] = await db.query(
      'SELECT * FROM "InscripcionCapacitacion" WHERE "usuarioId"=$1 AND "capacitacionId"=$2' + (bloquear ? ' FOR UPDATE' : ''),
      [usuarioId, capacitacionId],
      client,
    );
    return i ? { ...i, completadas: json(i.completadas), modulosAprobados: json(i.modulosAprobados) } : null;
  };
  /** Avance: lecciones + evaluaciones de módulo + prueba final. */
  const progresoDe = (c, ins, certificado) => {
    const lecciones = c.modulos.reduce((n, m) => n + m.lecciones.length, 0);
    const pasos = lecciones + c.modulos.length + 1;
    if (!ins) return { completadas: [], modulosAprobados: [], finalAprobado: Boolean(certificado), porcentaje: certificado ? 100 : 0 };
    const validas = new Set(c.materiales.map((m) => m.id));
    const hechas = ins.completadas.filter((x) => validas.has(x)).length + ins.modulosAprobados.length + (certificado ? 1 : 0);
    return {
      completadas: ins.completadas,
      modulosAprobados: ins.modulosAprobados,
      finalAprobado: Boolean(certificado),
      porcentaje: certificado ? 100 : Math.min(99, Math.round((hechas / pasos) * 100)),
    };
  };
  const moduloDesbloqueado = (c, ins, moduloId) => {
    const i = c.modulos.findIndex((m) => m.id === moduloId);
    return i === 0 || (i > 0 && ins.modulosAprobados.includes(c.modulos[i - 1].id));
  };
  const sinRespuestas = ({ correctas: _c, explicacion: _e, ...p }) => p;

  route('get', '/capacitaciones', async (req, res) => {
    const user = await current(req, 'aprende');
    const actual = pagina(req.query.pagina);
    const por = Capacitacion.POR_PAGINA;
    if (esGestion(user)) {
      const items = await db.query(
        `SELECT c.*, (SELECT COUNT(*) FROM "ModuloCapacitacion" m WHERE m."capacitacionId"=c.id) AS modulos,
           (SELECT COUNT(*) FROM "MaterialCapacitacion" m WHERE m."capacitacionId"=c.id) AS lecciones,
           (SELECT COUNT(*) FROM "PreguntaCapacitacion" p WHERE p."capacitacionId"=c.id AND p.tipo<>'ABIERTA') AS preguntas,
           (SELECT COUNT(*) FROM "InscripcionCapacitacion" i WHERE i."capacitacionId"=c.id) AS participantes,
           (SELECT COUNT(*) FROM "Certificado" x WHERE x."capacitacionId"=c.id) AS aprobados
         FROM "Capacitacion" c ORDER BY c."actualizadoEn" DESC`,
      );
      res.json({ gestion: true, items, temas: TEMAS, tiposMaterial: TIPOS_MATERIAL, tiposPregunta: TIPOS_PREGUNTA });
      return;
    }
    const [{ total }] = await db.query(`SELECT COUNT(*) AS total FROM "Capacitacion" WHERE estado='PUBLICADA'`);
    const items = await db.query(
      `SELECT c.id,c.titulo,c.descripcion,c.tema,c.nivel,c.portada,c."duracionMin",c."puntajeMinimo",
         (SELECT codigo FROM "Certificado" x WHERE x."capacitacionId"=c.id AND x."usuarioId"=$1) AS certificado,
         EXISTS (SELECT 1 FROM "InscripcionCapacitacion" i WHERE i."capacitacionId"=c.id AND i."usuarioId"=$1) AS inscrito,
         (SELECT COUNT(*) FROM "ModuloCapacitacion" m WHERE m."capacitacionId"=c.id) AS modulos,
         (SELECT COUNT(*) FROM "InscripcionCapacitacion" i WHERE i."capacitacionId"=c.id) AS estudiantes
       FROM "Capacitacion" c WHERE estado='PUBLICADA' ORDER BY c."publicadaEn" DESC, c.id DESC LIMIT ${por} OFFSET ${(actual - 1) * por}`,
      [user.id],
    );
    const valoracion = await valoracionDe('CAPACITACION', items.map((c) => c.id));
    const conProgreso = [];
    for (const c of items) {
      let porcentaje = c.certificado ? 100 : 0;
      if (c.inscrito && !c.certificado) porcentaje = progresoDe(await cargarCapacitacion(c.id), await inscripcionDe(user.id, c.id), null).porcentaje;
      conProgreso.push({ ...c, modulos: Number(c.modulos), estudiantes: Number(c.estudiantes), valoracion: valoracion(c.id), porcentaje });
    }
    const { puntosCapacitacion } = await ajustes(['puntosCapacitacion']);
    res.json({ gestion: false, items: conProgreso, total: Number(total), pagina: actual, porPagina: por, puntos: Number(puntosCapacitacion ?? 0) });
  });

  route('get', '/capacitaciones/:id', async (req, res) => {
    const user = await current(req, 'aprende');
    const c = await cargarCapacitacion(idDe(req.params.id, 'No se encontró la capacitación.'));
    if (esGestion(user)) {
      res.json({ ...c, faltan: faltantes(c) });
      return;
    }
    if (c.estado !== 'PUBLICADA') fail('Esta capacitación no está disponible.', 404);
    const ins = await inscripcionDe(user.id, c.id);
    const [certificado] = await db.query('SELECT codigo,puntaje,fecha FROM "Certificado" WHERE "usuarioId"=$1 AND "capacitacionId"=$2', [user.id, c.id]);
    const [valorada] = await db.query(`SELECT 1 FROM "Valoracion" WHERE actividad='CAPACITACION' AND "actividadId"=$1 AND "usuarioId"=$2`, [c.id, user.id]);
    const [{ n: estudiantes }] = await db.query('SELECT COUNT(*) AS n FROM "InscripcionCapacitacion" WHERE "capacitacionId"=$1', [c.id]);
    const { puntosCapacitacion } = await ajustes(['puntosCapacitacion']);
    const abierto = Boolean(ins);
    // Sin inscripción solo se ve el temario; el contenido y las preguntas, al inscribirse.
    const leccion = (m) =>
      abierto
        ? { id: m.id, tipo: m.tipo, titulo: m.titulo, minutos: m.minutos, url: m.url, archivoId: m.archivoId, archivoNombre: m.archivoNombre, archivoTipo: m.archivoTipo, contenido: m.contenido, transcripcion: m.transcripcion }
        : { id: m.id, tipo: m.tipo, titulo: m.titulo, minutos: m.minutos };
    const preguntas = (lista) => (abierto ? (c.aleatorio ? barajar(lista) : lista).map(sinRespuestas) : []);
    const lecciones = c.materiales;
    res.json({
      id: c.id, titulo: c.titulo, descripcion: c.descripcion, tema: c.tema, nivel: c.nivel, portada: c.portada,
      duracionMin: c.duracionMin, puntajeMinimo: c.puntajeMinimo, aprendizajes: c.aprendizajes, requisitos: c.requisitos,
      mostrarRespuestas: c.mostrarRespuestas,
      valoracion: (await valoracionDe('CAPACITACION', [c.id]))(c.id),
      estudiantes: Number(estudiantes),
      puntos: Number(puntosCapacitacion ?? 0),
      incluye: {
        videos: lecciones.filter((m) => m.tipo === 'VIDEO').length,
        lecturas: lecciones.filter((m) => m.tipo === 'TEXTO').length,
        descargables: lecciones.filter((m) => m.tipo === 'PDF').length,
        enlaces: lecciones.filter((m) => m.tipo === 'ENLACE').length,
        evaluaciones: c.modulos.length,
      },
      modulos: c.modulos.map((m) => ({
        id: m.id, titulo: m.titulo, descripcion: m.descripcion,
        minutos: m.lecciones.reduce((n, x) => n + x.minutos, 0),
        lecciones: m.lecciones.map(leccion),
        numPreguntas: m.preguntas.length,
        preguntas: preguntas(m.preguntas),
      })),
      final: { numPreguntas: c.final.length, preguntas: preguntas(c.final) },
      inscrito: abierto,
      progreso: progresoDe(c, ins, certificado),
      certificado: certificado ?? null,
      valorada: Boolean(valorada),
      encuesta: PREGUNTAS_ENCUESTA,
    });
  });

  route('post', '/capacitaciones/:id/inscripcion', async (req, res) => {
    const user = await participante(req, 'aprende');
    const id = idDe(req.params.id, 'No se encontró la capacitación.');
    const [c] = await db.query(`SELECT titulo FROM "Capacitacion" WHERE id=$1 AND estado='PUBLICADA'`, [id]);
    if (!c) fail('Esta capacitación no está disponible.', 404);
    const [fila] = await db.query(
      'INSERT INTO "InscripcionCapacitacion" ("capacitacionId","usuarioId","creadoEn","actualizadoEn") VALUES ($1,$2,$3,$3) ON CONFLICT DO NOTHING RETURNING "creadoEn"',
      [id, user.id, now()],
    );
    if (fila) await log(req, user, 'Inscripción a capacitación', c.titulo, undefined, { objetivoId: id });
    res.status(fila ? 201 : 200).json({ ok: true });
  });

  route('post', '/capacitaciones/:id/lecciones/:lid/completar', async (req, res) => {
    const user = await participante(req, 'aprende');
    const id = idDe(req.params.id, 'No se encontró la capacitación.');
    const lid = idDe(req.params.lid, 'No se encontró la lección.');
    const progreso = await db.transaction(async (client) => {
      const c = await cargarCapacitacion(id, client);
      const ins = await inscripcionDe(user.id, id, client, true);
      if (!ins) fail('Primero inscríbete en la capacitación.', 409);
      const leccion = c.materiales.find((m) => m.id === lid);
      if (!leccion) fail('No se encontró la lección.', 404);
      if (!moduloDesbloqueado(c, ins, leccion.moduloId)) fail('Aprueba el módulo anterior para continuar.', 409);
      if (!ins.completadas.includes(lid)) ins.completadas.push(lid);
      await db.query('UPDATE "InscripcionCapacitacion" SET completadas=$3,"actualizadoEn"=$4 WHERE "capacitacionId"=$1 AND "usuarioId"=$2', [id, user.id, JSON.stringify(ins.completadas), now()], client);
      const [cert] = await db.query('SELECT 1 FROM "Certificado" WHERE "usuarioId"=$1 AND "capacitacionId"=$2', [user.id, id], client);
      return progresoDe(c, ins, cert);
    });
    res.json(progreso);
  });

  route('post', '/capacitaciones', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const c = Capacitacion.validar(req.body);
    const [fila] = await db.query(
      `INSERT INTO "Capacitacion" (titulo,descripcion,tema,"duracionMin","puntajeMinimo",aleatorio,"mostrarRespuestas",nivel,portada,aprendizajes,requisitos,"creadoPor","creadoEn","actualizadoEn")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13) RETURNING *`,
      [c.titulo, c.descripcion, c.tema, c.duracionMin, c.puntajeMinimo, c.aleatorio, c.mostrarRespuestas, c.nivel, c.portada, JSON.stringify(c.aprendizajes), JSON.stringify(c.requisitos), user.id, now()],
    );
    await log(req, user, 'Capacitación creada', c.titulo, undefined, { objetivoId: fila.id });
    res.status(201).json(fila);
  });
  route('put', '/capacitaciones/:id', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const c = Capacitacion.validar(req.body);
    const [fila] = await db.query(
      `UPDATE "Capacitacion" SET titulo=$2,descripcion=$3,tema=$4,"duracionMin"=$5,"puntajeMinimo"=$6,aleatorio=$7,"mostrarRespuestas"=$8,
         nivel=$9,portada=$10,aprendizajes=$11,requisitos=$12,"actualizadoEn"=$13
       WHERE id=$1 RETURNING *`,
      [idDe(req.params.id), c.titulo, c.descripcion, c.tema, c.duracionMin, c.puntajeMinimo, c.aleatorio, c.mostrarRespuestas, c.nivel, c.portada, JSON.stringify(c.aprendizajes), JSON.stringify(c.requisitos), now()],
    );
    if (!fila) fail('No se encontró la capacitación.', 404);
    await log(req, user, 'Capacitación editada', c.titulo, undefined, { objetivoId: fila.id });
    res.json(fila);
  });
  route('patch', '/capacitaciones/:id/estado', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id);
    const estado = req.body.estado;
    if (!Capacitacion.ESTADOS.includes(estado)) fail('Elige un estado válido.');
    const c = await cargarCapacitacion(id);
    if (estado === 'PUBLICADA') {
      const faltan = faltantes(c);
      if (faltan.length) fail('Para publicar falta ' + faltan.join(', ') + '.', 409);
      // Borrador hecho con IA: el gestor confirma que revisó cada lección y pregunta.
      if (c.generadoIA && req.body.revisado !== true)
        fail('Esta capacitación se generó con IA. Confirma que revisaste su contenido antes de publicarla.', 409, { revisado: 'Confirma la revisión.' });
    }
    const [fila] = await db.query(
      `UPDATE "Capacitacion" SET estado=$2,"actualizadoEn"=$3,"publicadaEn"=CASE WHEN $2='PUBLICADA' THEN COALESCE("publicadaEn",$3) ELSE "publicadaEn" END WHERE id=$1 RETURNING *`,
      [id, estado, now()],
    );
    await log(req, user, { PUBLICADA: 'Capacitación publicada', INACTIVA: 'Capacitación desactivada', BORRADOR: 'Capacitación en borrador' }[estado], c.titulo, undefined, { objetivoId: id });
    res.json(fila);
  });
  const moduloDelCurso = async (id, moduloId, client) => {
    const mid = Number(moduloId);
    if (!Number.isSafeInteger(mid)) return null;
    const [m] = await db.query('SELECT * FROM "ModuloCapacitacion" WHERE id=$1 AND "capacitacionId"=$2', [mid, id], client);
    return m ?? null;
  };
  route('post', '/capacitaciones/:id/modulos', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id);
    const m = Capacitacion.validarModulo(req.body);
    await cargarCapacitacion(id);
    const [fila] = await db.query(
      `INSERT INTO "ModuloCapacitacion" ("capacitacionId",titulo,descripcion,orden)
       VALUES ($1,$2,$3,(SELECT COALESCE(MAX(orden),0)+1 FROM "ModuloCapacitacion" WHERE "capacitacionId"=$1)) RETURNING *`,
      [id, m.titulo, m.descripcion],
    );
    await db.query('UPDATE "Capacitacion" SET "actualizadoEn"=$2 WHERE id=$1', [id, now()]);
    await log(req, user, 'Módulo agregado', m.titulo, undefined, { objetivoId: id });
    res.status(201).json(fila);
  });
  route('put', '/capacitaciones/:id/modulos/:mid', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const m = Capacitacion.validarModulo(req.body);
    const [fila] = await db.query(
      'UPDATE "ModuloCapacitacion" SET titulo=$3,descripcion=$4 WHERE id=$2 AND "capacitacionId"=$1 RETURNING *',
      [idDe(req.params.id), idDe(req.params.mid), m.titulo, m.descripcion],
    );
    if (!fila) fail('No se encontró el módulo.', 404);
    await log(req, user, 'Módulo editado', m.titulo, undefined, { objetivoId: fila.capacitacionId });
    res.json(fila);
  });
  route('delete', '/capacitaciones/:id/modulos/:mid', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const [fila] = await db.query('DELETE FROM "ModuloCapacitacion" WHERE id=$2 AND "capacitacionId"=$1 RETURNING titulo', [idDe(req.params.id), idDe(req.params.mid)]);
    if (!fila) fail('No se encontró el módulo.', 404);
    await log(req, user, 'Módulo eliminado', fila.titulo, undefined, { objetivoId: Number(req.params.id) });
    res.json({ ok: true });
  });
  route('post', '/capacitaciones/:id/materiales', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id);
    const m = Capacitacion.validarMaterial(req.body);
    await cargarCapacitacion(id);
    const modulo = await moduloDelCurso(id, req.body.moduloId);
    if (!modulo) fail('Elige el módulo de la lección.', 400, { moduloId: 'Elige un módulo.' });
    if (m.archivoId && !(await db.query('SELECT 1 FROM "Archivo" WHERE id=$1', [m.archivoId])).length) fail('No se encontró el archivo.', 404);
    const [fila] = await db.query(
      `INSERT INTO "MaterialCapacitacion" ("capacitacionId","moduloId",tipo,titulo,url,"archivoId",contenido,transcripcion,minutos,orden)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,(SELECT COALESCE(MAX(orden),0)+1 FROM "MaterialCapacitacion" WHERE "capacitacionId"=$1)) RETURNING *`,
      [id, modulo.id, m.tipo, m.titulo, m.url, m.archivoId, m.contenido, m.transcripcion, m.minutos],
    );
    await db.query('UPDATE "Capacitacion" SET "actualizadoEn"=$2 WHERE id=$1', [id, now()]);
    await log(req, user, 'Lección agregada', m.titulo, undefined, { objetivoId: id });
    res.status(201).json(fila);
  });
  route('delete', '/capacitaciones/:id/materiales/:mid', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const [fila] = await db.query('DELETE FROM "MaterialCapacitacion" WHERE id=$2 AND "capacitacionId"=$1 RETURNING titulo', [idDe(req.params.id), idDe(req.params.mid)]);
    if (!fila) fail('No se encontró la lección.', 404);
    await log(req, user, 'Lección eliminada', fila.titulo, undefined, { objetivoId: Number(req.params.id) });
    res.json({ ok: true });
  });
  route('post', '/capacitaciones/:id/preguntas', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id);
    const p = Capacitacion.validarPregunta(req.body);
    await cargarCapacitacion(id);
    // Sin módulo, la pregunta va a la prueba final.
    const enModulo = req.body.moduloId !== undefined && req.body.moduloId !== null && req.body.moduloId !== '';
    const modulo = enModulo ? await moduloDelCurso(id, req.body.moduloId) : null;
    if (enModulo && !modulo) fail('No se encontró el módulo.', 404);
    const [fila] = await db.query(
      `INSERT INTO "PreguntaCapacitacion" ("capacitacionId","moduloId",tipo,enunciado,opciones,correctas,tema,explicacion,orden)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,(SELECT COALESCE(MAX(orden),0)+1 FROM "PreguntaCapacitacion" WHERE "capacitacionId"=$1)) RETURNING *`,
      [id, modulo?.id ?? null, p.tipo, p.enunciado, JSON.stringify(p.opciones), JSON.stringify(p.correctas), p.tema, p.explicacion],
    );
    await db.query('UPDATE "Capacitacion" SET "actualizadoEn"=$2 WHERE id=$1', [id, now()]);
    await log(req, user, 'Pregunta de evaluación agregada', p.enunciado.slice(0, 80), undefined, { objetivoId: id });
    res.status(201).json({ ...fila, opciones: p.opciones, correctas: p.correctas });
  });
  route('delete', '/capacitaciones/:id/preguntas/:pid', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const [fila] = await db.query('DELETE FROM "PreguntaCapacitacion" WHERE id=$2 AND "capacitacionId"=$1 RETURNING enunciado', [idDe(req.params.id), idDe(req.params.pid)]);
    if (!fila) fail('No se encontró la pregunta.', 404);
    await log(req, user, 'Pregunta de evaluación eliminada', fila.enunciado.slice(0, 80), undefined, { objetivoId: Number(req.params.id) });
    res.json({ ok: true });
  });

  /**
   * RF-22: evaluación de un módulo (moduloId) o prueba final (sin moduloId). Intentos ilimitados.
   * Si no aprueba, solo ve su puntaje (y en la final, los temas a revisar); al aprobar, las respuestas.
   */
  route('post', '/capacitaciones/:id/intentos', async (req, res) => {
    const user = await participante(req, 'aprende');
    const id = idDe(req.params.id);
    if (!req.body.respuestas || typeof req.body.respuestas !== 'object' || Array.isArray(req.body.respuestas)) fail('Envía tus respuestas.');
    const resultado = await db.transaction(async (client) => {
      await db.query('SELECT id FROM "Usuario" WHERE id=$1 FOR UPDATE', [user.id], client);
      const c = await cargarCapacitacion(id, client);
      if (c.estado !== 'PUBLICADA') fail('Esta capacitación no está disponible.', 404);
      const ins = await inscripcionDe(user.id, id, client, true);
      if (!ins) fail('Primero inscríbete en la capacitación.', 409);
      const moduloId = req.body.moduloId === undefined || req.body.moduloId === null ? null : Number(req.body.moduloId);
      const modulo = moduloId === null ? null : c.modulos.find((m) => m.id === moduloId);
      if (moduloId !== null && !modulo) fail('No se encontró el módulo.', 404);
      if (modulo) {
        if (!moduloDesbloqueado(c, ins, modulo.id)) fail('Aprueba el módulo anterior para continuar.', 409);
        if (modulo.lecciones.some((l) => !ins.completadas.includes(l.id))) fail('Completa las lecciones del módulo antes de la evaluación.', 409);
      } else if (c.modulos.some((m) => !ins.modulosAprobados.includes(m.id))) fail('Aprueba todos los módulos antes de la prueba final.', 409);
      const preguntas = modulo ? modulo.preguntas : c.final;
      const r = Evaluacion.calificar(preguntas, req.body.respuestas, c.puntajeMinimo);
      const fecha = now();
      await db.query(
        'INSERT INTO "IntentoCapacitacion" ("capacitacionId","moduloId","usuarioId",respuestas,puntaje,aprobado,"temasRevisar",fecha) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [id, modulo?.id ?? null, user.id, JSON.stringify(req.body.respuestas).slice(0, 20000), r.puntaje, r.aprobado, JSON.stringify(r.temasRevisar), fecha],
        client,
      );
      let certificado = null;
      let puntos = 0;
      if (r.aprobado && modulo && !ins.modulosAprobados.includes(modulo.id)) {
        ins.modulosAprobados.push(modulo.id);
        await db.query('UPDATE "InscripcionCapacitacion" SET "modulosAprobados"=$3,"actualizadoEn"=$4 WHERE "capacitacionId"=$1 AND "usuarioId"=$2', [id, user.id, JSON.stringify(ins.modulosAprobados), fecha], client);
      }
      if (r.aprobado && !modulo) {
        const [nuevo] = await db.query(
          'INSERT INTO "Certificado" (codigo,"usuarioId","capacitacionId",puntaje,fecha) VALUES ($1,$2,$3,$4,$5) ON CONFLICT ("usuarioId","capacitacionId") DO NOTHING RETURNING codigo',
          [Certificado.codigo(), user.id, id, r.puntaje, fecha],
          client,
        );
        [certificado] = await db.query('SELECT codigo,puntaje,fecha FROM "Certificado" WHERE "usuarioId"=$1 AND "capacitacionId"=$2', [user.id, id], client);
        // RF-22-3: los puntos solo en la primera aprobación.
        if (nuevo) {
          puntos = Number((await ajustes(['puntosCapacitacion'], client)).puntosCapacitacion ?? 0);
          await acreditar('CAPACITACION', id, user.id, client, { detalle: 'Capacitación aprobada: ' + c.titulo });
        }
      }
      const explicaciones = Object.fromEntries(preguntas.map((p) => [p.id, p.explicacion]));
      return {
        moduloId: modulo?.id ?? null,
        puntaje: r.puntaje, minimo: c.puntajeMinimo, aprobado: r.aprobado, aciertos: r.aciertos, total: r.total,
        temasRevisar: !modulo && !r.aprobado ? r.temasRevisar : [],
        puntos, certificado,
        detalle: r.aprobado && c.mostrarRespuestas ? r.detalle.map((d) => ({ ...d, explicacion: explicaciones[d.id] ?? '' })) : undefined,
        progreso: progresoDe(c, ins, certificado),
      };
    });
    res.json(resultado);
  });
  /** Todos los certificados del socio, del más reciente al más antiguo. */
  route('get', '/certificados', async (req, res) => {
    const user = await current(req, 'aprende');
    const items = await db.query(
      `SELECT x.codigo, x.puntaje, x.fecha, c.id AS "capacitacionId", c.titulo, c.tema, c.portada
       FROM "Certificado" x JOIN "Capacitacion" c ON c.id=x."capacitacionId"
       WHERE x."usuarioId"=$1 ORDER BY x.fecha DESC, x.codigo`,
      [user.id],
    );
    res.json({ items: items.map((x) => ({ ...x, puntaje: Number(x.puntaje) })) });
  });
  route('get', '/certificados/:codigo/pdf', async (req, res) => {
    const user = await current(req, 'aprende');
    const [x] = await db.query(
      `SELECT x.*, c.titulo, u.nombre FROM "Certificado" x JOIN "Capacitacion" c ON c.id=x."capacitacionId" JOIN "Usuario" u ON u.id=x."usuarioId"
       WHERE x.codigo=$1 AND x."usuarioId"=$2`,
      [String(req.params.codigo).slice(0, 40), user.id],
    );
    if (!x) fail('No se encontró el certificado.', 404);
    const fecha = new Date(x.fecha).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil', day: 'numeric', month: 'long', year: 'numeric' });
    const verificarEn = new URL('/verificar-certificado?c=' + x.codigo, process.env.FRONTEND_URL || 'http://localhost:4200').href;
    res.set('Content-Type', 'application/pdf');
    res.set('Content-Disposition', 'attachment; filename="certificado-' + x.codigo + '.pdf"');
    res.send(certificadoPdf({ nombre: x.nombre, capacitacion: x.titulo, fecha, codigo: x.codigo, puntaje: x.puntaje, verificarEn }));
  });
  /** QR del certificado: abre la página pública de verificación (el código ya es público en el certificado). */
  route('get', '/certificados/:codigo/qr', async (req, res) => {
    const codigo = String(req.params.codigo).trim().toUpperCase();
    if (!/^SUMA-[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(codigo)) fail('Código no válido.', 404);
    const destino = new URL('/verificar-certificado?c=' + codigo, process.env.FRONTEND_URL || 'http://localhost:4200').href;
    res.set('Content-Type', 'image/svg+xml');
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(await QRCode.toString(destino, { type: 'svg', errorCorrectionLevel: 'M', margin: 0, color: { dark: '#12315f', light: '#ffffff' } }));
  });
  route('get', '/certificados/verificar/:codigo', async (req, res) => {
    const codigo = String(req.params.codigo).trim().toUpperCase().slice(0, 40);
    const [x] = await db.query(
      `SELECT x.fecha, c.titulo, u.nombre FROM "Certificado" x JOIN "Capacitacion" c ON c.id=x."capacitacionId" JOIN "Usuario" u ON u.id=x."usuarioId" WHERE x.codigo=$1`,
      [codigo],
    );
    res.json(x ? { valido: true, codigo, nombre: nombreDePila(x.nombre), capacitacion: x.titulo, fecha: x.fecha } : { valido: false, codigo });
  });

  return { cargarCapacitacion };
}
