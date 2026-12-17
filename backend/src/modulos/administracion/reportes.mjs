/** Indicadores calculados para el tablero y las portadas de gestión (HU-054 · RF-45). Lee tablas de todas las áreas. */
import { now } from '../../comun/entrada.mjs';

const DIA = 86_400_000;

export function crearReportes({ db }) {
  const uno = async (sql, valores = []) => (await db.query(sql, valores))[0];

  async function puntos() {
    const fila = await uno(
      `SELECT COALESCE(SUM(cantidad) FILTER (WHERE cantidad>0),0)::int AS otorgados,
              COALESCE(-SUM(cantidad) FILTER (WHERE actividad='CANJE'),0)::int AS canjeados,
              COALESCE(SUM(cantidad) FILTER (WHERE actividad='REFERIDO'),0)::int AS "porReferidos" FROM "MovimientoPuntos"`,
    );
    const { n } = await uno(`SELECT COUNT(*)::int AS n FROM "InscripcionTaller" WHERE estado='INSCRITO'`);
    return { ...fila, inscripciones: n };
  }
  /** RF-45-2: (puntos por referidos × valor del punto) / referidos exitosos. */
  async function costoPorCaptacion(porReferidos, exitosos) {
    const valor = Number((await uno('SELECT valor FROM "Configuracion" WHERE clave=$1', ['valorPunto']))?.valor ?? 0);
    return exitosos ? Math.round(((porReferidos * valor) / exitosos) * 100) / 100 : 0;
  }
  /** RF-45-3: participantes y porcentaje que completó cada reto y juego. */
  async function participacion() {
    const retos = await db.query(
      `SELECT r.titulo AS nombre,'Reto' AS tipo,
         (SELECT COUNT(*)::int FROM "RetoCumplido" c WHERE c."retoId"=r.id) AS completaron,
         (SELECT COUNT(DISTINCT m."usuarioId")::int FROM "MovimientoPuntos" m WHERE m.actividad=r.actividad
            AND m.fecha::timestamptz >= (r.inicio||'T00:00:00-05:00')::timestamptz
            AND m.fecha::timestamptz <= (r.fin||'T23:59:59.999-05:00')::timestamptz
            AND (m.actividad<>'REFERIDO' OR EXISTS
              (SELECT 1 FROM "Referido" f WHERE f.id=m."referidoId" AND f."socioId"=m."usuarioId"))) AS participantes
       FROM "Reto" r ORDER BY r.id DESC LIMIT 50`,
    );
    const juegos = await db.query(
      `SELECT j.titulo AS nombre,'Juego' AS tipo,COUNT(DISTINCT p."usuarioId")::int AS participantes,
         (COUNT(DISTINCT p."usuarioId") FILTER (WHERE p.aciertos=p.total))::int AS completaron
       FROM "Juego" j LEFT JOIN "PartidaJuego" p ON p."juegoId"=j.id WHERE j.estado<>'BORRADOR' GROUP BY j.id ORDER BY j.id`,
    );
    const trivia = await uno(
      `SELECT COUNT(DISTINCT "usuarioId")::int AS participantes,
              (COUNT(DISTINCT "usuarioId") FILTER (WHERE fin IS NOT NULL))::int AS completaron FROM "PartidaTrivia"`,
    );
    return [...retos, { nombre: 'Trivia financiera', tipo: 'Juego', ...trivia }, ...juegos].map((x) => ({
      ...x,
      porcentaje: x.participantes ? Math.round((x.completaron / x.participantes) * 100) : 0,
    }));
  }
  const contenidos = () =>
    uno(
      `SELECT (SELECT COUNT(*)::int FROM "Publicacion" WHERE oficial AND estado='ACTIVA') AS publicaciones,
              (SELECT COUNT(*)::int FROM "Juego" WHERE estado='PUBLICADO') AS juegos,
              (SELECT COUNT(*)::int FROM "Capacitacion" WHERE estado='PUBLICADA') AS capacitaciones,
              (SELECT COUNT(*)::int FROM "Taller" WHERE estado='PUBLICADO' AND fecha>$1) AS talleres,
              (SELECT COUNT(*)::int FROM "Juego" WHERE estado='BORRADOR')
                +(SELECT COUNT(*)::int FROM "Capacitacion" WHERE estado='BORRADOR') AS borradores`,
      [now()],
    );
  /** Portada de administración: pendientes, actividad y las últimas 5 semanas. */
  async function portada(rolesParticipantes) {
    const c = await contenidos();
    const p = await uno(
      `SELECT (SELECT COUNT(*)::int FROM "Campania" WHERE estado='ACTIVA') AS campanias,
              (SELECT COUNT(*)::int FROM "Publicacion" WHERE estado='OCULTA')
                +(SELECT COUNT(*)::int FROM "Comentario" WHERE estado='OCULTA') AS moderar,
              (SELECT COUNT(*)::int FROM "Canje" WHERE estado<>'ENTREGADO') AS canjes,
              (SELECT COUNT(*)::int FROM "SolicitudContacto" WHERE estado='NUEVA') AS contactos`,
    );
    const hoy = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);
    const finDeHoy = Date.parse(hoy + 'T23:59:59.999-05:00');
    const semanas = [];
    for (let i = 4; i >= 0; i--) {
      const hasta = finDeHoy - i * 7 * DIA;
      const fila = await uno(
        `SELECT (SELECT COUNT(*)::int FROM "Referido" WHERE "eliminadoEn" IS NULL
                   AND "creadoEn"::timestamptz>$1::timestamptz AND "creadoEn"::timestamptz<=$2::timestamptz) AS referidos,
                (SELECT COUNT(DISTINCT "usuarioId")::int FROM "Actividad"
                   WHERE fecha::timestamptz>$1::timestamptz AND fecha::timestamptz<=$2::timestamptz
                     AND accion NOT IN ('Inicio de sesión','Cierre de sesión')
                     AND "usuarioId" IN (SELECT id FROM "Usuario" WHERE rol IN (${rolesParticipantes}))) AS activos`,
        [new Date(hasta - 7 * DIA).toISOString(), new Date(hasta).toISOString()],
      );
      semanas.push({ fecha: new Date(hasta - 5 * 3_600_000).toISOString().slice(0, 10), ...fila });
    }
    return {
      campaniasActivas: p.campanias,
      contenidosPublicados: c.publicaciones + c.juegos + c.capacitaciones + c.talleres,
      pendientes: { moderar: p.moderar, canjes: p.canjes, contactos: p.contactos },
      actividad: await db.query(
        `SELECT accion,detalle,fecha FROM "Actividad" WHERE accion NOT IN ('Inicio de sesión','Cierre de sesión') ORDER BY id DESC LIMIT 5`,
      ),
      semanas,
    };
  }
  /** Portada del gestor de contenidos. */
  async function portadaGestor() {
    const dia = (columna) => `to_char((${columna}::timestamptz) AT TIME ZONE 'America/Guayaquil','YYYY-MM-DD')=to_char(d,'YYYY-MM-DD')`;
    return {
      ...(await contenidos()),
      recientes: await db.query(
        `SELECT * FROM (
           SELECT 'Publicación' AS tipo,titulo,estado,COALESCE("actualizadoEn","creadoEn") AS fecha FROM "Publicacion" WHERE oficial AND estado<>'ELIMINADA'
           UNION ALL SELECT 'Juego',titulo,estado,"actualizadoEn" FROM "Juego"
           UNION ALL SELECT 'Capacitación',titulo,estado,"actualizadoEn" FROM "Capacitacion"
           UNION ALL SELECT 'Taller',titulo,estado,"actualizadoEn" FROM "Taller") t ORDER BY fecha DESC LIMIT 6`,
      ),
      proximos: await db.query(`SELECT id,titulo,fecha,lugar,modalidad FROM "Taller" WHERE estado='PUBLICADO' AND fecha>$1 ORDER BY fecha LIMIT 3`, [now()]),
      participacion: await db.query(
        `SELECT to_char(d,'YYYY-MM-DD') AS dia,
            (SELECT COUNT(*)::int FROM "PartidaTrivia" WHERE ${dia('inicio')})
           +(SELECT COUNT(*)::int FROM "PartidaJuego" WHERE ${dia('fecha')})
           +(SELECT COUNT(*)::int FROM "InscripcionCapacitacion" WHERE ${dia('"creadoEn"')})
           +(SELECT COUNT(*)::int FROM "InscripcionTaller" WHERE estado='INSCRITO' AND ${dia('"creadoEn"')}) AS total
         FROM generate_series((now() AT TIME ZONE 'America/Guayaquil')::date-6,(now() AT TIME ZONE 'America/Guayaquil')::date,interval '1 day') d ORDER BY d`,
      ),
    };
  }

  return { puntos, costoPorCaptacion, participacion, portada, portadaGestor };
}
