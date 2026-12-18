/** Encuestas de satisfacción (HU-061 · RF-44). */
import { fail, json, now } from '../../../comun/entrada.mjs';
import { PREGUNTAS_ENCUESTA, Valoracion } from '../dominio/aprendizaje.mjs';

/** @param {{ valoraciones: import('./puertos.mjs').RepositorioValoraciones }} puertos */
export function crearValoraciones({ valoraciones }) {
  return {
    async responder(usuario, entrada) {
      const v = Valoracion.validar(entrada);
      const participo = v.actividad === 'CAPACITACION'
        ? await valoraciones.completoCapacitacion(usuario.id, v.actividadId)
        : await valoraciones.asistioTaller(usuario.id, v.actividadId);
      if (!participo) fail('Solo puedes calificar actividades que completaste.', 403);
      if (!(await valoraciones.crear({ ...v, usuarioId: usuario.id, fecha: now() }))) fail('Ya respondiste la encuesta de esta actividad.', 409);
    },
    async resumen() {
      const grupos = new Map();
      for (const f of await valoraciones.todas()) {
        const clave = f.actividad + ':' + f.actividadId;
        const g = grupos.get(clave) ?? { actividad: f.actividad, actividadId: f.actividadId, respuestas: 0, sumas: PREGUNTAS_ENCUESTA.map(() => 0), comentarios: [] };
        json(f.respuestas).forEach((x, i) => (g.sumas[i] += x));
        g.respuestas++;
        if (f.comentario && g.comentarios.length < 5) g.comentarios.push(f.comentario);
        grupos.set(clave, g);
      }
      return {
        preguntas: PREGUNTAS_ENCUESTA,
        items: [...grupos.values()].map(({ sumas, ...g }) => ({ ...g, promedios: sumas.map((s) => Math.round((s / g.respuestas) * 10) / 10) })),
      };
    },
    /** Promedio de estrellas de cada actividad (media de las 3 preguntas de cada respuesta). */
    async valoracionDe(actividad, ids) {
      const mapa = {};
      for (const f of await valoraciones.de(actividad, ids)) {
        const r = json(f.respuestas);
        const g = (mapa[f.actividadId] ??= { suma: 0, total: 0 });
        g.suma += r.reduce((a, b) => a + b, 0) / (r.length || 1);
        g.total++;
      }
      return (id) => {
        const g = mapa[id];
        return g ? { promedio: Math.round((g.suma / g.total) * 10) / 10, total: g.total } : { promedio: 0, total: 0 };
      };
    },
  };
}
