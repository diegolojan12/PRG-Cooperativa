import { randomInt } from 'node:crypto';
import { fail, idDe, nombreDePila, now, pagina } from '../../comun/entrada.mjs';
import { AjustePuntos, EscalaNiveles } from './dominio/gamificacion.mjs';
import { ETIQUETAS_ACTIVIDAD, SaldoPuntos } from './dominio/movimientos.mjs';

const POR_PAGINA_PUNTOS = 20; // RF-12-3

export function rutasPuntos({ db, route, saldo, log, recalcular, notify, current, admin, temporadas, niveles }) {
  /* ---------- Saldo e historial de puntos (HU-028 · RF-12-3, RF-12-4) ---------- */
  route('get', '/puntos', async (req, res) => {
    const user = await current(req, 'puntos');
    const actual = pagina(req.query.pagina);
    // HU-064: el saldo canjeable es el de la campaña vigente; el acumulado es histórico.
    const temporada = await temporadas.vigente();
    const [saldo] = await db.query(
      'SELECT COALESCE(SUM(cantidad) FILTER (WHERE "temporadaId"=$2),0) AS disponible, COALESCE(SUM(cantidad) FILTER (WHERE cantidad>0),0) AS acumulado, COUNT(*) AS total FROM "MovimientoPuntos" WHERE "usuarioId"=$1',
      [user.id, temporada.id],
    );
    const items = await db.query(
      `SELECT clave,actividad,cantidad,fecha,detalle FROM "MovimientoPuntos" WHERE "usuarioId"=$1
       ORDER BY fecha DESC, clave DESC LIMIT ${POR_PAGINA_PUNTOS} OFFSET ${(actual - 1) * POR_PAGINA_PUNTOS}`,
      [user.id],
    );
    const [valor] = await db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['valorPunto']);
    res.json({
      ...new SaldoPuntos(saldo),
      valorPunto: valor?.valor ?? '0.00',
      items: items.map((m) => ({ ...m, detalle: m.detalle ?? ETIQUETAS_ACTIVIDAD[m.actividad] ?? m.actividad })),
      total: Number(saldo.total),
      pagina: actual,
      porPagina: POR_PAGINA_PUNTOS,
    });
  });
  /* ---------- HU-064 / HU-030 / HU-031: puntos, campaña, niveles y ranking ---------- */
  const resumenPuntos = async (user) => {
    const s = await saldo(user.id);
    const insignias = await db.query(
      `SELECT i.id,i.nombre,i.descripcion,i.icono,x.fecha FROM "InsigniaUsuario" x JOIN "Insignia" i ON i.id=x."insigniaId"
       WHERE x."usuarioId"=$1 ORDER BY x.fecha DESC`,
      [user.id],
    );
    return { ...s, insignias };
  };
  route('get', '/puntos/resumen', async (req, res) => {
    const user = await current(req, 'puntos');
    res.json(await resumenPuntos(user));
  });
  route('get', '/niveles', async (req, res) => {
    await current(req);
    res.json(await niveles());
  });
  route('put', '/niveles', async (req, res) => {
    const user = await admin(req, 'configuracion');
    const escala = EscalaNiveles.validar(req.body.niveles);
    await db.transaction(async (client) => {
      const anterior = await niveles(client);
      await db.query('DELETE FROM "Nivel"', [], client);
      for (const n of escala)
        await db.query('INSERT INTO "Nivel" (nombre,umbral,orden) VALUES ($1,$2,$3)', [n.nombre, n.umbral, n.orden], client);
      await log(req, user, 'Niveles actualizados', escala.length + ' niveles', client, {
        datos: { anterior: anterior.map(({ nombre, umbral }) => ({ nombre, umbral })), nuevo: escala },
      });
    });
    res.json(await niveles());
  });
  route('get', '/ranking', async (req, res) => {
    const user = await current(req, 'puntos');
    const t = await temporadas.vigente();
    const escala = await niveles();
    const filas = await db.query(
      `SELECT u.id,u.nombre,SUM(m.cantidad) AS puntos FROM "MovimientoPuntos" m JOIN "Usuario" u ON u.id=m."usuarioId"
       WHERE m."temporadaId"=$1 AND m.cantidad>0 AND u.activo AND u."perfilPublico"
       GROUP BY u.id,u.nombre ORDER BY puntos DESC, u.id LIMIT 10`,
      [t.id],
    );
    const lista = [];
    for (const [i, f] of filas.entries()) {
      const [h] = await db.query('SELECT COALESCE(SUM(cantidad) FILTER (WHERE cantidad>0),0) AS a FROM "MovimientoPuntos" WHERE "usuarioId"=$1', [f.id]);
      lista.push({ posicion: i + 1, nombre: nombreDePila(f.nombre), puntos: Number(f.puntos), nivel: EscalaNiveles.nivelDe(escala, Number(h.a)).actual?.nombre ?? '', yo: f.id === user.id });
    }
    res.json({ temporada: t.nombre, items: lista, perfilPublico: Boolean(user.perfilPublico) });
  });
  route('get', '/temporadas', async (req, res) => {
    await admin(req, 'campanias');
    await temporadas.vigente();
    res.json(
      await db.query(
        `SELECT t.*, (SELECT COALESCE(SUM(cantidad) FILTER (WHERE cantidad>0),0) FROM "MovimientoPuntos" m WHERE m."temporadaId"=t.id) AS otorgados
         FROM "TemporadaPuntos" t ORDER BY t.inicio DESC`,
      ),
    );
  });

  /* ---------- HU-060: ajuste manual (RF-15) ---------- */
  route('post', '/usuarios/:id/ajuste-puntos', async (req, res) => {
    const user = await admin(req, 'usuarios');
    const id = idDe(req.params.id, 'No se encontró el usuario.');
    const resultado = await db.transaction(async (client) => {
      const [destino] = await db.query('SELECT id,nombre FROM "Usuario" WHERE id=$1 FOR UPDATE', [id], client);
      if (!destino) fail('No se encontró el usuario.', 404);
      const actual = await saldo(id, client);
      const ajuste = AjustePuntos.validar({ cantidad: req.body.cantidad, motivo: req.body.motivo, saldo: actual.disponible });
      const fecha = now();
      await db.query(
        `INSERT INTO "MovimientoPuntos" (clave,"usuarioId",actividad,cantidad,fecha,detalle,"temporadaId") VALUES ($1,$2,'AJUSTE',$3,$4,$5,$6)`,
        ['ajuste:' + fecha + ':' + id + ':' + randomInt(1e9), id, ajuste.cantidad, fecha, 'Ajuste administrativo: ' + ajuste.motivo, actual.temporada.id],
        client,
      );
      await log(req, user, 'Ajuste de puntos', destino.nombre + ': ' + (ajuste.cantidad > 0 ? '+' : '') + ajuste.cantidad, client, {
        objetivoId: id,
        datos: { cantidad: ajuste.cantidad, motivo: ajuste.motivo, anterior: actual.disponible, nuevo: actual.disponible + ajuste.cantidad },
      });
      await notify(id, 'Ajuste de puntos', (ajuste.cantidad > 0 ? 'Se sumaron ' : 'Se restaron ') + Math.abs(ajuste.cantidad) + ' puntos: ' + ajuste.motivo, client);
      if (ajuste.cantidad > 0) await recalcular(id, actual.nivel.actual, client, false);
      return { anterior: actual.disponible, nuevo: actual.disponible + ajuste.cantidad };
    });
    res.json(resultado);
  });
}
