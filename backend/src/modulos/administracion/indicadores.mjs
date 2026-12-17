import { csv, fail, now } from '../../comun/entrada.mjs';
import { ESTADOS_REFERIDO, Referido } from '../referidos/dominio/referidos.mjs';

const STATES = Referido.estados;

export function rutasIndicadores({ db, route, log, reportes, current, ROLES_PARTICIPANTES, admin }) {
  async function indicadores() {
    const refs = await db.query('SELECT estado FROM "Referido" WHERE "eliminadoEn" IS NULL');
    const aprobados = refs.filter((x) => x.estado === ESTADOS_REFERIDO.EXITOSO).length;
    const inicioMes = `${now().slice(0, 7)}-01T00:00:00.000Z`;
    // RF-45-1 y Acta: usuario activo = realizó al menos 1 actividad en el mes. Entrar o
    // salir de la plataforma no cuenta como actividad.
    const [activos] = await db.query(
      'SELECT COUNT(DISTINCT a."usuarioId") AS total FROM "Actividad" a WHERE a.accion NOT IN ($1,$2) AND a.fecha>=$3 AND a."usuarioId" IN (SELECT id FROM "Usuario" WHERE rol IN (' + ROLES_PARTICIPANTES + '))',
      ['Inicio de sesión', 'Cierre de sesión', inicioMes],
    );
    const [socios] = await db.query(
      'SELECT COUNT(*) AS registrados, COUNT(*) FILTER (WHERE activo=$1 AND rol IN (' + ROLES_PARTICIPANTES + ')) AS total FROM "Usuario"',
      [true],
    );
    // Sin revisión humana: se vigilan las validaciones en reintento técnico (RF-50-2).
    const [tecnicas] = await db.query(
      `SELECT (SELECT COUNT(*) FROM "ValidacionCuenta" WHERE estado='PENDIENTE' AND "tipoCausa"='TECNICA')
        + (SELECT COUNT(*) FROM "Referido" WHERE "eliminadoEn" IS NULL AND estado IN ('INICIAL','EN_REVISION') AND "tipoCausa"='TECNICA') AS total`,
    );
    const puntos = await reportes.puntos();
    return {
      generadoEn: now(),
      usuariosRegistrados: Number(socios.registrados),
      sociosActivos: Number(socios.total),
      incidenciasTecnicas: Number(tecnicas.total),
      estados: Object.fromEntries(
        STATES.map((s) => [s, refs.filter((x) => x.estado === s).length]),
      ),
      indicadores: [
        { id: 'referidos', etiqueta: 'Referidos registrados', valor: refs.length, unidad: '' },
        {
          id: 'aprobados',
          etiqueta: '% de referidos exitosos',
          valor: refs.length ? Math.round((aprobados / refs.length) * 1000) / 10 : 0,
          unidad: '%',
        },
        {
          id: 'activos',
          etiqueta: 'Usuarios activos en el mes',
          valor: Number(activos.total),
          unidad: '',
        },
        {
          id: 'otorgados',
          etiqueta: 'Puntos otorgados',
          valor: puntos.otorgados,
          unidad: 'pts',
        },
        { id: 'canjeados', etiqueta: 'Puntos canjeados', valor: puntos.canjeados, unidad: 'pts' },
        { id: 'talleres', etiqueta: 'Inscripciones a talleres', valor: puntos.inscripciones, unidad: '' },
      ],
      costoPorCaptacion: await reportes.costoPorCaptacion(puntos.porReferidos, aprobados),
      participacion: await reportes.participacion(),
      portada: await reportes.portada(ROLES_PARTICIPANTES),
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
