/** Contrato de Aprendizaje para el tablero y las portadas: otros módulos no leen sus tablas. */
import { now } from '../../../comun/entrada.mjs';

/** @returns {import('../aplicacion/puertos.mjs').Reportes} */
export function crearReportesAprendizaje(db) {
  const uno = async (sql, valores = []) => (await db.query(sql, valores))[0];
  return {
    inscripcionesTaller: async () => (await uno(`SELECT COUNT(*)::int AS n FROM "InscripcionTaller" WHERE estado='INSCRITO'`)).n,
    /** RF-45-3: participantes y personas que completaron la trivia y cada juego. */
    async participacion() {
      const juegos = await db.query(
        `SELECT j.titulo AS nombre,'Juego' AS tipo,COUNT(DISTINCT p."usuarioId")::int AS participantes,
           (COUNT(DISTINCT p."usuarioId") FILTER (WHERE p.aciertos=p.total))::int AS completaron
         FROM "Juego" j LEFT JOIN "PartidaJuego" p ON p."juegoId"=j.id WHERE j.estado<>'BORRADOR' GROUP BY j.id ORDER BY j.id`,
      );
      const trivia = await uno(
        `SELECT COUNT(DISTINCT "usuarioId")::int AS participantes,
                (COUNT(DISTINCT "usuarioId") FILTER (WHERE fin IS NOT NULL))::int AS completaron FROM "PartidaTrivia"`,
      );
      return [{ nombre: 'Trivia financiera', tipo: 'Juego', ...trivia }, ...juegos];
    },
    contenidos: () =>
      uno(
        `SELECT (SELECT COUNT(*)::int FROM "Juego" WHERE estado='PUBLICADO') AS juegos,
                (SELECT COUNT(*)::int FROM "Capacitacion" WHERE estado='PUBLICADA') AS capacitaciones,
                (SELECT COUNT(*)::int FROM "Taller" WHERE estado='PUBLICADO' AND fecha>$1) AS talleres,
                (SELECT COUNT(*)::int FROM "Juego" WHERE estado='BORRADOR')
                  +(SELECT COUNT(*)::int FROM "Capacitacion" WHERE estado='BORRADOR') AS borradores`,
        [now()],
      ),
    recientes: (limite) =>
      db.query(
        `SELECT * FROM (
           SELECT 'Juego' AS tipo,titulo,estado,"actualizadoEn" AS fecha FROM "Juego"
           UNION ALL SELECT 'Capacitación',titulo,estado,"actualizadoEn" FROM "Capacitacion"
           UNION ALL SELECT 'Taller',titulo,estado,"actualizadoEn" FROM "Taller") t ORDER BY fecha DESC LIMIT $1`,
        [limite],
      ),
    proximosTalleres: (limite) =>
      db.query(`SELECT id,titulo,fecha,lugar,modalidad FROM "Taller" WHERE estado='PUBLICADO' AND fecha>$1 ORDER BY fecha LIMIT $2`, [now(), limite]),
    /** Partidas e inscripciones de cada uno de los últimos 7 días. */
    participacionSemanal: () => {
      const dia = (columna) => `to_char((${columna}::timestamptz) AT TIME ZONE 'America/Guayaquil','YYYY-MM-DD')=to_char(d,'YYYY-MM-DD')`;
      return db.query(
        `SELECT to_char(d,'YYYY-MM-DD') AS dia,
            (SELECT COUNT(*)::int FROM "PartidaTrivia" WHERE ${dia('inicio')})
           +(SELECT COUNT(*)::int FROM "PartidaJuego" WHERE ${dia('fecha')})
           +(SELECT COUNT(*)::int FROM "InscripcionCapacitacion" WHERE ${dia('"creadoEn"')})
           +(SELECT COUNT(*)::int FROM "InscripcionTaller" WHERE estado='INSCRITO' AND ${dia('"creadoEn"')}) AS total
         FROM generate_series((now() AT TIME ZONE 'America/Guayaquil')::date-6,(now() AT TIME ZONE 'America/Guayaquil')::date,interval '1 day') d ORDER BY d`,
      );
    },
  };
}
