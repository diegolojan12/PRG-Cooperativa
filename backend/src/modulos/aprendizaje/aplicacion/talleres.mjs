/** Talleres presenciales y virtuales (HU-041 a HU-043 · RF-23 a RF-25). */
import { DIA_MS, HORA_MS } from '../../../comun/dominio/calendario.mjs';
import { fail, json, now } from '../../../comun/entrada.mjs';
import { PREGUNTAS_ENCUESTA, Taller } from '../dominio/aprendizaje.mjs';

/**
 * @param {{ talleres: import('./puertos.mjs').RepositorioTalleres, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, notificar: import('./puertos.mjs').Notificar,
 *   acreditar: import('./puertos.mjs').Acreditar, valoracionDe: import('./puertos.mjs').ValoracionDe }} puertos
 */
export function crearTalleres({ talleres, transaccion, registrar, notificar, acreditar, valoracionDe }) {
  const cargar = async (id, tx, opciones) => (await talleres.porId(id, tx, opciones)) ?? fail('No se encontró el taller.', 404);
  return {
    async listar(usuario, gestion) {
      if (gestion) return { gestion: true, items: (await talleres.todos()).map((t) => ({ ...t, agenda: json(t.agenda) })) };
      const items = await talleres.delSocio(usuario.id, now(), new Date(Date.now() - 30 * DIA_MS).toISOString());
      const valoracion = await valoracionDe('TALLER', items.map((t) => t.id));
      return {
        gestion: false,
        items: items.map((t) => ({ ...t, valoracion: valoracion(t.id), libres: Math.max(0, t.cupos - t.inscritos), puedeAnular: Taller.puedeAnular(t.fecha) })),
        encuesta: PREGUNTAS_ENCUESTA,
      };
    },
    /** Resumen del taller. El enlace de la sesión virtual solo se entrega a quien está inscrito. */
    async ver(usuario, gestion, id) {
      const t = await cargar(id);
      const agenda = json(t.agenda);
      const inscritos = await talleres.inscritos(t.id);
      if (gestion) return { ...t, agenda, inscritos };
      const i = await talleres.inscripcion(t.id, usuario.id);
      if (t.estado !== 'PUBLICADO' && !i) fail('Este taller no está disponible.', 404);
      const inscrito = i?.estado === 'INSCRITO';
      return {
        id: t.id, titulo: t.titulo, descripcion: t.descripcion, fecha: t.fecha, duracionMin: t.duracionMin, lugar: t.lugar,
        modalidad: t.modalidad, facilitador: t.facilitador, portada: t.portada, agenda, cupos: t.cupos, estado: t.estado,
        enlace: inscrito && t.modalidad === 'VIRTUAL' ? t.enlace : null,
        inscritos, libres: Math.max(0, t.cupos - inscritos),
        miEstado: i?.estado ?? null, miAsistencia: i?.asistencia ?? null,
        puedeAnular: Taller.puedeAnular(t.fecha),
        valoracion: (await valoracionDe('TALLER', [t.id]))(t.id),
        valorado: await talleres.valoro(t.id, usuario.id),
        encuesta: PREGUNTAS_ENCUESTA,
      };
    },
    async crear(actor, entrada) {
      const t = Taller.validar(entrada);
      const fila = await talleres.crear(t, actor.usuario.id, now());
      await registrar(actor, 'Taller publicado', t.titulo, undefined, { objetivoId: fila.id });
      return fila;
    },
    editar: (actor, id, entrada) =>
      transaccion(async (tx) => {
        const actual = await cargar(id, tx, { bloquear: true });
        if (actual.estado === 'CANCELADO') fail('El taller está cancelado.', 409);
        const t = Taller.validar(entrada, new Date(), await talleres.inscritos(id, tx));
        const fila = await talleres.editar(id, t, now(), tx);
        await registrar(actor, 'Taller editado', t.titulo, tx, { objetivoId: id });
        return fila;
      }),
    cancelar: (actor, id) =>
      transaccion(async (tx) => {
        const t = await cargar(id, tx, { bloquear: true });
        if (t.estado === 'CANCELADO') fail('El taller ya estaba cancelado.', 409);
        // RF-23-4: se liberan todas las inscripciones y se avisa a cada inscrito.
        const avisados = await talleres.cancelar(id, now(), tx);
        for (const usuarioId of avisados)
          await notificar(usuarioId, 'Taller cancelado', t.titulo + ' se canceló. Te avisaremos cuando haya una nueva fecha.', tx, 'taller-cancelado:' + id + ':' + usuarioId);
        await registrar(actor, 'Taller cancelado', t.titulo, tx, { objetivoId: id, datos: { inscritos: avisados.length } });
      }),
    inscribirse: (usuario, id) =>
      transaccion(async (tx) => {
        const t = await cargar(id, tx, { bloquear: true });
        if (t.estado !== 'PUBLICADO' || new Date(t.fecha) <= new Date()) fail('Este taller ya no recibe inscripciones.', 409);
        if ((await talleres.inscripcion(id, usuario.id, tx))?.estado === 'INSCRITO') fail('Ya estás inscrito en este taller.', 409);
        if ((await talleres.inscritos(id, tx)) >= t.cupos) fail('No quedan cupos en este taller.', 409);
        await talleres.inscribir(id, usuario.id, now(), tx);
      }),
    anular: (usuario, id) =>
      transaccion(async (tx) => {
        const t = await cargar(id, tx, { bloquear: true });
        if (!Taller.puedeAnular(t.fecha)) fail('Solo puedes anular hasta 24 horas antes del taller.', 409);
        if (!(await talleres.anular(id, usuario.id, tx))) fail('No estás inscrito en este taller.', 404);
      }),
    async inscritos(id) {
      const t = await cargar(id);
      return { taller: t, puedeMarcar: Taller.puedeMarcarAsistencia(t.fecha), items: await talleres.listaDeInscritos(id) };
    },
    async asistencia(actor, id, lista) {
      if (!Array.isArray(lista) || !lista.length || lista.length > 1000) fail('Envía la lista de asistencia.');
      return transaccion(async (tx) => {
        const t = await cargar(id, tx, { bloquear: true });
        // RF-25-3: desde la hora de inicio hasta 48 h después.
        if (!Taller.puedeMarcarAsistencia(t.fecha)) fail('La asistencia se registra desde la hora del taller hasta 48 horas después.', 409);
        let asistentes = 0;
        for (const item of lista) {
          if (!Number.isSafeInteger(item?.usuarioId) || typeof item?.asistio !== 'boolean') fail('Marca Asistió o No asistió en cada inscrito.');
          if (!(await talleres.marcarAsistencia(id, item.usuarioId, item.asistio, tx))) fail('Una de las personas no está inscrita.', 404);
          if (!item.asistio) continue;
          // RF-25-2: los puntos se acreditan una sola vez.
          asistentes++;
          await acreditar('TALLER', id, item.usuarioId, tx, { detalle: 'Asistencia a taller: ' + t.titulo });
          await notificar(item.usuarioId, '¿Qué te pareció el taller?', 'Califica ' + t.titulo + ' en Capacitaciones y talleres. Nos ayuda a mejorar.', tx,
            'taller-encuesta:' + id + ':' + item.usuarioId);
        }
        await registrar(actor, 'Asistencia registrada', t.titulo, tx, { objetivoId: id, datos: { marcados: lista.length, asistentes } });
        return { marcados: lista.length, asistentes };
      });
    },
    /** RF-40-1: recordatorio entre 24 y 25 h antes. Se revisa cada hora; devuelve cuántos avisos nuevos envió. */
    async recordar(ahora = new Date()) {
      let enviados = 0;
      for (const t of await talleres.publicadosEntre(new Date(+ahora + 24 * HORA_MS).toISOString(), new Date(+ahora + 25 * HORA_MS).toISOString()))
        for (const usuarioId of await talleres.inscritosIds(t.id))
          enviados += (await notificar(usuarioId, 'Mañana es tu taller', t.titulo + ' · ' + t.lugar, undefined, 'taller-recordatorio:' + t.id + ':' + usuarioId, ahora.toISOString())).length;
      return enviados;
    },
  };
}
