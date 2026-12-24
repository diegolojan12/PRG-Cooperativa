/**
 * Tablero, portadas de gestión e indicadores (HU-054 · RF-45). No consulta tablas de otros
 * módulos: cada uno entrega sus cifras por su contrato de reportes y aquí solo se combinan.
 */
import { csv, now } from '../../../comun/entrada.mjs';
import { ESTADOS_REFERIDO, Referido } from '../../referidos/dominio/referidos.mjs';

const DIA = 86_400_000;

/**
 * @param {{ fuentes: import('./puertos.mjs').Fuentes, parametros: import('./puertos.mjs').Parametros,
 *   bitacora: import('./puertos.mjs').RepositorioBitacora, asesoria: import('./puertos.mjs').RepositorioAsesoria,
 *   registrar: import('./puertos.mjs').Registrar }} puertos
 */
export function crearReportes({ fuentes: { puntos, referidos, aprendizaje, comunidad, personas }, parametros, bitacora, asesoria, registrar }) {
  /** RF-45-2: (puntos por referidos × valor del punto) / referidos exitosos. */
  async function costoPorCaptacion(porReferidos, exitosos) {
    const valor = Number((await parametros(['valorPunto'])).valorPunto ?? 0);
    return exitosos ? Math.round(((porReferidos * valor) / exitosos) * 100) / 100 : 0;
  }
  /** RF-45-3: participantes y porcentaje que completó cada reto y juego. */
  async function participacion() {
    return [...(await puntos.participacion()), ...(await aprendizaje.participacion())].map((x) => ({
      ...x,
      porcentaje: x.participantes ? Math.round((x.completaron / x.participantes) * 100) : 0,
    }));
  }
  const contenidos = async () => ({ publicaciones: await comunidad.publicacionesOficiales(), ...(await aprendizaje.contenidos()) });
  /** Portada de administración: pendientes, actividad y las últimas 5 semanas. */
  async function portada() {
    const c = await contenidos();
    const hoy = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);
    const finDeHoy = Date.parse(hoy + 'T23:59:59.999-05:00');
    const semanas = [];
    for (let i = 4; i >= 0; i--) {
      const hasta = finDeHoy - i * 7 * DIA;
      const desde = new Date(hasta - 7 * DIA).toISOString();
      const fin = new Date(hasta).toISOString();
      semanas.push({
        fecha: new Date(hasta - 5 * 3_600_000).toISOString().slice(0, 10),
        referidos: await referidos.registradosEntre(desde, fin),
        activos: await personas.conActividad(desde, fin),
        nuevos: await personas.registradasEntre(desde, fin),
      });
    }
    return {
      campaniasActivas: await referidos.campaniasActivas(),
      contenidosPublicados: c.publicaciones + c.juegos + c.capacitaciones + c.talleres,
      pendientes: { moderar: await comunidad.porModerar(), canjes: await puntos.canjesPorEntregar(), contactos: await asesoria.nuevas() },
      actividad: await bitacora.recientes(5),
      vinculos: await personas.porVinculo(),
      semanas,
    };
  }
  /** Tablero del administrador (RF-45-1). */
  async function indicadores() {
    const mes = now().slice(0, 7);
    const r = await referidos.resumen(mes);
    const aprobados = r.estados[ESTADOS_REFERIDO.EXITOSO] ?? 0;
    const { registrados, sociosActivos } = await personas.resumen();
    const p = await puntos.puntos();
    return {
      generadoEn: now(),
      usuariosRegistrados: registrados,
      sociosActivos,
      incidenciasTecnicas: await referidos.incidenciasTecnicas(),
      estados: Object.fromEntries(Referido.estados.map((s) => [s, r.estados[s] ?? 0])),
      indicadores: [
        { id: 'referidos', etiqueta: 'Referidos registrados', valor: r.total, unidad: '' },
        { id: 'aprobados', etiqueta: '% de referidos exitosos', valor: r.total ? Math.round((aprobados / r.total) * 1000) / 10 : 0, unidad: '%' },
        { id: 'activos', etiqueta: 'Usuarios activos en el mes', valor: await personas.conActividad(`${mes}-01T00:00:00.000Z`, now()), unidad: '' },
        { id: 'otorgados', etiqueta: 'Puntos otorgados', valor: p.otorgados, unidad: 'pts' },
        { id: 'canjeados', etiqueta: 'Puntos canjeados', valor: p.canjeados, unidad: 'pts' },
        { id: 'talleres', etiqueta: 'Inscripciones a talleres', valor: await aprendizaje.inscripcionesTaller(), unidad: '' },
      ],
      costoPorCaptacion: await costoPorCaptacion(p.porReferidos, aprobados),
      participacion: await participacion(),
      portada: await portada(),
    };
  }

  return {
    indicadores,
    /** RF-45-4: los mismos datos del tablero, en CSV. */
    async exportar(actor) {
      const t = await indicadores();
      const filas = [
        ['Indicador', 'Valor', 'Unidad'],
        ...t.indicadores.map((i) => [i.etiqueta, i.valor, i.unidad]),
        ['Costo por captación', t.costoPorCaptacion.toFixed(2), 'USD'],
        [],
        ['Tipo', 'Nombre', 'Participantes', 'Completaron', '% que completó'],
        ...t.participacion.map((x) => [x.tipo, x.nombre, x.participantes, x.completaron, x.porcentaje]),
      ];
      await registrar(actor, 'Exportación de indicadores', 'CSV');
      return { nombre: 'indicadores-suma-' + now().slice(0, 10) + '.csv', contenido: '﻿' + filas.map((f) => f.map(csv).join(',')).join('\r\n') };
    },
    /** Portada del gestor de contenidos. */
    async portadaGestor() {
      const recientes = [...(await comunidad.recientes(6)), ...(await aprendizaje.recientes(6))];
      return {
        ...(await contenidos()),
        recientes: recientes.toSorted((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 6),
        proximos: await aprendizaje.proximosTalleres(3),
        participacion: await aprendizaje.participacionSemanal(),
      };
    },
  };
}
