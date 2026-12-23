import { errorDeDominio } from '../../../comun/dominio/errores.mjs';

export const PUNTOS_POR_ACCION = Object.freeze({
  puntosCapacitacion: 'Capacitación aprobada',
  puntosTrivia: 'Partida de trivia',
  puntosJuego: 'Juego completado',
  puntosTaller: 'Asistencia a taller',
  puntosReto: 'Reto cumplido',
});

export const ETIQUETAS_ACTIVIDAD = Object.freeze({
  REFERIDO: 'Referido aprobado',
  CAPACITACION: 'Capacitación aprobada',
  TRIVIA: 'Partida de trivia',
  JUEGO: 'Juego completado',
  TALLER: 'Asistencia a taller',
  RETO: 'Reto cumplido',
  AJUSTE: 'Ajuste de puntos',
  CANJE: 'Canje de premio',
});

/** HU-028 / RF-12-4: saldo disponible (todo movimiento) y acumulado histórico (solo créditos). */
export class SaldoPuntos {
  constructor({ disponible, acumulado }) {
    this.disponible = Number(disponible ?? 0);
    this.acumulado = Number(acumulado ?? 0);
  }
}

export const PARAMETRO_ACTIVIDAD = {
  REFERIDO: 'puntosReferido',
  CAPACITACION: 'puntosCapacitacion',
  TRIVIA: 'puntosTrivia',
  JUEGO: 'puntosJuego',
  TALLER: 'puntosTaller',
  RETO: 'puntosReto',
};

export class MovimientoPuntos {
  constructor(usuarioId, actividad, eventoId, cantidad, fecha) {
    if (!Number.isSafeInteger(cantidad) || cantidad < 0 || cantidad > 10000)
      throw errorDeDominio('El parámetro de puntos no es válido.', 409);
    const clave = actividad.toLowerCase() + ':' + eventoId + ':' + usuarioId;
    this.clave = clave;
    this.usuarioId = usuarioId;
    this.actividad = actividad;
    this.cantidad = cantidad;
    this.fecha = fecha;
    this.referidoId = actividad === 'REFERIDO' ? eventoId : null;
  }
}
