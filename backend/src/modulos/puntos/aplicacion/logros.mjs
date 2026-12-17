/** Insignias y retos: gestión del administrador y del gestor, y avance de cada persona. */
import { finDelDia, hoyEcuador, inicioDelDia } from '../../../comun/dominio/calendario.mjs';
import { fail, now } from '../../../comun/entrada.mjs';
import { INSIGNIAS_INICIALES, NIVELES_INICIALES } from '../dominio/contenido-inicial.mjs';
import { ACTIVIDADES_RETO, ICONOS_INSIGNIA, Insignia, Reto, TIPOS_LOGRO, TemporadaPuntos } from '../dominio/gamificacion.mjs';

/**
 * @param {{ logros: import('./puertos.mjs').RepositorioLogros, movimientos: import('./puertos.mjs').Movimientos,
 *   transaccion: import('./puertos.mjs').Transaccion, registrar: import('./puertos.mjs').Registrar, evaluarRetos: Function }} puertos
 */
export function crearLogros({ logros, movimientos, transaccion, registrar, evaluarRetos }) {
  async function guardarReto(actor, datos, id) {
    const r = Reto.validar(datos);
    if (!id && r.fin < hoyEcuador()) fail('El reto ya terminó en esa fecha.', 400, { fin: 'Elige una fecha futura.' });
    const fila = id ? await logros.editarReto(id, r) : await logros.crearReto(r, now());
    if (!fila) fail('No se encontró el reto activo.', 404);
    await registrar(actor, id ? 'Reto editado' : 'Reto creado', r.titulo, undefined, { objetivoId: fila.id });
    return fila;
  }
  return {
    /* ---------- HU-033 / HU-034: insignias (RF-17) ---------- */
    insignias: async () => ({ items: await logros.insignias(), tipos: TIPOS_LOGRO, iconos: ICONOS_INSIGNIA }),
    async crearInsignia(actor, datos) {
      const creada = await logros.crearInsignia(Insignia.validar(datos), now());
      await registrar(actor, 'Insignia creada', creada.nombre, undefined, { objetivoId: creada.id });
      return creada;
    },
    async activarInsignia(actor, id, activa) {
      if (typeof activa !== 'boolean') fail('Indica si la insignia queda activa.');
      const fila = await logros.activarInsignia(id, activa);
      if (!fila) fail('No se encontró la insignia.', 404);
      await registrar(actor, activa ? 'Insignia activada' : 'Insignia inactivada', fila.nombre, undefined, { objetivoId: id });
      return fila;
    },

    /* ---------- HU-035 / HU-036: retos (RF-18) ---------- */
    retosParaGestion: async () => ({ gestion: true, actividades: ACTIVIDADES_RETO, items: await logros.retos() }),
    async retosDe(usuarioId) {
      await transaccion((tx) => evaluarRetos(usuarioId, tx));
      const hoy = hoyEcuador();
      const items = [];
      for (const { cumplidoEn, ...r } of await logros.retosEnCurso(usuarioId, hoy)) {
        const n = await movimientos.contar(usuarioId, r.actividad, { desde: inicioDelDia(r.inicio), hasta: finDelDia(r.fin) });
        items.push({
          ...r, actividadNombre: ACTIVIDADES_RETO[r.actividad], avance: Reto.avance(n, r.meta), hechos: Math.min(n, r.meta),
          cumplido: Boolean(cumplidoEn), diasRestantes: TemporadaPuntos.diasRestantes(r.fin, hoy) + 1,
        });
      }
      return { gestion: false, items };
    },
    crearReto: (actor, datos) => guardarReto(actor, datos),
    editarReto: (actor, id, datos) => guardarReto(actor, datos, id),
    async finalizarReto(actor, id) {
      const fila = await logros.finalizarReto(id);
      if (!fila) fail('No se encontró el reto activo.', 404);
      await registrar(actor, 'Reto finalizado', fila.titulo, undefined, { objetivoId: fila.id });
      return fila;
    },

    /** Contenido de partida (idempotente). */
    async sembrar() {
      if (!(await logros.hayNiveles())) await transaccion((tx) => logros.reemplazarNiveles(NIVELES_INICIALES, tx));
      if (!(await logros.hayInsignias())) for (const i of INSIGNIAS_INICIALES) await logros.crearInsignia(i, now());
    },
  };
}
