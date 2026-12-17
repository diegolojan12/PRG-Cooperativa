export class RegistroAuditoria {
  constructor({ usuario, accion, detalle, ip, objetivoId, datos, fecha }) {
    Object.assign(this, {
      usuarioId: usuario?.id ?? null,
      actor: usuario?.nombre ?? 'Sistema',
      accion,
      detalle,
      ip: ip ?? null,
      objetivoId: objetivoId ?? null,
      datos: JSON.stringify(datos ?? {}),
      fecha,
    });
    Object.freeze(this);
  }
}

export class Notificacion {
  constructor(usuarioId, titulo, mensaje, fecha, leida = false) {
    Object.assign(this, {
      usuarioId,
      titulo,
      mensaje,
      fecha,
      leida: Boolean(leida),
    });
  }
  marcarLeida() {
    this.leida = true;
  }
}
