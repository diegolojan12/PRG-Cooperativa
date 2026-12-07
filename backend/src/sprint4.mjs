/**
 * Sprint 4 · Rutas y servicios: campañas de premios, niveles, ajustes, insignias, retos, trivia,
 * capacitaciones, talleres, encuestas, inicio del socio, asesor comercial y marcas aliadas.
 * Especificaciones: specs/sprint-4/.
 */
import express from 'express';
import { randomInt } from 'node:crypto';
import QRCode from 'qrcode';
import { AjustePuntos, ACTIVIDADES_RETO, EscalaNiveles, ICONOS_INSIGNIA, Insignia, Reto, TemporadaPuntos, TIPOS_LOGRO } from './dominio/gamificacion.mjs';
import {
  ARCHIVO_MAX_BYTES, Capacitacion, Certificado, DIFICULTADES, Evaluacion, PartidaTrivia, PREGUNTAS_ENCUESTA,
  PreguntaTrivia, Taller, TEMAS, TIPOS_ARCHIVO, TIPOS_MATERIAL, TIPOS_PREGUNTA, Valoracion,
} from './dominio/aprendizaje.mjs';
import { CANALES, ESTADOS_SOLICITUD, HORARIOS, PRODUCTOS_INICIALES, SolicitudContacto } from './dominio/oportunidades.mjs';
import { hoyEcuador } from './dominio/validacion.mjs';
import { crearAlmacenamiento } from './infraestructura/almacenamiento.mjs';
import { CONVENIOS_INICIALES, INSIGNIAS_INICIALES, NIVELES_INICIALES, PREGUNTAS_TRIVIA_INICIALES } from './dominio/contenido-inicial.mjs';

const HORA_MS = 3_600_000;
const DIA_MS = 24 * HORA_MS;
const inicioDia = (fecha) => new Date(fecha + 'T00:00:00-05:00').toISOString();
const finDia = (fecha) => new Date(fecha + 'T23:59:59.999-05:00').toISOString();
const json = (valor, porDefecto = []) => {
  try {
    return JSON.parse(valor ?? '');
  } catch {
    return porDefecto;
  }
};
const idDe = (valor, fail, mensaje = 'No se encontró el registro.') => {
  const id = Number.parseInt(valor, 10);
  if (!Number.isSafeInteger(id) || id < 1 || String(id) !== String(valor)) fail(mensaje, 404);
  return id;
};
const nombreDePila = (nombre) => String(nombre ?? '').trim().split(/\s+/)[0] || 'Socio';
const barajar = (lista) => {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
};

/** HU-064: resuelve (y abre o cierra) la campaña de premios vigente. */
export class Temporadas {
  constructor(db, auditar = async () => {}) {
    this.db = db;
    this.auditar = auditar;
  }
  async meses(client) {
    const [fila] = await this.db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['temporadaMeses'], client);
    const n = Number(fila?.valor);
    return Number.isInteger(n) && n >= 1 && n <= 12 ? n : TemporadaPuntos.MESES_DEFECTO;
  }
  async abrir(inicio, client) {
    const p = TemporadaPuntos.periodo(inicio, await this.meses(client));
    await this.db.query(
      `INSERT INTO "TemporadaPuntos" (nombre,inicio,fin,estado) VALUES ($1,$2,$3,'ABIERTA')
       ON CONFLICT (estado) WHERE estado='ABIERTA' DO NOTHING`,
      [p.nombre, p.inicio, p.fin],
      client,
    );
  }
  async vigente(client, ahora = new Date()) {
    const hoy = hoyEcuador(ahora);
    const abierta = async () => (await this.db.query(`SELECT * FROM "TemporadaPuntos" WHERE estado='ABIERTA'`, [], client))[0];
    let t = await abierta();
    if (!t) {
      await this.abrir(hoy, client);
      t = await abierta();
      // Los puntos ganados antes de existir las campañas pertenecen a la primera.
      await this.db.query('UPDATE "MovimientoPuntos" SET "temporadaId"=$1 WHERE "temporadaId" IS NULL', [t.id], client);
    }
    for (let vueltas = 0; t.fin <= hoy && vueltas < 24; vueltas++) {
      const [cerrada] = await this.db.query(
        `UPDATE "TemporadaPuntos" SET estado='CERRADA',"cerradaEn"=$2 WHERE id=$1 AND estado='ABIERTA' RETURNING id,nombre`,
        [t.id, ahora.toISOString()],
        client,
      );
      if (cerrada) {
        await this.auditar('Temporada cerrada', cerrada.nombre + ': los puntos canjeables vuelven a 0', client, { objetivoId: cerrada.id });
        await this.abrir(t.fin, client);
      }
      t = await abierta();
      if (cerrada) await this.auditar('Temporada abierta', t.nombre, client, { objetivoId: t.id });
    }
    return t;
  }
}

export function crearSprint4({ db, route, current, admin, log, auditar, notify, acreditacion, text, fail, pagina, now, publicUser, temporadas = new Temporadas(db, auditar) }) {
  const almacenamiento = crearAlmacenamiento();
  const ajustes = async (claves, client) =>
    Object.fromEntries(
      (await db.query('SELECT clave,valor FROM "Configuracion" WHERE clave = ANY($1)', [claves], client)).map((x) => [x.clave, x.valor]),
    );

  /* ---------- Acceso: quien administra contenido vs. quien participa ---------- */
  const esGestion = (user) => user.rolInfo?.interfaz === 'ADMINISTRACION';
  async function gestor(req, modulo) {
    const user = await current(req, modulo);
    if (!esGestion(user)) fail('Esta acción es para el equipo que administra el contenido.', 403);
    return user;
  }
  async function participante(req, modulo) {
    const user = await current(req, modulo);
    if (esGestion(user)) fail('Esta sección es para los socios.', 403);
    return user;
  }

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
      if ((await conteo(usuarioId, r.actividad, inicioDia(r.inicio), finDia(r.fin), client)) < r.meta) continue;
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

  /* ---------- Contenido de partida (idempotente) ---------- */
  async function sembrar() {
    if (!(await db.query('SELECT 1 FROM "Nivel" LIMIT 1')).length)
      for (const n of NIVELES_INICIALES)
        await db.query('INSERT INTO "Nivel" (nombre,umbral,orden) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [n.nombre, n.umbral, n.orden]);
    if (!(await db.query('SELECT 1 FROM "Insignia" LIMIT 1')).length)
      for (const i of INSIGNIAS_INICIALES)
        await db.query('INSERT INTO "Insignia" (nombre,descripcion,icono,"tipoLogro",meta,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6)', [
          i.nombre, i.descripcion, i.icono, i.tipoLogro, i.meta, now(),
        ]);
    if (!(await db.query('SELECT 1 FROM "PreguntaTrivia" LIMIT 1')).length)
      for (const p of PREGUNTAS_TRIVIA_INICIALES)
        await db.query(
          'INSERT INTO "PreguntaTrivia" (enunciado,opciones,correcta,explicacion,tema,dificultad,"creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$7)',
          [p.enunciado, JSON.stringify(p.opciones), p.correcta, p.explicacion, p.tema, p.dificultad, now()],
        );
    let orden = 0;
    for (const p of PRODUCTOS_INICIALES)
      await db.query(
        'INSERT INTO "ProductoCooperativa" (clave,nombre,tipo,icono,resumen,condiciones,orden) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (clave) DO NOTHING',
        [p.clave, p.nombre, p.tipo, p.icono, p.resumen, p.condiciones, (orden += 10)],
      );
    orden = 0;
    for (const c of CONVENIOS_INICIALES)
      await db.query(
        'INSERT INTO "Convenio" (marca,logo,fondo,categoria,beneficio,ciudad,vigente,orden) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (marca) DO NOTHING',
        [c.nombre, c.logo ?? null, c.fondo ?? null, c.categoria, c.beneficio, c.ciudad, c.vigente, (orden += 10)],
      );
    await temporadas.vigente();
  }

  /* ---------- Tareas horarias (RF-40) ---------- */
  async function procesarHorario(ahora = new Date()) {
    const resultado = { avisosTemporada: 0, recordatoriosTaller: 0, recordatoriosReto: 0, retosFinalizados: 0 };
    const t = await temporadas.vigente(undefined, ahora);
    const hoy = hoyEcuador(ahora);
    const dias = TemporadaPuntos.diasRestantes(t.fin, hoy);
    // HU-064 CA-04: aviso único 7 días antes del cierre a quien tiene saldo.
    if (dias <= TemporadaPuntos.AVISO_DIAS) {
      const conSaldo = await db.query(
        'SELECT "usuarioId", SUM(cantidad) AS saldo FROM "MovimientoPuntos" WHERE "temporadaId"=$1 GROUP BY "usuarioId" HAVING SUM(cantidad)>0',
        [t.id],
      );
      const ultimo = new Date(Date.parse(t.fin + 'T00:00:00Z') - DIA_MS).toISOString().slice(0, 10);
      for (const u of conSaldo) {
        const r = await db.query(
          'INSERT INTO "Notificacion" ("usuarioId",titulo,mensaje,fecha,clave) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (clave) DO NOTHING RETURNING id',
          [u.usuarioId, 'Tus puntos vencen el ' + ultimo, 'Tienes ' + u.saldo + ' puntos de la ' + t.nombre + '. Al cerrar la campaña tu saldo canjeable vuelve a 0; tu nivel se mantiene.', ahora.toISOString(), 'temporada-aviso:' + t.id + ':' + u.usuarioId],
        );
        resultado.avisosTemporada += r.length;
      }
    }
    // RF-40-1: recordatorio de taller entre 24 y 25 h antes.
    const talleres = await db.query(
      `SELECT * FROM "Taller" WHERE estado='PUBLICADO' AND fecha > $1 AND fecha <= $2`,
      [new Date(+ahora + 24 * HORA_MS).toISOString(), new Date(+ahora + 25 * HORA_MS).toISOString()],
    );
    for (const tl of talleres) {
      const inscritos = await db.query(`SELECT "usuarioId" FROM "InscripcionTaller" WHERE "tallerId"=$1 AND estado='INSCRITO'`, [tl.id]);
      for (const { usuarioId } of inscritos) {
        const r = await db.query(
          'INSERT INTO "Notificacion" ("usuarioId",titulo,mensaje,fecha,clave) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (clave) DO NOTHING RETURNING id',
          [usuarioId, 'Mañana es tu taller', tl.titulo + ' · ' + tl.lugar, ahora.toISOString(), 'taller-recordatorio:' + tl.id + ':' + usuarioId],
        );
        resultado.recordatoriosTaller += r.length;
      }
    }
    // RF-40-2: recordatorio de reto entre 72 y 73 h antes del cierre si el avance es mayor a 0.
    const retos = await db.query(`SELECT * FROM "Reto" WHERE estado='ACTIVO'`);
    for (const r of retos) {
      const cierre = Date.parse(finDia(r.fin));
      const faltan = cierre - ahora;
      if (faltan > 72 * HORA_MS && faltan <= 73 * HORA_MS) {
        const activos = await db.query(
          `SELECT "usuarioId", COUNT(*) AS n FROM "MovimientoPuntos" m WHERE actividad=$1 AND fecha>=$2 AND fecha<=$3
           AND (actividad <> 'REFERIDO' OR EXISTS (SELECT 1 FROM "Referido" rf WHERE rf.id=m."referidoId" AND rf."socioId"=m."usuarioId"))
           AND NOT EXISTS (SELECT 1 FROM "RetoCumplido" c WHERE c."retoId"=$4 AND c."usuarioId"=m."usuarioId") GROUP BY "usuarioId"`,
          [r.actividad, inicioDia(r.inicio), finDia(r.fin), r.id],
        );
        for (const a of activos) {
          const x = await db.query(
            'INSERT INTO "Notificacion" ("usuarioId",titulo,mensaje,fecha,clave) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (clave) DO NOTHING RETURNING id',
            [a.usuarioId, 'Te faltan 3 días: ' + r.titulo, 'Llevas ' + Reto.avance(a.n, r.meta) + ' %. ¡Termina el reto y gana ' + r.puntos + ' puntos!', ahora.toISOString(), 'reto-recordatorio:' + r.id + ':' + a.usuarioId],
          );
          resultado.recordatoriosReto += x.length;
        }
      }
      if (r.fin < hoy) {
        await db.query(`UPDATE "Reto" SET estado='FINALIZADO' WHERE id=$1`, [r.id]);
        await auditar('Reto finalizado', r.titulo + ': terminó por fecha', undefined, { objetivoId: r.id });
        resultado.retosFinalizados++;
      }
    }
    return resultado;
  }

  /* =================== Rutas =================== */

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
    const id = idDe(req.params.id, fail, 'No se encontró el usuario.');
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

  /* ---------- HU-033 / HU-034: insignias (RF-17) ---------- */
  route('get', '/insignias', async (req, res) => {
    await admin(req, 'configuracion');
    res.json({
      items: await db.query(
        `SELECT i.*, (SELECT COUNT(*) FROM "InsigniaUsuario" x WHERE x."insigniaId"=i.id) AS otorgadas FROM "Insignia" i ORDER BY i.id`,
      ),
      tipos: TIPOS_LOGRO,
      iconos: ICONOS_INSIGNIA,
    });
  });
  route('post', '/insignias', async (req, res) => {
    const user = await admin(req, 'configuracion');
    const i = Insignia.validar(req.body);
    const [creada] = await db.query(
      'INSERT INTO "Insignia" (nombre,descripcion,icono,"tipoLogro",meta,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6) RETURNING *',
      [i.nombre, i.descripcion, i.icono, i.tipoLogro, i.meta, now()],
    );
    await log(req, user, 'Insignia creada', i.nombre, undefined, { objetivoId: creada.id });
    res.status(201).json(creada);
  });
  route('patch', '/insignias/:id', async (req, res) => {
    const user = await admin(req, 'configuracion');
    const id = idDe(req.params.id, fail, 'No se encontró la insignia.');
    if (typeof req.body.activa !== 'boolean') fail('Indica si la insignia queda activa.');
    const [fila] = await db.query('UPDATE "Insignia" SET activa=$2 WHERE id=$1 RETURNING *', [id, req.body.activa]);
    if (!fila) fail('No se encontró la insignia.', 404);
    await log(req, user, req.body.activa ? 'Insignia activada' : 'Insignia inactivada', fila.nombre, undefined, { objetivoId: id });
    res.json(fila);
  });

  /* ---------- HU-035 / HU-036: retos (RF-18) ---------- */
  route('get', '/retos', async (req, res) => {
    const user = await current(req, 'retos');
    if (esGestion(user)) {
      res.json({
        gestion: true,
        actividades: ACTIVIDADES_RETO,
        items: await db.query(
          `SELECT r.*, (SELECT COUNT(*) FROM "RetoCumplido" c WHERE c."retoId"=r.id) AS cumplidos FROM "Reto" r ORDER BY r.estado, r.fin DESC`,
        ),
      });
      return;
    }
    await db.transaction((client) => evaluarRetos(user.id, client));
    const hoy = hoyEcuador();
    const retos = await db.query(`SELECT * FROM "Reto" WHERE estado='ACTIVO' AND inicio<=$1 AND fin>=$1 ORDER BY fin`, [hoy]);
    const items = [];
    for (const r of retos) {
      const n = await conteo(user.id, r.actividad, inicioDia(r.inicio), finDia(r.fin));
      const [c] = await db.query('SELECT fecha FROM "RetoCumplido" WHERE "retoId"=$1 AND "usuarioId"=$2', [r.id, user.id]);
      items.push({
        ...r, actividadNombre: ACTIVIDADES_RETO[r.actividad], avance: Reto.avance(n, r.meta), hechos: Math.min(n, r.meta),
        cumplido: Boolean(c), diasRestantes: TemporadaPuntos.diasRestantes(r.fin, hoy) + 1,
      });
    }
    res.json({ gestion: false, items });
  });
  const guardarReto = async (req, user, id) => {
    const r = Reto.validar(req.body);
    if (!id && r.fin < hoyEcuador()) fail('El reto ya terminó en esa fecha.', 400, { fin: 'Elige una fecha futura.' });
    const [fila] = id
      ? await db.query(
        `UPDATE "Reto" SET titulo=$2,descripcion=$3,actividad=$4,meta=$5,puntos=$6,inicio=$7,fin=$8 WHERE id=$1 AND estado='ACTIVO' RETURNING *`,
        [id, r.titulo, r.descripcion, r.actividad, r.meta, r.puntos, r.inicio, r.fin],
      )
      : await db.query(
        'INSERT INTO "Reto" (titulo,descripcion,actividad,meta,puntos,inicio,fin,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
        [r.titulo, r.descripcion, r.actividad, r.meta, r.puntos, r.inicio, r.fin, now()],
      );
    if (!fila) fail('No se encontró el reto activo.', 404);
    await log(req, user, id ? 'Reto editado' : 'Reto creado', r.titulo, undefined, { objetivoId: fila.id });
    return fila;
  };
  route('post', '/retos', async (req, res) => {
    const user = await gestor(req, 'retos');
    res.status(201).json(await guardarReto(req, user));
  });
  route('put', '/retos/:id', async (req, res) => {
    const user = await gestor(req, 'retos');
    res.json(await guardarReto(req, user, idDe(req.params.id, fail)));
  });
  route('patch', '/retos/:id/finalizar', async (req, res) => {
    const user = await gestor(req, 'retos');
    const [fila] = await db.query(`UPDATE "Reto" SET estado='FINALIZADO' WHERE id=$1 AND estado='ACTIVO' RETURNING *`, [idDe(req.params.id, fail)]);
    if (!fila) fail('No se encontró el reto activo.', 404);
    await log(req, user, 'Reto finalizado', fila.titulo, undefined, { objetivoId: fila.id });
    res.json(fila);
  });

  /* ---------- HU-037 / HU-038: trivia (RF-19, RF-20) ---------- */
  const pregunta = (p) => ({ ...p, opciones: json(p.opciones) });
  route('get', '/trivia/preguntas', async (req, res) => {
    await gestor(req, 'juegos');
    const tema = TEMAS.includes(req.query.tema) ? req.query.tema : null;
    const dificultad = DIFICULTADES.includes(req.query.dificultad) ? req.query.dificultad : null;
    const filas = await db.query(
      `SELECT * FROM "PreguntaTrivia" WHERE ($1::text IS NULL OR tema=$1) AND ($2::text IS NULL OR dificultad=$2) ORDER BY activa DESC, id DESC`,
      [tema, dificultad],
    );
    res.json({ items: filas.map(pregunta), temas: TEMAS, dificultades: DIFICULTADES, activas: filas.filter((f) => f.activa).length });
  });
  const guardarPregunta = async (req, user, id) => {
    const p = PreguntaTrivia.validar(req.body);
    const valores = [p.enunciado, JSON.stringify(p.opciones), p.correcta, p.explicacion, p.tema, p.dificultad, now()];
    const [fila] = id
      ? await db.query(
        'UPDATE "PreguntaTrivia" SET enunciado=$2,opciones=$3,correcta=$4,explicacion=$5,tema=$6,dificultad=$7,"actualizadoEn"=$8 WHERE id=$1 RETURNING *',
        [id, ...valores],
      )
      : await db.query(
        'INSERT INTO "PreguntaTrivia" (enunciado,opciones,correcta,explicacion,tema,dificultad,"creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$7) RETURNING *',
        valores,
      );
    if (!fila) fail('No se encontró la pregunta.', 404);
    await log(req, user, id ? 'Pregunta editada' : 'Pregunta creada', p.enunciado.slice(0, 80), undefined, { objetivoId: fila.id });
    return pregunta(fila);
  };
  route('post', '/trivia/preguntas', async (req, res) => res.status(201).json(await guardarPregunta(req, await gestor(req, 'juegos'))));
  route('put', '/trivia/preguntas/:id', async (req, res) => res.json(await guardarPregunta(req, await gestor(req, 'juegos'), idDe(req.params.id, fail))));
  route('patch', '/trivia/preguntas/:id/estado', async (req, res) => {
    const user = await gestor(req, 'juegos');
    if (typeof req.body.activa !== 'boolean') fail('Indica si la pregunta queda activa.');
    const [fila] = await db.query('UPDATE "PreguntaTrivia" SET activa=$2,"actualizadoEn"=$3 WHERE id=$1 RETURNING *', [idDe(req.params.id, fail), req.body.activa, now()]);
    if (!fila) fail('No se encontró la pregunta.', 404);
    await log(req, user, req.body.activa ? 'Pregunta activada' : 'Pregunta desactivada', fila.enunciado.slice(0, 80), undefined, { objetivoId: fila.id });
    res.json(pregunta(fila));
  });
  const partidasDelDia = async (usuarioId, ahora = new Date()) =>
    db.query('SELECT inicio FROM "PartidaTrivia" WHERE "usuarioId"=$1 AND inicio>$2 ORDER BY inicio', [usuarioId, new Date(+ahora - DIA_MS).toISOString()]);
  route('get', '/trivia/estado', async (req, res) => {
    const user = await participante(req, 'juegos');
    const hoy = await partidasDelDia(user.id);
    const historial = await db.query(
      'SELECT id,inicio,aciertos,puntos FROM "PartidaTrivia" WHERE "usuarioId"=$1 AND fin IS NOT NULL ORDER BY inicio DESC LIMIT 5',
      [user.id],
    );
    const [{ n }] = await db.query('SELECT COUNT(*) AS n FROM "PreguntaTrivia" WHERE activa');
    const [p] = await db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['puntosTrivia']);
    res.json({
      restantes: Math.max(0, PartidaTrivia.MAX_DIA - hoy.length),
      maximo: PartidaTrivia.MAX_DIA,
      proxima: hoy.length >= PartidaTrivia.MAX_DIA ? new Date(Date.parse(hoy[0].inicio) + DIA_MS).toISOString() : null,
      disponible: Number(n) >= PartidaTrivia.PREGUNTAS,
      preguntas: PartidaTrivia.PREGUNTAS,
      segundos: PartidaTrivia.SEGUNDOS,
      puntosMaximos: Number(p?.valor ?? 0),
      historial,
    });
  });
  route('post', '/trivia/partidas', async (req, res) => {
    const user = await participante(req, 'juegos');
    const partida = await db.transaction(async (client) => {
      await db.query('SELECT id FROM "Usuario" WHERE id=$1 FOR UPDATE', [user.id], client);
      const hoy = await db.query('SELECT inicio FROM "PartidaTrivia" WHERE "usuarioId"=$1 AND inicio>$2 ORDER BY inicio', [user.id, new Date(Date.now() - DIA_MS).toISOString()], client);
      if (hoy.length >= PartidaTrivia.MAX_DIA)
        fail('Ya jugaste ' + PartidaTrivia.MAX_DIA + ' partidas en las últimas 24 horas. Podrás volver a jugar el ' + new Date(Date.parse(hoy[0].inicio) + DIA_MS).toLocaleString('es-EC', { timeZone: 'America/Guayaquil', dateStyle: 'medium', timeStyle: 'short' }) + '.', 429);
      const activas = await db.query('SELECT id,enunciado,opciones,tema,dificultad FROM "PreguntaTrivia" WHERE activa', [], client);
      if (activas.length < PartidaTrivia.PREGUNTAS) fail('Todavía no hay suficientes preguntas para jugar. Vuelve pronto.', 409);
      const elegidas = barajar(activas).slice(0, PartidaTrivia.PREGUNTAS);
      const inicio = now();
      const [fila] = await db.query(
        'INSERT INTO "PartidaTrivia" ("usuarioId",preguntas,inicio) VALUES ($1,$2,$3) RETURNING id',
        [user.id, JSON.stringify(elegidas.map((p) => p.id)), inicio],
        client,
      );
      return { id: fila.id, inicio, preguntas: elegidas.map((p) => ({ id: p.id, enunciado: p.enunciado, opciones: json(p.opciones), tema: p.tema, dificultad: p.dificultad })) };
    });
    res.status(201).json({ ...partida, segundos: PartidaTrivia.SEGUNDOS });
  });
  const cargarPartida = async (req, user, client) => {
    const [p] = await db.query('SELECT * FROM "PartidaTrivia" WHERE id=$1 AND "usuarioId"=$2 FOR UPDATE', [idDe(req.params.id, fail, 'No se encontró la partida.'), user.id], client);
    if (!p) fail('No se encontró la partida.', 404);
    if (p.fin) fail('La partida ya terminó.', 409);
    return { ...p, preguntas: json(p.preguntas), respuestas: json(p.respuestas) };
  };
  route('post', '/trivia/partidas/:id/respuestas', async (req, res) => {
    const user = await participante(req, 'juegos');
    const resultado = await db.transaction(async (client) => {
      const p = await cargarPartida(req, user, client);
      const indice = p.respuestas.length;
      if (req.body.indice !== indice) fail('Responde las preguntas en orden.', 409);
      if (indice >= p.preguntas.length) fail('Ya respondiste todas las preguntas.', 409);
      const entregada = Date.parse(indice ? p.respuestas[indice - 1].en : p.inicio);
      const ahora = Date.now();
      const [q] = await db.query('SELECT correcta,explicacion FROM "PreguntaTrivia" WHERE id=$1', [p.preguntas[indice]], client);
      const opcion = Number.isInteger(req.body.opcion) ? req.body.opcion : null;
      const aTiempo = PartidaTrivia.aTiempo(entregada, ahora);
      const correcta = aTiempo && opcion === q.correcta;
      p.respuestas.push({ opcion, correcta, aTiempo, en: new Date(ahora).toISOString() });
      await db.query('UPDATE "PartidaTrivia" SET respuestas=$2 WHERE id=$1', [p.id, JSON.stringify(p.respuestas)], client);
      return { correcta, aTiempo, respuesta: q.correcta, explicacion: q.explicacion, restantes: p.preguntas.length - p.respuestas.length };
    });
    res.json(resultado);
  });
  route('post', '/trivia/partidas/:id/fin', async (req, res) => {
    const user = await participante(req, 'juegos');
    const resultado = await db.transaction(async (client) => {
      const p = await cargarPartida(req, user, client);
      const aciertos = p.respuestas.filter((r) => r.correcta).length;
      const { puntosTrivia } = await ajustes(['puntosTrivia'], client);
      const puntos = PartidaTrivia.puntos(aciertos, p.preguntas.length, puntosTrivia);
      await db.query('UPDATE "PartidaTrivia" SET fin=$2,aciertos=$3,puntos=$4 WHERE id=$1', [p.id, now(), aciertos, puntos], client);
      await acreditar('TRIVIA', p.id, user.id, client, { importe: puntos, detalle: 'Trivia: ' + aciertos + ' de ' + p.preguntas.length + ' aciertos' });
      return { aciertos, total: p.preguntas.length, puntos };
    });
    res.json(resultado);
  });

  /* ---------- Archivos (RF-21-1): almacenamiento intercambiable ---------- */
  route(
    'post',
    '/archivos',
    async (req, res) => {
      const user = await gestor(req, 'aprende');
      const tipo = String(req.headers['content-type'] ?? '').split(';')[0].trim();
      if (!Object.hasOwn(TIPOS_ARCHIVO, tipo)) fail('Formato no admitido. Usa PDF, MP4, WEBM, PNG o JPG.', 415);
      const datos = req.body;
      if (!Buffer.isBuffer(datos) || !datos.length) fail('El archivo está vacío.');
      if (datos.length > ARCHIVO_MAX_BYTES) fail('El archivo supera 50 MB.', 413);
      let nombre = 'archivo.' + TIPOS_ARCHIVO[tipo];
      try {
        nombre = text(decodeURIComponent(String(req.headers['x-nombre-archivo'] ?? nombre)), 150, 'nombre') || nombre;
      } catch {
        /* nombre por defecto */
      }
      const clave = await almacenamiento.guardar(datos, TIPOS_ARCHIVO[tipo]);
      const [fila] = await db.query(
        'INSERT INTO "Archivo" (nombre,tipo,tamano,clave,"creadoPor","creadoEn") VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,nombre,tipo,tamano',
        [nombre, tipo, datos.length, clave, user.id, now()],
      );
      await log(req, user, 'Archivo subido', nombre, undefined, { objetivoId: fila.id, datos: { tamano: datos.length } });
      res.status(201).json(fila);
    },
    express.raw({ type: () => true, limit: ARCHIVO_MAX_BYTES + 1 }),
  );
  route('get', '/archivos/:id', async (req, res) => {
    await current(req);
    const [a] = await db.query('SELECT * FROM "Archivo" WHERE id=$1', [idDe(req.params.id, fail, 'No se encontró el archivo.')]);
    if (!a) fail('No se encontró el archivo.', 404);
    res.set('Content-Type', a.tipo);
    res.set('Content-Disposition', 'inline; filename="' + encodeURIComponent(a.nombre) + '"');
    res.set('Cache-Control', 'private, max-age=3600');
    res.send(await almacenamiento.leer(a.clave));
  });

  /* ---------- HU-039 / HU-040: capacitaciones por módulos (RF-21, RF-22) ---------- */
  const conPreguntas = (p) => ({ ...p, opciones: json(p.opciones), correctas: json(p.correctas) });
  const cargarCapacitacion = async (id, client) => {
    const [c] = await db.query('SELECT * FROM "Capacitacion" WHERE id=$1', [id], client);
    if (!c) fail('No se encontró la capacitación.', 404);
    const modulos = await db.query('SELECT * FROM "ModuloCapacitacion" WHERE "capacitacionId"=$1 ORDER BY orden, id', [id], client);
    const materiales = await db.query(
      `SELECT m.*, a.nombre AS "archivoNombre", a.tipo AS "archivoTipo" FROM "MaterialCapacitacion" m
       LEFT JOIN "Archivo" a ON a.id=m."archivoId" WHERE "capacitacionId"=$1 ORDER BY orden, m.id`,
      [id],
      client,
    );
    const preguntas = (await db.query('SELECT * FROM "PreguntaCapacitacion" WHERE "capacitacionId"=$1 ORDER BY orden, id', [id], client)).map(conPreguntas);
    return {
      ...c,
      aprendizajes: json(c.aprendizajes),
      requisitos: json(c.requisitos),
      modulos: modulos.map((m) => ({
        ...m,
        lecciones: materiales.filter((x) => x.moduloId === m.id),
        preguntas: preguntas.filter((p) => p.moduloId === m.id),
      })),
      final: preguntas.filter((p) => !p.moduloId),
      materiales,
      preguntas,
    };
  };
  const calificables = (lista) => lista.filter((p) => p.tipo !== 'ABIERTA').length;
  const faltantes = (c) =>
    Capacitacion.faltantesParaPublicar(
      c.modulos.map((m) => ({ titulo: m.titulo, lecciones: m.lecciones.length, preguntas: calificables(m.preguntas) })),
      calificables(c.final),
    );
  /** HU-061: promedio de estrellas de una actividad (media de las 3 preguntas de cada respuesta). */
  const valoracionDe = async (actividad, ids) => {
    const filas = await db.query('SELECT "actividadId",respuestas FROM "Valoracion" WHERE actividad=$1 AND "actividadId" = ANY($2)', [actividad, ids]);
    const mapa = {};
    for (const f of filas) {
      const r = json(f.respuestas);
      const g = (mapa[f.actividadId] ??= { suma: 0, total: 0 });
      g.suma += r.reduce((a, b) => a + b, 0) / (r.length || 1);
      g.total++;
    }
    return (id) => {
      const g = mapa[id];
      return g ? { promedio: Math.round((g.suma / g.total) * 10) / 10, total: g.total } : { promedio: 0, total: 0 };
    };
  };
  const inscripcionDe = async (usuarioId, capacitacionId, client, bloquear = false) => {
    const [i] = await db.query(
      'SELECT * FROM "InscripcionCapacitacion" WHERE "usuarioId"=$1 AND "capacitacionId"=$2' + (bloquear ? ' FOR UPDATE' : ''),
      [usuarioId, capacitacionId],
      client,
    );
    return i ? { ...i, completadas: json(i.completadas), modulosAprobados: json(i.modulosAprobados) } : null;
  };
  /** Avance: lecciones + evaluaciones de módulo + prueba final. */
  const progresoDe = (c, ins, certificado) => {
    const lecciones = c.modulos.reduce((n, m) => n + m.lecciones.length, 0);
    const pasos = lecciones + c.modulos.length + 1;
    if (!ins) return { completadas: [], modulosAprobados: [], finalAprobado: Boolean(certificado), porcentaje: certificado ? 100 : 0 };
    const validas = new Set(c.materiales.map((m) => m.id));
    const hechas = ins.completadas.filter((x) => validas.has(x)).length + ins.modulosAprobados.length + (certificado ? 1 : 0);
    return {
      completadas: ins.completadas,
      modulosAprobados: ins.modulosAprobados,
      finalAprobado: Boolean(certificado),
      porcentaje: certificado ? 100 : Math.min(99, Math.round((hechas / pasos) * 100)),
    };
  };
  const moduloDesbloqueado = (c, ins, moduloId) => {
    const i = c.modulos.findIndex((m) => m.id === moduloId);
    return i === 0 || (i > 0 && ins.modulosAprobados.includes(c.modulos[i - 1].id));
  };
  const sinRespuestas = ({ correctas: _c, explicacion: _e, ...p }) => p;

  route('get', '/capacitaciones', async (req, res) => {
    const user = await current(req, 'aprende');
    const actual = pagina(req.query.pagina);
    const por = Capacitacion.POR_PAGINA;
    if (esGestion(user)) {
      const items = await db.query(
        `SELECT c.*, (SELECT COUNT(*) FROM "ModuloCapacitacion" m WHERE m."capacitacionId"=c.id) AS modulos,
           (SELECT COUNT(*) FROM "MaterialCapacitacion" m WHERE m."capacitacionId"=c.id) AS lecciones,
           (SELECT COUNT(*) FROM "PreguntaCapacitacion" p WHERE p."capacitacionId"=c.id AND p.tipo<>'ABIERTA') AS preguntas,
           (SELECT COUNT(*) FROM "InscripcionCapacitacion" i WHERE i."capacitacionId"=c.id) AS participantes,
           (SELECT COUNT(*) FROM "Certificado" x WHERE x."capacitacionId"=c.id) AS aprobados
         FROM "Capacitacion" c ORDER BY c."actualizadoEn" DESC`,
      );
      res.json({ gestion: true, items, temas: TEMAS, tiposMaterial: TIPOS_MATERIAL, tiposPregunta: TIPOS_PREGUNTA });
      return;
    }
    const [{ total }] = await db.query(`SELECT COUNT(*) AS total FROM "Capacitacion" WHERE estado='PUBLICADA'`);
    const items = await db.query(
      `SELECT c.id,c.titulo,c.descripcion,c.tema,c.nivel,c.portada,c."duracionMin",c."puntajeMinimo",
         (SELECT codigo FROM "Certificado" x WHERE x."capacitacionId"=c.id AND x."usuarioId"=$1) AS certificado,
         EXISTS (SELECT 1 FROM "InscripcionCapacitacion" i WHERE i."capacitacionId"=c.id AND i."usuarioId"=$1) AS inscrito,
         (SELECT COUNT(*) FROM "ModuloCapacitacion" m WHERE m."capacitacionId"=c.id) AS modulos,
         (SELECT COUNT(*) FROM "InscripcionCapacitacion" i WHERE i."capacitacionId"=c.id) AS estudiantes
       FROM "Capacitacion" c WHERE estado='PUBLICADA' ORDER BY c."publicadaEn" DESC, c.id DESC LIMIT ${por} OFFSET ${(actual - 1) * por}`,
      [user.id],
    );
    const valoracion = await valoracionDe('CAPACITACION', items.map((c) => c.id));
    const conProgreso = [];
    for (const c of items) {
      let porcentaje = c.certificado ? 100 : 0;
      if (c.inscrito && !c.certificado) porcentaje = progresoDe(await cargarCapacitacion(c.id), await inscripcionDe(user.id, c.id), null).porcentaje;
      conProgreso.push({ ...c, modulos: Number(c.modulos), estudiantes: Number(c.estudiantes), valoracion: valoracion(c.id), porcentaje });
    }
    const { puntosCapacitacion } = await ajustes(['puntosCapacitacion']);
    res.json({ gestion: false, items: conProgreso, total: Number(total), pagina: actual, porPagina: por, puntos: Number(puntosCapacitacion ?? 0) });
  });

  route('get', '/capacitaciones/:id', async (req, res) => {
    const user = await current(req, 'aprende');
    const c = await cargarCapacitacion(idDe(req.params.id, fail, 'No se encontró la capacitación.'));
    if (esGestion(user)) {
      res.json({ ...c, faltan: faltantes(c) });
      return;
    }
    if (c.estado !== 'PUBLICADA') fail('Esta capacitación no está disponible.', 404);
    const ins = await inscripcionDe(user.id, c.id);
    const [certificado] = await db.query('SELECT codigo,puntaje,fecha FROM "Certificado" WHERE "usuarioId"=$1 AND "capacitacionId"=$2', [user.id, c.id]);
    const [valorada] = await db.query(`SELECT 1 FROM "Valoracion" WHERE actividad='CAPACITACION' AND "actividadId"=$1 AND "usuarioId"=$2`, [c.id, user.id]);
    const [{ n: estudiantes }] = await db.query('SELECT COUNT(*) AS n FROM "InscripcionCapacitacion" WHERE "capacitacionId"=$1', [c.id]);
    const { puntosCapacitacion } = await ajustes(['puntosCapacitacion']);
    const abierto = Boolean(ins);
    // Sin inscripción solo se ve el temario; el contenido y las preguntas, al inscribirse.
    const leccion = (m) =>
      abierto
        ? { id: m.id, tipo: m.tipo, titulo: m.titulo, minutos: m.minutos, url: m.url, archivoId: m.archivoId, archivoNombre: m.archivoNombre, archivoTipo: m.archivoTipo, contenido: m.contenido, transcripcion: m.transcripcion }
        : { id: m.id, tipo: m.tipo, titulo: m.titulo, minutos: m.minutos };
    const preguntas = (lista) => (abierto ? (c.aleatorio ? barajar(lista) : lista).map(sinRespuestas) : []);
    const lecciones = c.materiales;
    res.json({
      id: c.id, titulo: c.titulo, descripcion: c.descripcion, tema: c.tema, nivel: c.nivel, portada: c.portada,
      duracionMin: c.duracionMin, puntajeMinimo: c.puntajeMinimo, aprendizajes: c.aprendizajes, requisitos: c.requisitos,
      mostrarRespuestas: c.mostrarRespuestas,
      valoracion: (await valoracionDe('CAPACITACION', [c.id]))(c.id),
      estudiantes: Number(estudiantes),
      puntos: Number(puntosCapacitacion ?? 0),
      incluye: {
        videos: lecciones.filter((m) => m.tipo === 'VIDEO').length,
        lecturas: lecciones.filter((m) => m.tipo === 'TEXTO').length,
        descargables: lecciones.filter((m) => m.tipo === 'PDF').length,
        enlaces: lecciones.filter((m) => m.tipo === 'ENLACE').length,
        evaluaciones: c.modulos.length,
      },
      modulos: c.modulos.map((m) => ({
        id: m.id, titulo: m.titulo, descripcion: m.descripcion,
        minutos: m.lecciones.reduce((n, x) => n + x.minutos, 0),
        lecciones: m.lecciones.map(leccion),
        numPreguntas: m.preguntas.length,
        preguntas: preguntas(m.preguntas),
      })),
      final: { numPreguntas: c.final.length, preguntas: preguntas(c.final) },
      inscrito: abierto,
      progreso: progresoDe(c, ins, certificado),
      certificado: certificado ?? null,
      valorada: Boolean(valorada),
      encuesta: PREGUNTAS_ENCUESTA,
    });
  });

  route('post', '/capacitaciones/:id/inscripcion', async (req, res) => {
    const user = await participante(req, 'aprende');
    const id = idDe(req.params.id, fail, 'No se encontró la capacitación.');
    const [c] = await db.query(`SELECT titulo FROM "Capacitacion" WHERE id=$1 AND estado='PUBLICADA'`, [id]);
    if (!c) fail('Esta capacitación no está disponible.', 404);
    const [fila] = await db.query(
      'INSERT INTO "InscripcionCapacitacion" ("capacitacionId","usuarioId","creadoEn","actualizadoEn") VALUES ($1,$2,$3,$3) ON CONFLICT DO NOTHING RETURNING "creadoEn"',
      [id, user.id, now()],
    );
    if (fila) await log(req, user, 'Inscripción a capacitación', c.titulo, undefined, { objetivoId: id });
    res.status(fila ? 201 : 200).json({ ok: true });
  });

  route('post', '/capacitaciones/:id/lecciones/:lid/completar', async (req, res) => {
    const user = await participante(req, 'aprende');
    const id = idDe(req.params.id, fail, 'No se encontró la capacitación.');
    const lid = idDe(req.params.lid, fail, 'No se encontró la lección.');
    const progreso = await db.transaction(async (client) => {
      const c = await cargarCapacitacion(id, client);
      const ins = await inscripcionDe(user.id, id, client, true);
      if (!ins) fail('Primero inscríbete en la capacitación.', 409);
      const leccion = c.materiales.find((m) => m.id === lid);
      if (!leccion) fail('No se encontró la lección.', 404);
      if (!moduloDesbloqueado(c, ins, leccion.moduloId)) fail('Aprueba el módulo anterior para continuar.', 409);
      if (!ins.completadas.includes(lid)) ins.completadas.push(lid);
      await db.query('UPDATE "InscripcionCapacitacion" SET completadas=$3,"actualizadoEn"=$4 WHERE "capacitacionId"=$1 AND "usuarioId"=$2', [id, user.id, JSON.stringify(ins.completadas), now()], client);
      const [cert] = await db.query('SELECT 1 FROM "Certificado" WHERE "usuarioId"=$1 AND "capacitacionId"=$2', [user.id, id], client);
      return progresoDe(c, ins, cert);
    });
    res.json(progreso);
  });

  route('post', '/capacitaciones', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const c = Capacitacion.validar(req.body);
    const [fila] = await db.query(
      `INSERT INTO "Capacitacion" (titulo,descripcion,tema,"duracionMin","puntajeMinimo",aleatorio,"mostrarRespuestas",nivel,portada,aprendizajes,requisitos,"creadoPor","creadoEn","actualizadoEn")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13) RETURNING *`,
      [c.titulo, c.descripcion, c.tema, c.duracionMin, c.puntajeMinimo, c.aleatorio, c.mostrarRespuestas, c.nivel, c.portada, JSON.stringify(c.aprendizajes), JSON.stringify(c.requisitos), user.id, now()],
    );
    await log(req, user, 'Capacitación creada', c.titulo, undefined, { objetivoId: fila.id });
    res.status(201).json(fila);
  });
  route('put', '/capacitaciones/:id', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const c = Capacitacion.validar(req.body);
    const [fila] = await db.query(
      `UPDATE "Capacitacion" SET titulo=$2,descripcion=$3,tema=$4,"duracionMin"=$5,"puntajeMinimo"=$6,aleatorio=$7,"mostrarRespuestas"=$8,
         nivel=$9,portada=$10,aprendizajes=$11,requisitos=$12,"actualizadoEn"=$13
       WHERE id=$1 RETURNING *`,
      [idDe(req.params.id, fail), c.titulo, c.descripcion, c.tema, c.duracionMin, c.puntajeMinimo, c.aleatorio, c.mostrarRespuestas, c.nivel, c.portada, JSON.stringify(c.aprendizajes), JSON.stringify(c.requisitos), now()],
    );
    if (!fila) fail('No se encontró la capacitación.', 404);
    await log(req, user, 'Capacitación editada', c.titulo, undefined, { objetivoId: fila.id });
    res.json(fila);
  });
  route('patch', '/capacitaciones/:id/estado', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id, fail);
    const estado = req.body.estado;
    if (!Capacitacion.ESTADOS.includes(estado)) fail('Elige un estado válido.');
    const c = await cargarCapacitacion(id);
    if (estado === 'PUBLICADA') {
      const faltan = faltantes(c);
      if (faltan.length) fail('Para publicar falta ' + faltan.join(', ') + '.', 409);
      // Borrador hecho con IA: el gestor confirma que revisó cada lección y pregunta.
      if (c.generadoIA && req.body.revisado !== true)
        fail('Esta capacitación se generó con IA. Confirma que revisaste su contenido antes de publicarla.', 409, { revisado: 'Confirma la revisión.' });
    }
    const [fila] = await db.query(
      `UPDATE "Capacitacion" SET estado=$2,"actualizadoEn"=$3,"publicadaEn"=CASE WHEN $2='PUBLICADA' THEN COALESCE("publicadaEn",$3) ELSE "publicadaEn" END WHERE id=$1 RETURNING *`,
      [id, estado, now()],
    );
    await log(req, user, { PUBLICADA: 'Capacitación publicada', INACTIVA: 'Capacitación desactivada', BORRADOR: 'Capacitación en borrador' }[estado], c.titulo, undefined, { objetivoId: id });
    res.json(fila);
  });
  const moduloDelCurso = async (id, moduloId, client) => {
    const mid = Number(moduloId);
    if (!Number.isSafeInteger(mid)) return null;
    const [m] = await db.query('SELECT * FROM "ModuloCapacitacion" WHERE id=$1 AND "capacitacionId"=$2', [mid, id], client);
    return m ?? null;
  };
  route('post', '/capacitaciones/:id/modulos', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id, fail);
    const m = Capacitacion.validarModulo(req.body);
    await cargarCapacitacion(id);
    const [fila] = await db.query(
      `INSERT INTO "ModuloCapacitacion" ("capacitacionId",titulo,descripcion,orden)
       VALUES ($1,$2,$3,(SELECT COALESCE(MAX(orden),0)+1 FROM "ModuloCapacitacion" WHERE "capacitacionId"=$1)) RETURNING *`,
      [id, m.titulo, m.descripcion],
    );
    await db.query('UPDATE "Capacitacion" SET "actualizadoEn"=$2 WHERE id=$1', [id, now()]);
    await log(req, user, 'Módulo agregado', m.titulo, undefined, { objetivoId: id });
    res.status(201).json(fila);
  });
  route('put', '/capacitaciones/:id/modulos/:mid', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const m = Capacitacion.validarModulo(req.body);
    const [fila] = await db.query(
      'UPDATE "ModuloCapacitacion" SET titulo=$3,descripcion=$4 WHERE id=$2 AND "capacitacionId"=$1 RETURNING *',
      [idDe(req.params.id, fail), idDe(req.params.mid, fail), m.titulo, m.descripcion],
    );
    if (!fila) fail('No se encontró el módulo.', 404);
    await log(req, user, 'Módulo editado', m.titulo, undefined, { objetivoId: fila.capacitacionId });
    res.json(fila);
  });
  route('delete', '/capacitaciones/:id/modulos/:mid', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const [fila] = await db.query('DELETE FROM "ModuloCapacitacion" WHERE id=$2 AND "capacitacionId"=$1 RETURNING titulo', [idDe(req.params.id, fail), idDe(req.params.mid, fail)]);
    if (!fila) fail('No se encontró el módulo.', 404);
    await log(req, user, 'Módulo eliminado', fila.titulo, undefined, { objetivoId: Number(req.params.id) });
    res.json({ ok: true });
  });
  route('post', '/capacitaciones/:id/materiales', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id, fail);
    const m = Capacitacion.validarMaterial(req.body);
    await cargarCapacitacion(id);
    const modulo = await moduloDelCurso(id, req.body.moduloId);
    if (!modulo) fail('Elige el módulo de la lección.', 400, { moduloId: 'Elige un módulo.' });
    if (m.archivoId && !(await db.query('SELECT 1 FROM "Archivo" WHERE id=$1', [m.archivoId])).length) fail('No se encontró el archivo.', 404);
    const [fila] = await db.query(
      `INSERT INTO "MaterialCapacitacion" ("capacitacionId","moduloId",tipo,titulo,url,"archivoId",contenido,transcripcion,minutos,orden)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,(SELECT COALESCE(MAX(orden),0)+1 FROM "MaterialCapacitacion" WHERE "capacitacionId"=$1)) RETURNING *`,
      [id, modulo.id, m.tipo, m.titulo, m.url, m.archivoId, m.contenido, m.transcripcion, m.minutos],
    );
    await db.query('UPDATE "Capacitacion" SET "actualizadoEn"=$2 WHERE id=$1', [id, now()]);
    await log(req, user, 'Lección agregada', m.titulo, undefined, { objetivoId: id });
    res.status(201).json(fila);
  });
  route('delete', '/capacitaciones/:id/materiales/:mid', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const [fila] = await db.query('DELETE FROM "MaterialCapacitacion" WHERE id=$2 AND "capacitacionId"=$1 RETURNING titulo', [idDe(req.params.id, fail), idDe(req.params.mid, fail)]);
    if (!fila) fail('No se encontró la lección.', 404);
    await log(req, user, 'Lección eliminada', fila.titulo, undefined, { objetivoId: Number(req.params.id) });
    res.json({ ok: true });
  });
  route('post', '/capacitaciones/:id/preguntas', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id, fail);
    const p = Capacitacion.validarPregunta(req.body);
    await cargarCapacitacion(id);
    // Sin módulo, la pregunta va a la prueba final.
    const enModulo = req.body.moduloId !== undefined && req.body.moduloId !== null && req.body.moduloId !== '';
    const modulo = enModulo ? await moduloDelCurso(id, req.body.moduloId) : null;
    if (enModulo && !modulo) fail('No se encontró el módulo.', 404);
    const [fila] = await db.query(
      `INSERT INTO "PreguntaCapacitacion" ("capacitacionId","moduloId",tipo,enunciado,opciones,correctas,tema,explicacion,orden)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,(SELECT COALESCE(MAX(orden),0)+1 FROM "PreguntaCapacitacion" WHERE "capacitacionId"=$1)) RETURNING *`,
      [id, modulo?.id ?? null, p.tipo, p.enunciado, JSON.stringify(p.opciones), JSON.stringify(p.correctas), p.tema, p.explicacion],
    );
    await db.query('UPDATE "Capacitacion" SET "actualizadoEn"=$2 WHERE id=$1', [id, now()]);
    await log(req, user, 'Pregunta de evaluación agregada', p.enunciado.slice(0, 80), undefined, { objetivoId: id });
    res.status(201).json({ ...fila, opciones: p.opciones, correctas: p.correctas });
  });
  route('delete', '/capacitaciones/:id/preguntas/:pid', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const [fila] = await db.query('DELETE FROM "PreguntaCapacitacion" WHERE id=$2 AND "capacitacionId"=$1 RETURNING enunciado', [idDe(req.params.id, fail), idDe(req.params.pid, fail)]);
    if (!fila) fail('No se encontró la pregunta.', 404);
    await log(req, user, 'Pregunta de evaluación eliminada', fila.enunciado.slice(0, 80), undefined, { objetivoId: Number(req.params.id) });
    res.json({ ok: true });
  });

  /**
   * RF-22: evaluación de un módulo (moduloId) o prueba final (sin moduloId). Intentos ilimitados.
   * Si no aprueba, solo ve su puntaje (y en la final, los temas a revisar); al aprobar, las respuestas.
   */
  route('post', '/capacitaciones/:id/intentos', async (req, res) => {
    const user = await participante(req, 'aprende');
    const id = idDe(req.params.id, fail);
    if (!req.body.respuestas || typeof req.body.respuestas !== 'object' || Array.isArray(req.body.respuestas)) fail('Envía tus respuestas.');
    const resultado = await db.transaction(async (client) => {
      await db.query('SELECT id FROM "Usuario" WHERE id=$1 FOR UPDATE', [user.id], client);
      const c = await cargarCapacitacion(id, client);
      if (c.estado !== 'PUBLICADA') fail('Esta capacitación no está disponible.', 404);
      const ins = await inscripcionDe(user.id, id, client, true);
      if (!ins) fail('Primero inscríbete en la capacitación.', 409);
      const moduloId = req.body.moduloId === undefined || req.body.moduloId === null ? null : Number(req.body.moduloId);
      const modulo = moduloId === null ? null : c.modulos.find((m) => m.id === moduloId);
      if (moduloId !== null && !modulo) fail('No se encontró el módulo.', 404);
      if (modulo) {
        if (!moduloDesbloqueado(c, ins, modulo.id)) fail('Aprueba el módulo anterior para continuar.', 409);
        if (modulo.lecciones.some((l) => !ins.completadas.includes(l.id))) fail('Completa las lecciones del módulo antes de la evaluación.', 409);
      } else if (c.modulos.some((m) => !ins.modulosAprobados.includes(m.id))) fail('Aprueba todos los módulos antes de la prueba final.', 409);
      const preguntas = modulo ? modulo.preguntas : c.final;
      const r = Evaluacion.calificar(preguntas, req.body.respuestas, c.puntajeMinimo);
      const fecha = now();
      await db.query(
        'INSERT INTO "IntentoCapacitacion" ("capacitacionId","moduloId","usuarioId",respuestas,puntaje,aprobado,"temasRevisar",fecha) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [id, modulo?.id ?? null, user.id, JSON.stringify(req.body.respuestas).slice(0, 20000), r.puntaje, r.aprobado, JSON.stringify(r.temasRevisar), fecha],
        client,
      );
      let certificado = null;
      let puntos = 0;
      if (r.aprobado && modulo && !ins.modulosAprobados.includes(modulo.id)) {
        ins.modulosAprobados.push(modulo.id);
        await db.query('UPDATE "InscripcionCapacitacion" SET "modulosAprobados"=$3,"actualizadoEn"=$4 WHERE "capacitacionId"=$1 AND "usuarioId"=$2', [id, user.id, JSON.stringify(ins.modulosAprobados), fecha], client);
      }
      if (r.aprobado && !modulo) {
        const [nuevo] = await db.query(
          'INSERT INTO "Certificado" (codigo,"usuarioId","capacitacionId",puntaje,fecha) VALUES ($1,$2,$3,$4,$5) ON CONFLICT ("usuarioId","capacitacionId") DO NOTHING RETURNING codigo',
          [Certificado.codigo(), user.id, id, r.puntaje, fecha],
          client,
        );
        [certificado] = await db.query('SELECT codigo,puntaje,fecha FROM "Certificado" WHERE "usuarioId"=$1 AND "capacitacionId"=$2', [user.id, id], client);
        // RF-22-3: los puntos solo en la primera aprobación.
        if (nuevo) {
          puntos = Number((await ajustes(['puntosCapacitacion'], client)).puntosCapacitacion ?? 0);
          await acreditar('CAPACITACION', id, user.id, client, { detalle: 'Capacitación aprobada: ' + c.titulo });
        }
      }
      const explicaciones = Object.fromEntries(preguntas.map((p) => [p.id, p.explicacion]));
      return {
        moduloId: modulo?.id ?? null,
        puntaje: r.puntaje, minimo: c.puntajeMinimo, aprobado: r.aprobado, aciertos: r.aciertos, total: r.total,
        temasRevisar: !modulo && !r.aprobado ? r.temasRevisar : [],
        puntos, certificado,
        detalle: r.aprobado && c.mostrarRespuestas ? r.detalle.map((d) => ({ ...d, explicacion: explicaciones[d.id] ?? '' })) : undefined,
        progreso: progresoDe(c, ins, certificado),
      };
    });
    res.json(resultado);
  });
  /** Todos los certificados del socio, del más reciente al más antiguo. */
  route('get', '/certificados', async (req, res) => {
    const user = await current(req, 'aprende');
    const items = await db.query(
      `SELECT x.codigo, x.puntaje, x.fecha, c.id AS "capacitacionId", c.titulo, c.tema, c.portada
       FROM "Certificado" x JOIN "Capacitacion" c ON c.id=x."capacitacionId"
       WHERE x."usuarioId"=$1 ORDER BY x.fecha DESC, x.codigo`,
      [user.id],
    );
    res.json({ items: items.map((x) => ({ ...x, puntaje: Number(x.puntaje) })) });
  });
  route('get', '/certificados/:codigo/pdf', async (req, res) => {
    const user = await current(req, 'aprende');
    const [x] = await db.query(
      `SELECT x.*, c.titulo, u.nombre FROM "Certificado" x JOIN "Capacitacion" c ON c.id=x."capacitacionId" JOIN "Usuario" u ON u.id=x."usuarioId"
       WHERE x.codigo=$1 AND x."usuarioId"=$2`,
      [String(req.params.codigo).slice(0, 40), user.id],
    );
    if (!x) fail('No se encontró el certificado.', 404);
    const fecha = new Date(x.fecha).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil', day: 'numeric', month: 'long', year: 'numeric' });
    const verificarEn = new URL('/verificar-certificado?c=' + x.codigo, process.env.FRONTEND_URL || 'http://localhost:4200').href;
    res.set('Content-Type', 'application/pdf');
    res.set('Content-Disposition', 'attachment; filename="certificado-' + x.codigo + '.pdf"');
    res.send(Certificado.pdf({ nombre: x.nombre, capacitacion: x.titulo, fecha, codigo: x.codigo, puntaje: x.puntaje, verificarEn }));
  });
  /** QR del certificado: abre la página pública de verificación (el código ya es público en el certificado). */
  route('get', '/certificados/:codigo/qr', async (req, res) => {
    const codigo = String(req.params.codigo).trim().toUpperCase();
    if (!/^SUMA-[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(codigo)) fail('Código no válido.', 404);
    const destino = new URL('/verificar-certificado?c=' + codigo, process.env.FRONTEND_URL || 'http://localhost:4200').href;
    res.set('Content-Type', 'image/svg+xml');
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(await QRCode.toString(destino, { type: 'svg', errorCorrectionLevel: 'M', margin: 0, color: { dark: '#12315f', light: '#ffffff' } }));
  });
  route('get', '/certificados/verificar/:codigo', async (req, res) => {
    const codigo = String(req.params.codigo).trim().toUpperCase().slice(0, 40);
    const [x] = await db.query(
      `SELECT x.fecha, c.titulo, u.nombre FROM "Certificado" x JOIN "Capacitacion" c ON c.id=x."capacitacionId" JOIN "Usuario" u ON u.id=x."usuarioId" WHERE x.codigo=$1`,
      [codigo],
    );
    res.json(x ? { valido: true, codigo, nombre: nombreDePila(x.nombre), capacitacion: x.titulo, fecha: x.fecha } : { valido: false, codigo });
  });

  /* ---------- HU-041 a HU-043: talleres (RF-23 a RF-25) ---------- */
  const taller = async (id, client, bloquear = false) => {
    const [t] = await db.query('SELECT * FROM "Taller" WHERE id=$1' + (bloquear ? ' FOR UPDATE' : ''), [id], client);
    if (!t) fail('No se encontró el taller.', 404);
    return t;
  };
  const inscritosDe = async (id, client) =>
    Number((await db.query(`SELECT COUNT(*) AS n FROM "InscripcionTaller" WHERE "tallerId"=$1 AND estado='INSCRITO'`, [id], client))[0].n);
  route('get', '/talleres', async (req, res) => {
    const user = await current(req, 'aprende');
    if (esGestion(user)) {
      res.json({
        gestion: true,
        items: await db.query(
          `SELECT t.*, (SELECT COUNT(*) FROM "InscripcionTaller" i WHERE i."tallerId"=t.id AND i.estado='INSCRITO') AS inscritos,
             (SELECT COUNT(*) FROM "InscripcionTaller" i WHERE i."tallerId"=t.id AND i.asistencia='ASISTIO') AS asistentes
           FROM "Taller" t ORDER BY t.fecha DESC`,
        ).then((filas) => filas.map((t) => ({ ...t, agenda: json(t.agenda) }))),
      });
      return;
    }
    const desde = new Date(Date.now() - 30 * DIA_MS).toISOString();
    const items = await db.query(
      `SELECT t.id,t.titulo,t.descripcion,t.fecha,t."duracionMin",t.lugar,t.cupos,t.estado,t.modalidad,t.facilitador,t.portada,
         (SELECT COUNT(*) FROM "InscripcionTaller" i WHERE i."tallerId"=t.id AND i.estado='INSCRITO') AS inscritos,
         i.estado AS "miEstado", i.asistencia AS "miAsistencia",
         EXISTS (SELECT 1 FROM "Valoracion" v WHERE v.actividad='TALLER' AND v."actividadId"=t.id AND v."usuarioId"=$1) AS valorado
       FROM "Taller" t LEFT JOIN "InscripcionTaller" i ON i."tallerId"=t.id AND i."usuarioId"=$1
       WHERE (t.estado='PUBLICADO' AND t.fecha>$2) OR (i."usuarioId" IS NOT NULL AND t.fecha>$3)
       ORDER BY t.fecha`,
      [user.id, now(), desde],
    );
    const valoracion = await valoracionDe('TALLER', items.map((t) => t.id));
    res.json({
      gestion: false,
      items: items.map((t) => ({ ...t, valoracion: valoracion(t.id), libres: Math.max(0, t.cupos - Number(t.inscritos)), puedeAnular: Taller.puedeAnular(t.fecha) })),
      encuesta: PREGUNTAS_ENCUESTA,
    });
  });
  /** Resumen del taller. El enlace de la sesión virtual solo se entrega a quien está inscrito. */
  route('get', '/talleres/:id', async (req, res) => {
    const user = await current(req, 'aprende');
    const t = await taller(idDe(req.params.id, fail, 'No se encontró el taller.'));
    const agenda = json(t.agenda);
    if (esGestion(user)) {
      res.json({ ...t, agenda, inscritos: await inscritosDe(t.id) });
      return;
    }
    const [i] = await db.query('SELECT estado,asistencia FROM "InscripcionTaller" WHERE "tallerId"=$1 AND "usuarioId"=$2', [t.id, user.id]);
    if (t.estado !== 'PUBLICADO' && !i) fail('Este taller no está disponible.', 404);
    const [valorado] = await db.query(`SELECT 1 FROM "Valoracion" WHERE actividad='TALLER' AND "actividadId"=$1 AND "usuarioId"=$2`, [t.id, user.id]);
    const inscritos = await inscritosDe(t.id);
    const inscrito = i?.estado === 'INSCRITO';
    res.json({
      id: t.id, titulo: t.titulo, descripcion: t.descripcion, fecha: t.fecha, duracionMin: t.duracionMin, lugar: t.lugar,
      modalidad: t.modalidad, facilitador: t.facilitador, portada: t.portada, agenda, cupos: t.cupos, estado: t.estado,
      enlace: inscrito && t.modalidad === 'VIRTUAL' ? t.enlace : null,
      inscritos, libres: Math.max(0, t.cupos - inscritos),
      miEstado: i?.estado ?? null, miAsistencia: i?.asistencia ?? null,
      puedeAnular: Taller.puedeAnular(t.fecha),
      valoracion: (await valoracionDe('TALLER', [t.id]))(t.id),
      valorado: Boolean(valorado),
      encuesta: PREGUNTAS_ENCUESTA,
    });
  });
  route('post', '/talleres', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const t = Taller.validar(req.body);
    const [fila] = await db.query(
      `INSERT INTO "Taller" (titulo,descripcion,fecha,"duracionMin",lugar,enlace,cupos,modalidad,facilitador,agenda,portada,"creadoPor","creadoEn","actualizadoEn")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13) RETURNING *`,
      [t.titulo, t.descripcion, t.fecha, t.duracionMin, t.lugar, t.enlace, t.cupos, t.modalidad, t.facilitador, JSON.stringify(t.agenda), t.portada, user.id, now()],
    );
    await log(req, user, 'Taller publicado', t.titulo, undefined, { objetivoId: fila.id });
    res.status(201).json(fila);
  });
  route('put', '/talleres/:id', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id, fail);
    const fila = await db.transaction(async (client) => {
      const actual = await taller(id, client, true);
      if (actual.estado === 'CANCELADO') fail('El taller está cancelado.', 409);
      const t = Taller.validar(req.body, new Date(), await inscritosDe(id, client));
      const [f] = await db.query(
        `UPDATE "Taller" SET titulo=$2,descripcion=$3,fecha=$4,"duracionMin"=$5,lugar=$6,enlace=$7,cupos=$8,modalidad=$9,facilitador=$10,agenda=$11,portada=$12,"actualizadoEn"=$13
         WHERE id=$1 RETURNING *`,
        [id, t.titulo, t.descripcion, t.fecha, t.duracionMin, t.lugar, t.enlace, t.cupos, t.modalidad, t.facilitador, JSON.stringify(t.agenda), t.portada, now()],
        client,
      );
      await log(req, user, 'Taller editado', t.titulo, client, { objetivoId: id });
      return f;
    });
    res.json(fila);
  });
  route('patch', '/talleres/:id/cancelar', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id, fail);
    await db.transaction(async (client) => {
      const t = await taller(id, client, true);
      if (t.estado === 'CANCELADO') fail('El taller ya estaba cancelado.', 409);
      await db.query(`UPDATE "Taller" SET estado='CANCELADO',"actualizadoEn"=$2 WHERE id=$1`, [id, now()], client);
      // RF-23-4: se liberan todas las inscripciones y se avisa a cada inscrito.
      const inscritos = await db.query(`UPDATE "InscripcionTaller" SET estado='ANULADA' WHERE "tallerId"=$1 AND estado='INSCRITO' RETURNING "usuarioId"`, [id], client);
      for (const { usuarioId } of inscritos)
        await notify(usuarioId, 'Taller cancelado', t.titulo + ' se canceló. Te avisaremos cuando haya una nueva fecha.', client, 'taller-cancelado:' + id + ':' + usuarioId);
      await log(req, user, 'Taller cancelado', t.titulo, client, { objetivoId: id, datos: { inscritos: inscritos.length } });
    });
    res.json({ ok: true });
  });
  route('post', '/talleres/:id/inscripcion', async (req, res) => {
    const user = await participante(req, 'aprende');
    const id = idDe(req.params.id, fail);
    await db.transaction(async (client) => {
      const t = await taller(id, client, true);
      if (t.estado !== 'PUBLICADO' || new Date(t.fecha) <= new Date()) fail('Este taller ya no recibe inscripciones.', 409);
      const [previa] = await db.query('SELECT estado FROM "InscripcionTaller" WHERE "tallerId"=$1 AND "usuarioId"=$2', [id, user.id], client);
      if (previa?.estado === 'INSCRITO') fail('Ya estás inscrito en este taller.', 409);
      if ((await inscritosDe(id, client)) >= t.cupos) fail('No quedan cupos en este taller.', 409);
      await db.query(
        `INSERT INTO "InscripcionTaller" ("tallerId","usuarioId",estado,"creadoEn") VALUES ($1,$2,'INSCRITO',$3)
         ON CONFLICT ("tallerId","usuarioId") DO UPDATE SET estado='INSCRITO',"creadoEn"=$3`,
        [id, user.id, now()],
        client,
      );
    });
    res.status(201).json({ ok: true });
  });
  route('delete', '/talleres/:id/inscripcion', async (req, res) => {
    const user = await participante(req, 'aprende');
    const id = idDe(req.params.id, fail);
    await db.transaction(async (client) => {
      const t = await taller(id, client, true);
      if (!Taller.puedeAnular(t.fecha)) fail('Solo puedes anular hasta 24 horas antes del taller.', 409);
      const [fila] = await db.query(`UPDATE "InscripcionTaller" SET estado='ANULADA' WHERE "tallerId"=$1 AND "usuarioId"=$2 AND estado='INSCRITO' RETURNING 1`, [id, user.id], client);
      if (!fila) fail('No estás inscrito en este taller.', 404);
    });
    res.json({ ok: true });
  });
  route('get', '/talleres/:id/inscritos', async (req, res) => {
    await gestor(req, 'aprende');
    const id = idDe(req.params.id, fail);
    const t = await taller(id);
    const filas = await db.query(
      `SELECT u.id, u.nombre, i.asistencia FROM "InscripcionTaller" i JOIN "Usuario" u ON u.id=i."usuarioId"
       WHERE i."tallerId"=$1 AND i.estado='INSCRITO' ORDER BY u.nombre`,
      [id],
    );
    res.json({ taller: t, puedeMarcar: Taller.puedeMarcarAsistencia(t.fecha), items: filas });
  });
  route('put', '/talleres/:id/asistencia', async (req, res) => {
    const user = await gestor(req, 'aprende');
    const id = idDe(req.params.id, fail);
    const lista = req.body.asistencia;
    if (!Array.isArray(lista) || !lista.length || lista.length > 1000) fail('Envía la lista de asistencia.');
    const resumen = await db.transaction(async (client) => {
      const t = await taller(id, client, true);
      // RF-25-3: desde la hora de inicio hasta 48 h después.
      if (!Taller.puedeMarcarAsistencia(t.fecha)) fail('La asistencia se registra desde la hora del taller hasta 48 horas después.', 409);
      let asistentes = 0;
      for (const item of lista) {
        if (!Number.isSafeInteger(item?.usuarioId) || typeof item?.asistio !== 'boolean') fail('Marca Asistió o No asistió en cada inscrito.');
        const [fila] = await db.query(
          `UPDATE "InscripcionTaller" SET asistencia=$3 WHERE "tallerId"=$1 AND "usuarioId"=$2 AND estado='INSCRITO' RETURNING 1`,
          [id, item.usuarioId, item.asistio ? 'ASISTIO' : 'NO_ASISTIO'],
          client,
        );
        if (!fila) fail('Una de las personas no está inscrita.', 404);
        // RF-25-2: los puntos se acreditan una sola vez.
        if (item.asistio) {
          asistentes++;
          await acreditar('TALLER', id, item.usuarioId, client, { detalle: 'Asistencia a taller: ' + t.titulo });
          await notify(item.usuarioId, '¿Qué te pareció el taller?', 'Califica ' + t.titulo + ' en Capacitaciones y talleres. Nos ayuda a mejorar.', client, 'taller-encuesta:' + id + ':' + item.usuarioId);
        }
      }
      await log(req, user, 'Asistencia registrada', t.titulo, client, { objetivoId: id, datos: { marcados: lista.length, asistentes } });
      return { marcados: lista.length, asistentes };
    });
    res.json(resumen);
  });

  /* ---------- HU-061: encuestas (RF-44) ---------- */
  route('post', '/valoraciones', async (req, res) => {
    const user = await participante(req, 'aprende');
    const v = Valoracion.validar(req.body);
    const participo =
      v.actividad === 'CAPACITACION'
        ? (await db.query('SELECT 1 FROM "Certificado" WHERE "usuarioId"=$1 AND "capacitacionId"=$2', [user.id, v.actividadId])).length
        : (await db.query(`SELECT 1 FROM "InscripcionTaller" WHERE "usuarioId"=$1 AND "tallerId"=$2 AND asistencia='ASISTIO'`, [user.id, v.actividadId])).length;
    if (!participo) fail('Solo puedes calificar actividades que completaste.', 403);
    const [fila] = await db.query(
      'INSERT INTO "Valoracion" (actividad,"actividadId","usuarioId",respuestas,comentario,fecha) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING fecha',
      [v.actividad, v.actividadId, user.id, JSON.stringify(v.respuestas), v.comentario, now()],
    );
    if (!fila) fail('Ya respondiste la encuesta de esta actividad.', 409);
    res.status(201).json({ ok: true });
  });
  route('get', '/valoraciones/resumen', async (req, res) => {
    await gestor(req, 'aprende');
    const filas = await db.query('SELECT actividad,"actividadId",respuestas,comentario,fecha FROM "Valoracion" ORDER BY fecha DESC');
    const grupos = new Map();
    for (const f of filas) {
      const clave = f.actividad + ':' + f.actividadId;
      const g = grupos.get(clave) ?? { actividad: f.actividad, actividadId: f.actividadId, respuestas: 0, sumas: PREGUNTAS_ENCUESTA.map(() => 0), comentarios: [] };
      json(f.respuestas).forEach((x, i) => (g.sumas[i] += x));
      g.respuestas++;
      if (f.comentario && g.comentarios.length < 5) g.comentarios.push(f.comentario);
      grupos.set(clave, g);
    }
    res.json({
      preguntas: PREGUNTAS_ENCUESTA,
      items: [...grupos.values()].map(({ sumas, ...g }) => ({ ...g, promedios: sumas.map((s) => Math.round((s / g.respuestas) * 10) / 10) })),
    });
  });

  /* ---------- HU-032: inicio del socio (RF-48) ---------- */
  route('get', '/inicio', async (req, res) => {
    const user = await current(req);
    const s = await saldo(user.id);
    const [{ n }] = await db.query('SELECT COUNT(*) AS n FROM "Notificacion" WHERE "usuarioId"=$1 AND leida=$2', [user.id, false]);
    const { puntosAtencionPreferente } = await ajustes(['puntosAtencionPreferente']);
    const umbral = Number(puntosAtencionPreferente ?? 300);
    res.json({
      saldo: s.disponible,
      acumulado: s.acumulado,
      nivel: s.nivel.actual?.nombre ?? null,
      siguiente: s.nivel.siguiente?.nombre ?? null,
      faltan: s.nivel.faltan,
      progreso: s.nivel.progreso,
      sinLeer: Number(n),
      verificada: publicUser(user).cuentaVerificada,
      temporada: s.temporada,
      atencionPreferente: user.modulos.includes('productos') && s.acumulado >= umbral,
    });
  });

  /* ---------- HU-065 / HU-066: productos y asesor comercial ---------- */
  route('get', '/productos', async (req, res) => {
    const user = await participante(req, 'productos');
    const productos = await db.query('SELECT clave,nombre,tipo,icono,resumen,condiciones FROM "ProductoCooperativa" WHERE activo ORDER BY orden');
    const solicitudes = await db.query(
      'SELECT id,producto,canal,horario,estado,"creadoEn","actualizadoEn" FROM "SolicitudContacto" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT 20',
      [user.id],
    );
    const s = await saldo(user.id);
    const { puntosAtencionPreferente } = await ajustes(['puntosAtencionPreferente']);
    res.json({
      productos, solicitudes, canales: CANALES, horarios: HORARIOS, estados: ESTADOS_SOLICITUD,
      atencionPreferente: s.acumulado >= Number(puntosAtencionPreferente ?? 300),
      umbralPreferente: Number(puntosAtencionPreferente ?? 300),
    });
  });
  route('post', '/productos/solicitudes', async (req, res) => {
    const user = await participante(req, 'productos');
    const [producto] = await db.query('SELECT clave,nombre FROM "ProductoCooperativa" WHERE clave=$1 AND activo', [String(req.body.producto ?? '')]);
    if (!producto) fail('Elige un producto.', 400, { producto: 'Elige un producto de la lista.' });
    const datos = SolicitudContacto.validar(req.body);
    const [abierta] = await db.query(
      `SELECT estado FROM "SolicitudContacto" WHERE "usuarioId"=$1 AND producto=$2 AND estado = ANY($3)`,
      [user.id, producto.clave, SolicitudContacto.ABIERTAS],
    );
    if (abierta) fail('Ya pediste información de este producto. Estado: ' + ESTADOS_SOLICITUD[abierta.estado] + '.', 409);
    const fecha = now();
    const [fila] = await db.query(
      `INSERT INTO "SolicitudContacto" ("usuarioId",producto,canal,horario,mensaje,"consentimientoEn","creadoEn","actualizadoEn") VALUES ($1,$2,$3,$4,$5,$6,$6,$6) RETURNING id`,
      [user.id, producto.clave, datos.canal, datos.horario, datos.mensaje, fecha],
    );
    await log(req, user, 'Solicitud de contacto creada', producto.nombre + ' · ' + CANALES[datos.canal], undefined, { objetivoId: fila.id });
    const asesores = await db.query(
      `SELECT u.id FROM "Usuario" u JOIN "RolPermiso" p ON p.rol=u.rol WHERE u.activo AND p.modulos::jsonb ? 'oportunidades' AND u.rol IN (SELECT clave FROM "Rol" WHERE NOT "alcanceGlobal")`,
    );
    for (const a of asesores) await notify(a.id, 'Nueva solicitud de contacto', producto.nombre + ' · ' + CANALES[datos.canal] + ' · ' + HORARIOS[datos.horario]);
    await notify(user.id, 'Recibimos tu solicitud', 'Un asesor te contactará por ' + CANALES[datos.canal].toLowerCase() + ' sobre ' + producto.nombre + '.');
    res.status(201).json({ id: fila.id });
  });
  route('get', '/oportunidades', async (req, res) => {
    const user = await current(req, 'oportunidades');
    if (!esGestion(user)) fail('Esta sección es para asesores.', 403);
    const actual = pagina(req.query.pagina);
    const estado = Object.hasOwn(ESTADOS_SOLICITUD, req.query.estado) ? req.query.estado : null;
    const producto = typeof req.query.producto === 'string' && req.query.producto ? req.query.producto.slice(0, 40) : null;
    const filtros = [estado, producto];
    const where = `WHERE ($1::text IS NULL OR s.estado=$1) AND ($2::text IS NULL OR s.producto=$2)`;
    const [{ total }] = await db.query(`SELECT COUNT(*) AS total FROM "SolicitudContacto" s ${where}`, filtros);
    const filas = await db.query(
      `SELECT s.*, p.nombre AS "productoNombre", u.nombre, u.correo, u.celular, u.provincia, a.nombre AS "asesorNombre"
       FROM "SolicitudContacto" s JOIN "ProductoCooperativa" p ON p.clave=s.producto JOIN "Usuario" u ON u.id=s."usuarioId"
       LEFT JOIN "Usuario" a ON a.id=s."asesorId" ${where} ORDER BY (s.estado='NUEVA') DESC, s."actualizadoEn" DESC LIMIT 20 OFFSET ${(actual - 1) * 20}`,
      filtros,
    );
    const conteos = await db.query('SELECT estado, COUNT(*) AS n FROM "SolicitudContacto" GROUP BY estado');
    res.json({
      items: filas.map((f) => ({ ...f, notas: json(f.notas) })),
      total: Number(total), pagina: actual, porPagina: 20,
      conteos: Object.fromEntries(conteos.map((c) => [c.estado, Number(c.n)])),
      estados: ESTADOS_SOLICITUD, canales: CANALES, horarios: HORARIOS,
      productos: await db.query('SELECT clave,nombre FROM "ProductoCooperativa" ORDER BY orden'),
    });
  });
  route('patch', '/oportunidades/:id', async (req, res) => {
    const user = await current(req, 'oportunidades');
    if (!esGestion(user)) fail('Esta sección es para asesores.', 403);
    const id = idDe(req.params.id, fail, 'No se encontró la solicitud.');
    const fila = await db.transaction(async (client) => {
      const [s] = await db.query('SELECT s.*, p.nombre AS "productoNombre" FROM "SolicitudContacto" s JOIN "ProductoCooperativa" p ON p.clave=s.producto WHERE s.id=$1 FOR UPDATE OF s', [id], client);
      if (!s) fail('No se encontró la solicitud.', 404);
      const cambio = SolicitudContacto.cambiarEstado(s.estado, req.body.estado, req.body.nota);
      const notas = [...json(s.notas), { fecha: now(), autor: user.nombre, estado: cambio.estado, nota: cambio.nota }];
      const [f] = await db.query(
        'UPDATE "SolicitudContacto" SET estado=$2,notas=$3,"asesorId"=$4,"actualizadoEn"=$5 WHERE id=$1 RETURNING *',
        [id, cambio.estado, JSON.stringify(notas), user.id, now()],
        client,
      );
      await log(req, user, 'Solicitud actualizada', s.productoNombre + ': ' + ESTADOS_SOLICITUD[s.estado] + ' → ' + ESTADOS_SOLICITUD[cambio.estado], client, {
        objetivoId: id, datos: { anterior: s.estado, nuevo: cambio.estado },
      });
      await notify(s.usuarioId, 'Tu solicitud: ' + ESTADOS_SOLICITUD[cambio.estado], s.productoNombre + (cambio.estado === 'CONTACTADA' ? ': un asesor ya se comunicó contigo.' : '.'), client);
      return f;
    });
    res.json({ ...fila, notas: json(fila.notas) });
  });

  /* ---------- HU-067: marcas aliadas (público) ---------- */
  route('get', '/convenios', async (_req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    res.json(await db.query('SELECT marca AS nombre,logo,fondo,categoria,beneficio,ciudad,vigente FROM "Convenio" WHERE activo ORDER BY vigente DESC, orden'));
  });

  return { sembrar, procesarHorario, temporadas, saldo, acreditar, conLogros, gestor, participante, cargarCapacitacion, ajustes, TemporadaPuntos };
}
