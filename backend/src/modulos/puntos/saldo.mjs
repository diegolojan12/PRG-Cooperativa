/** Saldo, nivel y motor de puntos: otros módulos acreditan con `acreditar` dentro de su transacción. */
import { DIA_MS, finDelDia, hoyEcuador, inicioDelDia } from '../../comun/dominio/calendario.mjs';
import { now } from '../../comun/entrada.mjs';
import { EscalaNiveles, TemporadaPuntos } from './dominio/gamificacion.mjs';

export function crearSaldo({ db, acreditacion, notify, temporadas }) {
  /* ---------- Saldo, nivel y motor de puntos ---------- */
  async function niveles(client) {
    return db.query('SELECT id,nombre,umbral,orden FROM "Nivel" ORDER BY umbral', [], client);
  }
  async function saldo(usuarioId, client) {
    const t = await temporadas.vigente(client);
    const [fila] = await db.query(
      `SELECT COALESCE(SUM(cantidad) FILTER (WHERE "temporadaId"=$2),0) AS disponible,
              COALESCE(SUM(cantidad) FILTER (WHERE cantidad>0),0) AS acumulado
       FROM "MovimientoPuntos" WHERE "usuarioId"=$1`,
      [usuarioId, t.id],
      client,
    );
    const disponible = Number(fila.disponible);
    const acumulado = Number(fila.acumulado);
    const nivel = EscalaNiveles.nivelDe(await niveles(client), acumulado);
    const hoy = hoyEcuador();
    return {
      disponible,
      acumulado,
      nivel,
      temporada: {
        id: t.id, nombre: t.nombre, inicio: t.inicio, fin: t.fin,
        diasRestantes: TemporadaPuntos.diasRestantes(t.fin, hoy),
        ultimoDia: new Date(Date.parse(t.fin + 'T00:00:00Z') - DIA_MS).toISOString().slice(0, 10),
      },
    };
  }
  /** Cuántas veces hizo el usuario cada actividad (desde y hasta, opcionales). */
  async function conteo(usuarioId, actividad, desde, hasta, client) {
    const [fila] = await db.query(
      // Un «referido exitoso» cuenta solo para quien invitó: la persona invitada recibe
      // puntos de bienvenida, pero no trajo a nadie.
      `SELECT COUNT(*) AS n FROM "MovimientoPuntos" m WHERE "usuarioId"=$1 AND actividad=$2
       AND ($3::text IS NULL OR fecha >= $3) AND ($4::text IS NULL OR fecha <= $4)
       AND (actividad <> 'REFERIDO' OR EXISTS (SELECT 1 FROM "Referido" r WHERE r.id=m."referidoId" AND r."socioId"=m."usuarioId"))`,
      [usuarioId, actividad, desde ?? null, hasta ?? null],
      client,
    );
    return Number(fila.n);
  }
  async function evaluarInsignias(usuarioId, client) {
    const pendientes = await db.query(
      `SELECT * FROM "Insignia" i WHERE activa AND NOT EXISTS
       (SELECT 1 FROM "InsigniaUsuario" x WHERE x."insigniaId"=i.id AND x."usuarioId"=$1)`,
      [usuarioId],
      client,
    );
    for (const i of pendientes) {
      if ((await conteo(usuarioId, i.tipoLogro, null, null, client)) < i.meta) continue;
      const [nueva] = await db.query(
        'INSERT INTO "InsigniaUsuario" ("insigniaId","usuarioId",fecha) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING fecha',
        [i.id, usuarioId, now()],
        client,
      );
      if (nueva) await notify(usuarioId, 'Nueva insignia: ' + i.nombre, i.descripcion || 'Ganaste una insignia por tu participación.', client, 'insignia:' + i.id + ':' + usuarioId);
    }
  }
  async function evaluarRetos(usuarioId, client) {
    const hoy = hoyEcuador();
    const retos = await db.query(
      `SELECT * FROM "Reto" r WHERE estado='ACTIVO' AND inicio<=$2 AND fin>=$2 AND NOT EXISTS
       (SELECT 1 FROM "RetoCumplido" c WHERE c."retoId"=r.id AND c."usuarioId"=$1)`,
      [usuarioId, hoy],
      client,
    );
    for (const r of retos) {
      if ((await conteo(usuarioId, r.actividad, inicioDelDia(r.inicio), finDelDia(r.fin), client)) < r.meta) continue;
      const [cumplido] = await db.query(
        'INSERT INTO "RetoCumplido" ("retoId","usuarioId",fecha) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING fecha',
        [r.id, usuarioId, now()],
        client,
      );
      // RF-18-4: un único crédito al llegar al 100 %.
      if (cumplido)
        await acreditar('RETO', r.id, usuarioId, client, { importe: r.puntos, detalle: 'Reto cumplido: ' + r.titulo, evaluar: false });
    }
  }
  /**
   * Acredita una actividad confirmada (dentro de su transacción) y recalcula nivel, insignias y retos.
   * La clave del movimiento evita duplicados (RNF-20).
   */
  async function acreditar(actividad, eventoId, usuarioId, client, { importe, detalle, evaluar = true } = {}) {
    const antes = (await saldo(usuarioId, client)).nivel.actual;
    await acreditacion.registrar(
      actividad, eventoId, [usuarioId], now(), client,
      importe === undefined ? new Map() : new Map([[usuarioId, importe]]),
      { detalles: detalle ? new Map([[usuarioId, detalle]]) : new Map() },
    );
    await recalcular(usuarioId, antes, client, evaluar);
  }
  /** Tras sumar puntos: otorga insignias y retos y avisa si subió de nivel (`antes` = nivel previo). */
  async function recalcular(usuarioId, antes, client, evaluar = true) {
    await evaluarInsignias(usuarioId, client);
    if (evaluar) {
      await evaluarRetos(usuarioId, client);
      await evaluarInsignias(usuarioId, client);
    }
    const despues = (await saldo(usuarioId, client)).nivel.actual;
    if (despues && antes && despues.umbral > antes.umbral)
      await notify(usuarioId, '¡Subiste a ' + despues.nombre + '!', 'Tu participación te llevó a un nuevo nivel.', client, 'nivel:' + despues.id + ':' + usuarioId);
  }

  /** Para créditos que registra otro módulo (referidos exitosos): mismos logros que una actividad. */
  async function conLogros(usuarios, client, trabajo) {
    const antes = new Map();
    for (const id of usuarios) antes.set(id, (await saldo(id, client)).nivel.actual);
    await trabajo();
    for (const id of usuarios) await recalcular(id, antes.get(id), client);
  }

  return { niveles, saldo, conteo, evaluarRetos, acreditar, recalcular, conLogros };
}
