/** Estado del servicio, resumen de la portada y ayuda. */
import { now } from '../../comun/entrada.mjs';
import { publicUser } from '../accesos/dominio/acceso.mjs';
import { Referido } from '../referidos/dominio/referidos.mjs';

const STATES = Referido.estados;

export function rutasInicio({ db, route, demo, ajustes, current, setting, saldo }) {
  route('get', '/health', async (_, res) => {
    await db.query('SELECT 1 AS ok');
    res.json({ status: 'ok', app: 'SUMA', database: 'PostgreSQL' });
  });
  route('get', '/overview', async (req, res) => {
    const user = await current(req, 'panel');
    const own = !user.esAdmin;
    const referrals = await db.query(
      `SELECT estado,"creadoEn" FROM "Referido" WHERE "eliminadoEn" IS NULL ${own ? 'AND "socioId"=$1' : ''}`,
      own ? [user.id] : [],
    );
    const states = Object.fromEntries(
      STATES.map((state) => [state, referrals.filter((x) => x.estado === state).length]),
    );
    const [puntos] = await db.query(
      'SELECT COALESCE(SUM(cantidad),0) AS total FROM "MovimientoPuntos"' + (own ? ' WHERE "usuarioId"=$1' : ''),
      own ? [user.id] : [],
    );
    res.json({
      referidos: referrals.length,
      mes: referrals.filter((x) => String(x.creadoEn).startsWith(now().slice(0, 7))).length,
      estados: states,
      puntos: Number(puntos.total),
      bienvenida: await setting('mensajeBienvenida'),
      demo,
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
  route('get', '/ayuda', async (req, res) => {
    await current(req, 'ayuda');
    res.json({ contacto: await setting('contacto') });
  });
}
