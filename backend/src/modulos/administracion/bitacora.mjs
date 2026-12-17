import { finDelDia, inicioDelDia } from '../../comun/dominio/calendario.mjs';
import { fail, fecha, pagina, text } from '../../comun/entrada.mjs';

const POR_PAGINA_BITACORA = 50; // RF-42-2

export function rutasBitacora({ db, route, admin }) {
  /* ---------- Bitácora (RF-42-2) ---------- */
  route('get', '/actividad', async (req, res) => {
    await admin(req, 'actividad');
    const where = [],
      values = [];
    const add = (sql, value) => {
      values.push(value);
      where.push(sql.replace('?', `$${values.length}`));
    };
    const desde = fecha(req.query.desde, 'desde'),
      hasta = fecha(req.query.hasta, 'hasta');
    if (desde && hasta && desde > hasta) fail('La fecha inicial debe ser anterior o igual a la final.', 400, { hasta: 'Selecciona una fecha igual o posterior al inicio.' });
    if (desde) add('fecha>=?', inicioDelDia(desde));
    if (hasta) add('fecha<=?', finDelDia(hasta));
    if (req.query.usuarioId === 'sistema') {
      where.push('"usuarioId" IS NULL AND actor=\'Sistema\'');
    } else if (req.query.usuarioId) {
      const id = Number(req.query.usuarioId);
      if (!Number.isSafeInteger(id) || id < 1) fail('Elige un usuario válido.', 400, { usuarioId: 'Selecciona un usuario de la lista.' });
      add('"usuarioId"=?', id);
    }
    if (req.query.accion) add('accion=?', text(req.query.accion, 100));
    const sql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const actual = pagina(req.query.pagina);
    const [{ total }] = await db.query(`SELECT COUNT(*) AS total FROM "Actividad" ${sql}`, values);
    const rows = await db.query(
      `SELECT * FROM "Actividad" ${sql} ORDER BY id DESC LIMIT ${POR_PAGINA_BITACORA} OFFSET ${(actual - 1) * POR_PAGINA_BITACORA}`,
      values,
    );
    res.json({
      items: rows.map((x) => ({ ...x, datos: x.datos ? JSON.parse(x.datos) : {} })),
      total: Number(total),
      pagina: actual,
      porPagina: POR_PAGINA_BITACORA,
    });
  });
  route('get', '/actividad/opciones', async (req, res) => {
    await admin(req, 'actividad');
    res.json({
      usuarios: await db.query('SELECT id,nombre FROM pub_persona ORDER BY nombre'),
      // RF-42-1: las validaciones automáticas se filtran por origen Sistema.
      sistema: true,
      acciones: (await db.query('SELECT DISTINCT accion FROM "Actividad" ORDER BY accion')).map(
        (x) => x.accion,
      ),
    });
  });
}
