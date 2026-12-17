/** Bitácora y notificaciones: cada módulo las guarda dentro de su propia transacción. */
import { Notificacion, RegistroAuditoria } from './dominio/registro.mjs';
import { now } from './entrada.mjs';

export function crearRegistro({ db }) {
  /* ---------- Bitácora (RF-42-1: usuario, acción, IP y fecha) ---------- */
  const log = (req, usuario, accion, detalle, client, extra = {}) => {
    const r = new RegistroAuditoria({ usuario, accion, detalle, ip: req.ip, ...extra, fecha: now() });
    return db.query(
      'INSERT INTO "Actividad" ("usuarioId",actor,accion,detalle,ip,"objetivoId",datos,fecha) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [r.usuarioId, r.actor, r.accion, r.detalle, r.ip, r.objetivoId, r.datos, r.fecha],
      client,
    );
  };
  /** RF-39-2: con `clave`, una sola notificación por evento y destinatario. Devuelve la fila creada, si la hubo. */
  const notify = (id, titulo, mensaje, client, clave = null, fecha = now()) => {
    const n = new Notificacion(id, titulo, mensaje, fecha);
    return db.query(
      'INSERT INTO "Notificacion" ("usuarioId",titulo,mensaje,fecha,clave) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (clave) DO NOTHING RETURNING id',
      [n.usuarioId, n.titulo, n.mensaje, n.fecha, clave],
      client,
    );
  };
  /** RF-42-1: acciones del sistema (origen Sistema, sin IP). */
  const auditar = (accion, detalle, client, extra = {}) => {
    const r = new RegistroAuditoria({ usuario: null, accion, detalle, ip: null, ...extra, fecha: now() });
    return db.query(
      'INSERT INTO "Actividad" ("usuarioId",actor,accion,detalle,ip,"objetivoId",datos,fecha) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [r.usuarioId, r.actor, r.accion, r.detalle, r.ip, r.objetivoId, r.datos, r.fecha],
      client,
    );
  };

  return { log, auditar, notify };
}
