import { DIA_MS } from '../../comun/dominio/calendario.mjs';
import { fail, idDe, json, now } from '../../comun/entrada.mjs';
import { barajar } from './barajar.mjs';
import { DIFICULTADES, PartidaTrivia, PreguntaTrivia, TEMAS } from './dominio/aprendizaje.mjs';
import { PREGUNTAS_TRIVIA_INICIALES } from './dominio/contenido-inicial.mjs';

export function crearTrivia({ db, route, ajustes, acreditar, log, participante, gestor }) {
  /* ---------- HU-037 / HU-038: trivia (RF-19, RF-20) ---------- */
  const pregunta = (p) => ({ ...p, opciones: json(p.opciones) });
  route('get', '/trivia/preguntas', async (req, res) => {
    await gestor(req, 'juegos');
    const tema = TEMAS.includes(req.query.tema) ? req.query.tema : null;
    const dificultad = DIFICULTADES.includes(req.query.dificultad) ? req.query.dificultad : null;
    const filas = await db.query(
      `SELECT * FROM "PreguntaTrivia" WHERE ($1::text IS NULL OR tema=$1) AND ($2::text IS NULL OR dificultad=$2) ORDER BY activa DESC, id DESC`,
      [tema, dificultad],
    );
    res.json({ items: filas.map(pregunta), temas: TEMAS, dificultades: DIFICULTADES, activas: filas.filter((f) => f.activa).length });
  });
  const guardarPregunta = async (req, user, id) => {
    const p = PreguntaTrivia.validar(req.body);
    const valores = [p.enunciado, JSON.stringify(p.opciones), p.correcta, p.explicacion, p.tema, p.dificultad, now()];
    const [fila] = id
      ? await db.query(
        'UPDATE "PreguntaTrivia" SET enunciado=$2,opciones=$3,correcta=$4,explicacion=$5,tema=$6,dificultad=$7,"actualizadoEn"=$8 WHERE id=$1 RETURNING *',
        [id, ...valores],
      )
      : await db.query(
        'INSERT INTO "PreguntaTrivia" (enunciado,opciones,correcta,explicacion,tema,dificultad,"creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$7) RETURNING *',
        valores,
      );
    if (!fila) fail('No se encontró la pregunta.', 404);
    await log(req, user, id ? 'Pregunta editada' : 'Pregunta creada', p.enunciado.slice(0, 80), undefined, { objetivoId: fila.id });
    return pregunta(fila);
  };
  route('post', '/trivia/preguntas', async (req, res) => res.status(201).json(await guardarPregunta(req, await gestor(req, 'juegos'))));
  route('put', '/trivia/preguntas/:id', async (req, res) => res.json(await guardarPregunta(req, await gestor(req, 'juegos'), idDe(req.params.id))));
  route('patch', '/trivia/preguntas/:id/estado', async (req, res) => {
    const user = await gestor(req, 'juegos');
    if (typeof req.body.activa !== 'boolean') fail('Indica si la pregunta queda activa.');
    const [fila] = await db.query('UPDATE "PreguntaTrivia" SET activa=$2,"actualizadoEn"=$3 WHERE id=$1 RETURNING *', [idDe(req.params.id), req.body.activa, now()]);
    if (!fila) fail('No se encontró la pregunta.', 404);
    await log(req, user, req.body.activa ? 'Pregunta activada' : 'Pregunta desactivada', fila.enunciado.slice(0, 80), undefined, { objetivoId: fila.id });
    res.json(pregunta(fila));
  });
  const partidasDelDia = async (usuarioId, ahora = new Date()) =>
    db.query('SELECT inicio FROM "PartidaTrivia" WHERE "usuarioId"=$1 AND inicio>$2 ORDER BY inicio', [usuarioId, new Date(+ahora - DIA_MS).toISOString()]);
  route('get', '/trivia/estado', async (req, res) => {
    const user = await participante(req, 'juegos');
    const hoy = await partidasDelDia(user.id);
    const historial = await db.query(
      'SELECT id,inicio,aciertos,puntos FROM "PartidaTrivia" WHERE "usuarioId"=$1 AND fin IS NOT NULL ORDER BY inicio DESC LIMIT 5',
      [user.id],
    );
    const [{ n }] = await db.query('SELECT COUNT(*) AS n FROM "PreguntaTrivia" WHERE activa');
    const [p] = await db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['puntosTrivia']);
    res.json({
      restantes: Math.max(0, PartidaTrivia.MAX_DIA - hoy.length),
      maximo: PartidaTrivia.MAX_DIA,
      proxima: hoy.length >= PartidaTrivia.MAX_DIA ? new Date(Date.parse(hoy[0].inicio) + DIA_MS).toISOString() : null,
      disponible: Number(n) >= PartidaTrivia.PREGUNTAS,
      preguntas: PartidaTrivia.PREGUNTAS,
      segundos: PartidaTrivia.SEGUNDOS,
      puntosMaximos: Number(p?.valor ?? 0),
      historial,
    });
  });
  route('post', '/trivia/partidas', async (req, res) => {
    const user = await participante(req, 'juegos');
    const partida = await db.transaction(async (client) => {
      await db.query('SELECT id FROM "Usuario" WHERE id=$1 FOR UPDATE', [user.id], client);
      const hoy = await db.query('SELECT inicio FROM "PartidaTrivia" WHERE "usuarioId"=$1 AND inicio>$2 ORDER BY inicio', [user.id, new Date(Date.now() - DIA_MS).toISOString()], client);
      if (hoy.length >= PartidaTrivia.MAX_DIA)
        fail('Ya jugaste ' + PartidaTrivia.MAX_DIA + ' partidas en las últimas 24 horas. Podrás volver a jugar el ' + new Date(Date.parse(hoy[0].inicio) + DIA_MS).toLocaleString('es-EC', { timeZone: 'America/Guayaquil', dateStyle: 'medium', timeStyle: 'short' }) + '.', 429);
      const activas = await db.query('SELECT id,enunciado,opciones,tema,dificultad FROM "PreguntaTrivia" WHERE activa', [], client);
      if (activas.length < PartidaTrivia.PREGUNTAS) fail('Todavía no hay suficientes preguntas para jugar. Vuelve pronto.', 409);
      const elegidas = barajar(activas).slice(0, PartidaTrivia.PREGUNTAS);
      const inicio = now();
      const [fila] = await db.query(
        'INSERT INTO "PartidaTrivia" ("usuarioId",preguntas,inicio) VALUES ($1,$2,$3) RETURNING id',
        [user.id, JSON.stringify(elegidas.map((p) => p.id)), inicio],
        client,
      );
      return { id: fila.id, inicio, preguntas: elegidas.map((p) => ({ id: p.id, enunciado: p.enunciado, opciones: json(p.opciones), tema: p.tema, dificultad: p.dificultad })) };
    });
    res.status(201).json({ ...partida, segundos: PartidaTrivia.SEGUNDOS });
  });
  const cargarPartida = async (req, user, client) => {
    const [p] = await db.query('SELECT * FROM "PartidaTrivia" WHERE id=$1 AND "usuarioId"=$2 FOR UPDATE', [idDe(req.params.id, 'No se encontró la partida.'), user.id], client);
    if (!p) fail('No se encontró la partida.', 404);
    if (p.fin) fail('La partida ya terminó.', 409);
    return { ...p, preguntas: json(p.preguntas), respuestas: json(p.respuestas) };
  };
  route('post', '/trivia/partidas/:id/respuestas', async (req, res) => {
    const user = await participante(req, 'juegos');
    const resultado = await db.transaction(async (client) => {
      const p = await cargarPartida(req, user, client);
      const indice = p.respuestas.length;
      if (req.body.indice !== indice) fail('Responde las preguntas en orden.', 409);
      if (indice >= p.preguntas.length) fail('Ya respondiste todas las preguntas.', 409);
      const entregada = Date.parse(indice ? p.respuestas[indice - 1].en : p.inicio);
      const ahora = Date.now();
      const [q] = await db.query('SELECT correcta,explicacion FROM "PreguntaTrivia" WHERE id=$1', [p.preguntas[indice]], client);
      const opcion = Number.isInteger(req.body.opcion) ? req.body.opcion : null;
      const aTiempo = PartidaTrivia.aTiempo(entregada, ahora);
      const correcta = aTiempo && opcion === q.correcta;
      p.respuestas.push({ opcion, correcta, aTiempo, en: new Date(ahora).toISOString() });
      await db.query('UPDATE "PartidaTrivia" SET respuestas=$2 WHERE id=$1', [p.id, JSON.stringify(p.respuestas)], client);
      return { correcta, aTiempo, respuesta: q.correcta, explicacion: q.explicacion, restantes: p.preguntas.length - p.respuestas.length };
    });
    res.json(resultado);
  });
  route('post', '/trivia/partidas/:id/fin', async (req, res) => {
    const user = await participante(req, 'juegos');
    const resultado = await db.transaction(async (client) => {
      const p = await cargarPartida(req, user, client);
      const aciertos = p.respuestas.filter((r) => r.correcta).length;
      const { puntosTrivia } = await ajustes(['puntosTrivia'], client);
      const puntos = PartidaTrivia.puntos(aciertos, p.preguntas.length, puntosTrivia);
      await db.query('UPDATE "PartidaTrivia" SET fin=$2,aciertos=$3,puntos=$4 WHERE id=$1', [p.id, now(), aciertos, puntos], client);
      await acreditar('TRIVIA', p.id, user.id, client, { importe: puntos, detalle: 'Trivia: ' + aciertos + ' de ' + p.preguntas.length + ' aciertos' });
      return { aciertos, total: p.preguntas.length, puntos };
    });
    res.json(resultado);
  });

  /** Contenido de partida (idempotente). */
  async function sembrar() {
    if (!(await db.query('SELECT 1 FROM "PreguntaTrivia" LIMIT 1')).length)
      for (const p of PREGUNTAS_TRIVIA_INICIALES)
        await db.query(
          'INSERT INTO "PreguntaTrivia" (enunciado,opciones,correcta,explicacion,tema,dificultad,"creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$7)',
          [p.enunciado, JSON.stringify(p.opciones), p.correcta, p.explicacion, p.tema, p.dificultad, now()],
        );
  }

  return { sembrar };
}
