/** Trivia (HU-037, HU-038 · RF-19, RF-20): preguntas del equipo y partidas del socio. */
import { DIA_MS } from '../../../comun/dominio/calendario.mjs';
import { fail, json, now } from '../../../comun/entrada.mjs';
import { DIFICULTADES, PartidaTrivia, PreguntaTrivia, TEMAS } from '../dominio/aprendizaje.mjs';
import { barajar } from '../dominio/barajar.mjs';
import { PREGUNTAS_TRIVIA_INICIALES } from '../dominio/contenido-inicial.mjs';

const pregunta = (p) => ({ ...p, opciones: json(p.opciones) });
const haceUnDia = (ahora = Date.now()) => new Date(ahora - DIA_MS).toISOString();

/**
 * @param {{ trivia: import('./puertos.mjs').RepositorioTrivia, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, parametros: import('./puertos.mjs').Parametros,
 *   acreditar: import('./puertos.mjs').Acreditar, personas: import('./puertos.mjs').Personas }} puertos
 */
export function crearTrivia({ trivia, transaccion, registrar, parametros, acreditar, personas }) {
  async function partidaAbierta(id, usuarioId, tx) {
    const p = (await trivia.bloquearPartida(id, usuarioId, tx)) ?? fail('No se encontró la partida.', 404);
    if (p.fin) fail('La partida ya terminó.', 409);
    return { ...p, preguntas: json(p.preguntas), respuestas: json(p.respuestas) };
  }
  return {
    async preguntas(pedido) {
      const filas = await trivia.preguntas(TEMAS.includes(pedido.tema) ? pedido.tema : null, DIFICULTADES.includes(pedido.dificultad) ? pedido.dificultad : null);
      return { items: filas.map(pregunta), temas: TEMAS, dificultades: DIFICULTADES, activas: filas.filter((f) => f.activa).length };
    },
    async guardarPregunta(actor, entrada, id = null) {
      const p = PreguntaTrivia.validar(entrada);
      const fila = (id ? await trivia.editarPregunta(id, p, now()) : await trivia.crearPregunta(p, now())) ?? fail('No se encontró la pregunta.', 404);
      await registrar(actor, id ? 'Pregunta editada' : 'Pregunta creada', p.enunciado.slice(0, 80), undefined, { objetivoId: fila.id });
      return pregunta(fila);
    },
    async activarPregunta(actor, id, activa) {
      if (typeof activa !== 'boolean') fail('Indica si la pregunta queda activa.');
      const fila = (await trivia.activarPregunta(id, activa, now())) ?? fail('No se encontró la pregunta.', 404);
      await registrar(actor, activa ? 'Pregunta activada' : 'Pregunta desactivada', fila.enunciado.slice(0, 80), undefined, { objetivoId: fila.id });
      return pregunta(fila);
    },
    async estado(usuario) {
      const hoy = await trivia.partidasDesde(usuario.id, haceUnDia());
      const { puntosTrivia } = await parametros(['puntosTrivia']);
      return {
        restantes: Math.max(0, PartidaTrivia.MAX_DIA - hoy.length),
        maximo: PartidaTrivia.MAX_DIA,
        proxima: hoy.length >= PartidaTrivia.MAX_DIA ? new Date(Date.parse(hoy[0].inicio) + DIA_MS).toISOString() : null,
        disponible: (await trivia.cuantasActivas()) >= PartidaTrivia.PREGUNTAS,
        preguntas: PartidaTrivia.PREGUNTAS,
        segundos: PartidaTrivia.SEGUNDOS,
        puntosMaximos: Number(puntosTrivia ?? 0),
        historial: await trivia.historial(usuario.id, 5),
      };
    },
    async empezar(usuario) {
      const partida = await transaccion(async (tx) => {
        await personas.bloquear(usuario.id, tx);
        const hoy = await trivia.partidasDesde(usuario.id, haceUnDia(), tx);
        if (hoy.length >= PartidaTrivia.MAX_DIA)
          fail('Ya jugaste ' + PartidaTrivia.MAX_DIA + ' partidas en las últimas 24 horas. Podrás volver a jugar el '
            + new Date(Date.parse(hoy[0].inicio) + DIA_MS).toLocaleString('es-EC', { timeZone: 'America/Guayaquil', dateStyle: 'medium', timeStyle: 'short' }) + '.', 429);
        const activas = await trivia.activas(tx);
        if (activas.length < PartidaTrivia.PREGUNTAS) fail('Todavía no hay suficientes preguntas para jugar. Vuelve pronto.', 409);
        const elegidas = barajar(activas).slice(0, PartidaTrivia.PREGUNTAS);
        const inicio = now();
        const id = await trivia.crearPartida(usuario.id, elegidas.map((p) => p.id), inicio, tx);
        return { id, inicio, preguntas: elegidas.map((p) => ({ id: p.id, enunciado: p.enunciado, opciones: json(p.opciones), tema: p.tema, dificultad: p.dificultad })) };
      });
      return { ...partida, segundos: PartidaTrivia.SEGUNDOS };
    },
    responder: (usuario, id, { indice: pedido, opcion: elegida }) =>
      transaccion(async (tx) => {
        const p = await partidaAbierta(id, usuario.id, tx);
        const indice = p.respuestas.length;
        if (pedido !== indice) fail('Responde las preguntas en orden.', 409);
        if (indice >= p.preguntas.length) fail('Ya respondiste todas las preguntas.', 409);
        const entregada = Date.parse(indice ? p.respuestas[indice - 1].en : p.inicio);
        const ahora = Date.now();
        const q = await trivia.solucion(p.preguntas[indice], tx);
        const opcion = Number.isInteger(elegida) ? elegida : null;
        const aTiempo = PartidaTrivia.aTiempo(entregada, ahora);
        const correcta = aTiempo && opcion === q.correcta;
        p.respuestas.push({ opcion, correcta, aTiempo, en: new Date(ahora).toISOString() });
        await trivia.guardarRespuestas(p.id, p.respuestas, tx);
        return { correcta, aTiempo, respuesta: q.correcta, explicacion: q.explicacion, restantes: p.preguntas.length - p.respuestas.length };
      }),
    terminar: (usuario, id) =>
      transaccion(async (tx) => {
        const p = await partidaAbierta(id, usuario.id, tx);
        const aciertos = p.respuestas.filter((r) => r.correcta).length;
        const { puntosTrivia } = await parametros(['puntosTrivia'], tx);
        const puntos = PartidaTrivia.puntos(aciertos, p.preguntas.length, puntosTrivia);
        await trivia.terminar(p.id, { fin: now(), aciertos, puntos }, tx);
        await acreditar('TRIVIA', p.id, usuario.id, tx, { importe: puntos, detalle: 'Trivia: ' + aciertos + ' de ' + p.preguntas.length + ' aciertos' });
        return { aciertos, total: p.preguntas.length, puntos };
      }),
    /** Contenido de partida (idempotente). */
    async sembrar() {
      if (await trivia.hayPreguntas()) return;
      for (const p of PREGUNTAS_TRIVIA_INICIALES) await trivia.crearPregunta(p, now());
    },
  };
}
