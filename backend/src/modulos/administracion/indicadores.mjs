import { csv, fail, now } from '../../comun/entrada.mjs';
import { ESTADOS_REFERIDO, Referido } from '../referidos/dominio/referidos.mjs';

export function rutasIndicadores({ route, log, reportes, fuentes, current, admin }) {
  async function indicadores() {
    const mes = now().slice(0, 7);
    const referidos = await fuentes.referidos.resumen(mes);
    const aprobados = referidos.estados[ESTADOS_REFERIDO.EXITOSO] ?? 0;
    const { registrados, sociosActivos } = await fuentes.personas.resumen();
    const puntos = await fuentes.puntos.puntos();
    return {
      generadoEn: now(),
      usuariosRegistrados: registrados,
      sociosActivos,
      incidenciasTecnicas: await fuentes.referidos.incidenciasTecnicas(),
      estados: Object.fromEntries(Referido.estados.map((s) => [s, referidos.estados[s] ?? 0])),
      indicadores: [
        { id: 'referidos', etiqueta: 'Referidos registrados', valor: referidos.total, unidad: '' },
        {
          id: 'aprobados',
          etiqueta: '% de referidos exitosos',
          valor: referidos.total ? Math.round((aprobados / referidos.total) * 1000) / 10 : 0,
          unidad: '%',
        },
        {
          id: 'activos',
          etiqueta: 'Usuarios activos en el mes',
          valor: await fuentes.personas.conActividad(`${mes}-01T00:00:00.000Z`, now()),
          unidad: '',
        },
        {
          id: 'otorgados',
          etiqueta: 'Puntos otorgados',
          valor: puntos.otorgados,
          unidad: 'pts',
        },
        { id: 'canjeados', etiqueta: 'Puntos canjeados', valor: puntos.canjeados, unidad: 'pts' },
        { id: 'talleres', etiqueta: 'Inscripciones a talleres', valor: await fuentes.aprendizaje.inscripcionesTaller(), unidad: '' },
      ],
      costoPorCaptacion: await reportes.costoPorCaptacion(puntos.porReferidos, aprobados),
      participacion: await reportes.participacion(),
      portada: await reportes.portada(),
    };
  }
  route('get', '/indicadores', async (req, res) => {
    await admin(req, 'panel');
    res.json(await indicadores());
  });
  /** RF-45-4: los mismos datos del tablero, en CSV. */
  route('get', '/indicadores/exportar', async (req, res) => {
    const user = await admin(req, 'panel');
    const t = await indicadores();
    const filas = [
      ['Indicador', 'Valor', 'Unidad'],
      ...t.indicadores.map((i) => [i.etiqueta, i.valor, i.unidad]),
      ['Costo por captación', t.costoPorCaptacion.toFixed(2), 'USD'],
      [],
      ['Tipo', 'Nombre', 'Participantes', 'Completaron', '% que completó'],
      ...t.participacion.map((p) => [p.tipo, p.nombre, p.participantes, p.completaron, p.porcentaje]),
    ];
    await log(req, user, 'Exportación de indicadores', 'CSV');
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="indicadores-suma-' + now().slice(0, 10) + '.csv"');
    res.send('\ufeff' + filas.map((f) => f.map(csv).join(',')).join('\r\n'));
  });
  route('get', '/gestion/portada', async (req, res) => {
    const user = await current(req, 'publicaciones');
    if (user.rolInfo?.interfaz !== 'ADMINISTRACION') fail('Esta sección es para el equipo que administra el contenido.', 403);
    res.json(await reportes.portadaGestor());
  });
}
