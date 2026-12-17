import { hoyEcuador } from '../../comun/dominio/calendario.mjs';
import { fail, now, pagina, text } from '../../comun/entrada.mjs';
import { Campania } from './dominio/campanias.mjs';

const POR_PAGINA_CAMPANIAS = 20;

export function crearCampanias({ db, route, log, auditar, ROLES_PARTICIPANTES, admin, current }) {
  /* ---------- Campañas de referidos (HU-025 a HU-027 · RF-13) ---------- */
  const leerCampania = async (id, client, bloquear = false) => {
    const numero = Number(id);
    if (!Number.isSafeInteger(numero) || numero < 1) fail('No se encontró la campaña.', 404);
    const [fila] = await db.query('SELECT * FROM "Campania" WHERE id=$1' + (bloquear ? ' FOR UPDATE' : ''), [numero], client);
    if (!fila) fail('No se encontró la campaña.', 404);
    return new Campania(fila);
  };
  /** RF-13-7: ninguna otra campaña Activa comparte provincia en fechas superpuestas. */
  async function exigirSinSuperposicion(campania, client) {
    await db.query('SELECT pg_advisory_xact_lock(15274006)', [], client);
    const activas = (await db.query('SELECT * FROM "Campania" WHERE estado=$1 AND id<>$2', ['ACTIVA', campania.id ?? 0], client))
      .map((f) => new Campania(f));
    const choque = activas.find((otra) => campania.superponeCon(otra));
    if (choque) {
      const comunes = campania.provincias.filter((p) => choque.provincias.includes(p));
      fail(`Se superpone con la campaña activa «${choque.titulo}» en ${comunes.join(', ')}.`, 409, {
        provincias: 'Quita esas provincias o cambia las fechas para no superponerse con otra campaña activa.',
      });
    }
  }
  const vistaCampania = (c) => ({ ...c });
  route('get', '/campanias', async (req, res) => {
    await admin(req, 'campanias');
    const actual = pagina(req.query.pagina);
    const estado = req.query.estado;
    if (estado && !Campania.ESTADOS.includes(estado)) fail('Estado no válido.');
    const where = estado ? 'WHERE estado=$1' : '';
    const valores = estado ? [estado] : [];
    const [{ total }] = await db.query(`SELECT COUNT(*) AS total FROM "Campania" ${where}`, valores);
    const filas = await db.query(
      `SELECT c.*, (SELECT COUNT(*) FROM "Referido" r WHERE r."campaniaId"=c.id AND r.estado='EXITOSO') AS aprobados
       FROM "Campania" c ${where} ORDER BY c.id DESC LIMIT ${POR_PAGINA_CAMPANIAS} OFFSET ${(actual - 1) * POR_PAGINA_CAMPANIAS}`,
      valores,
    );
    res.json({
      items: filas.map((f) => ({ ...vistaCampania(new Campania(f)), aprobados: Number(f.aprobados) })),
      total: Number(total), pagina: actual, porPagina: POR_PAGINA_CAMPANIAS,
    });
  });
  route('post', '/campanias', async (req, res) => {
    const user = await admin(req, 'campanias');
    const datos = Campania.validar(req.body, text);
    const creada = await db.transaction(async (client) => {
      // Se crea en Borrador; la superposición se valida al activarla (RF-13-7).
      const [fila] = await db.query(
        `INSERT INTO "Campania" (titulo,descripcion,inicio,fin,provincias,"puntosSocio","puntosReferido",estado,"creadoPor","creadoEn","actualizadoEn")
         VALUES ($1,$2,$3,$4,$5,$6,$7,'BORRADOR',$8,$9,$9) RETURNING *`,
        [datos.titulo, datos.descripcion, datos.inicio, datos.fin, JSON.stringify(datos.provincias),
          datos.puntosSocio, datos.puntosReferido, user.id, now()],
        client,
      );
      await log(req, user, 'Campaña creada', datos.titulo, client, { objetivoId: fila.id, datos: { nuevo: datos } });
      return new Campania(fila);
    });
    res.status(201).json(vistaCampania(creada));
  });
  route('put', '/campanias/:id', async (req, res) => {
    const user = await admin(req, 'campanias');
    const datos = Campania.validar(req.body, text);
    const actualizada = await db.transaction(async (client) => {
      const campania = await leerCampania(req.params.id, client, true);
      campania.exigirEditable();
      const anterior = { ...campania };
      Object.assign(campania, datos);
      if (campania.estado === 'ACTIVA') {
        if (campania.fin < hoyEcuador()) fail('La fecha de fin de una campaña activa no puede ser anterior a hoy.', 400, { fin: 'Elige hoy o una fecha posterior.' });
        await exigirSinSuperposicion(campania, client);
      }
      await db.query(
        `UPDATE "Campania" SET titulo=$2,descripcion=$3,inicio=$4,fin=$5,provincias=$6,"puntosSocio"=$7,"puntosReferido"=$8,"actualizadoEn"=$9 WHERE id=$1`,
        [campania.id, datos.titulo, datos.descripcion, datos.inicio, datos.fin, JSON.stringify(datos.provincias),
          datos.puntosSocio, datos.puntosReferido, now()],
        client,
      );
      await log(req, user, 'Campaña actualizada', datos.titulo, client, {
        objetivoId: campania.id,
        datos: { anterior: { ...anterior, estado: undefined }, nuevo: datos },
      });
      return campania;
    });
    res.json(vistaCampania(actualizada));
  });
  /** RF-13-5 / RF-37: cambio de estado; al activarse por primera vez avisa a las provincias de la campaña. */
  route('patch', '/campanias/:id/estado', async (req, res) => {
    const user = await admin(req, 'campanias');
    const nuevo = req.body.estado;
    const resultado = await db.transaction(async (client) => {
      const campania = await leerCampania(req.params.id, client, true);
      const anterior = campania.estado;
      const fecha = now();
      const { primeraActivacion } = campania.cambiarEstado(nuevo, fecha, hoyEcuador());
      if (nuevo === 'ACTIVA') await exigirSinSuperposicion(campania, client);
      await db.query(
        'UPDATE "Campania" SET estado=$2,"activadaEn"=$3,"finalizadaEn"=$4,"actualizadoEn"=$5 WHERE id=$1',
        [campania.id, campania.estado, campania.activadaEn, campania.finalizadaEn, fecha],
        client,
      );
      let avisados = 0;
      if (primeraActivacion) {
        const avisos = await db.query(
          `INSERT INTO "Notificacion" ("usuarioId",titulo,mensaje,fecha,clave)
           SELECT u.id, $1, $2, $3, 'campania:' || $4 || ':' || u.id FROM "Usuario" u
           WHERE u.activo AND u.provincia = ANY($5::text[]) AND u.rol IN (${ROLES_PARTICIPANTES})
           ON CONFLICT (clave) DO NOTHING RETURNING id`,
          [
            'Nueva campaña: ' + campania.titulo,
            `Hasta el ${campania.fin}, por cada referido aprobado ganas ${campania.puntosSocio} puntos y tu referido ${campania.puntosReferido}.`,
            fecha, String(campania.id), campania.provincias,
          ],
          client,
        );
        avisados = avisos.length;
      }
      await log(req, user, 'Estado de campaña', `${campania.titulo}: ${Campania.ETIQUETAS[anterior]} → ${Campania.ETIQUETAS[campania.estado]}`, client, {
        objetivoId: campania.id,
        datos: { anterior, nuevo: campania.estado, avisados },
      });
      return { campania, avisados };
    });
    res.json({ ...vistaCampania(resultado.campania), avisados: resultado.avisados });
  });
  /** RF-13-8 / HU-027: campañas activas y vigentes de la provincia del socio. */
  route('get', '/campanias/vigentes', async (req, res) => {
    const user = await current(req, 'referidos');
    if (!user.provincia) return res.json({ provincia: null, items: [] });
    const filas = await db.query(
      `SELECT * FROM "Campania" WHERE estado='ACTIVA' AND inicio<=$1 AND fin>=$1 AND provincias::jsonb ? $2 ORDER BY fin`,
      [hoyEcuador(), user.provincia],
    );
    res.json({ provincia: user.provincia, items: filas.map((f) => new Campania(f).vistaSocio()) });
  });
  /** RF-13-6: al pasar su fecha de fin, la campaña se finaliza sola y deja de bonificar. */
  async function finalizarCampaniasVencidas(ahora = new Date()) {
    const filas = await db.query(
      `UPDATE "Campania" SET estado='FINALIZADA',"finalizadaEn"=$2,"actualizadoEn"=$2
       WHERE estado IN ('ACTIVA','PAUSADA') AND fin<$1 RETURNING id,titulo`,
      [hoyEcuador(ahora), ahora.toISOString()],
    );
    for (const fila of filas)
      await auditar('Estado de campaña', fila.titulo + ': finalizada por fecha de fin', undefined, {
        objetivoId: fila.id, datos: { nuevo: 'FINALIZADA', origen: 'vigencia' },
      });
    return filas.length;
  }
  /** RF-12-2 / RF-13-5: solo una campaña Activa y vigente en la provincia del socio cambia los puntos. */
  async function campaniaVigente(provinciaSocio, ahora, client) {
    if (!provinciaSocio) return null;
    const hoy = hoyEcuador(ahora);
    const [fila] = await db.query(
      `SELECT id,titulo,"puntosSocio","puntosReferido" FROM "Campania"
       WHERE estado='ACTIVA' AND inicio<=$1 AND fin>=$1 AND provincias::jsonb ? $2 ORDER BY id LIMIT 1`,
      [hoy, provinciaSocio],
      client,
    );
    return fila ?? null;
  }

  return { campaniaVigente, finalizarCampaniasVencidas };
}
