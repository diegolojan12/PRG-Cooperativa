/** Estado del servicio, resumen de la portada y ayuda. */
import { now } from '../../comun/entrada.mjs';
import { publicUser } from '../accesos/dominio/acceso.mjs';
import { Referido } from '../referidos/dominio/referidos.mjs';

export function rutasInicio({ db, route, demo, ajustes, current, setting, puntos, referidos }) {
  route('get', '/health', async (_, res) => {
    await db.query('SELECT 1 AS ok');
    res.json({ status: 'ok', app: 'SUMA', database: 'PostgreSQL' });
  });
  route('get', '/overview', async (req, res) => {
    const user = await current(req, 'panel');
    const propio = user.esAdmin ? null : user.id;
    const { total, mes, estados } = await referidos.resumen(now().slice(0, 7), propio);
    res.json({
      referidos: total,
      mes,
      estados: Object.fromEntries(Referido.estados.map((estado) => [estado, estados[estado] ?? 0])),
      puntos: await puntos.total(propio),
      bienvenida: await setting('mensajeBienvenida'),
      demo,
    });
  });
  /* ---------- HU-032: inicio del socio (RF-48) ---------- */
  route('get', '/inicio', async (req, res) => {
    const user = await current(req);
    const s = await puntos.saldo(user.id);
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
