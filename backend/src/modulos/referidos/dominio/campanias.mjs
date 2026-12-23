import { errorDeDominio } from '../../../comun/dominio/errores.mjs';
import { PROVINCIAS } from '../../../comun/dominio/provincias.mjs';

/**
 * Campaña de referidos (HU-025, HU-026, HU-027 · RF-13, RF-13-1 a RF-13-8).
 * Estados: Borrador → Activa ⇄ Pausada → Finalizada. Una Finalizada no se modifica.
 */
export class Campania {
  static ESTADOS = Object.freeze(['BORRADOR', 'ACTIVA', 'PAUSADA', 'FINALIZADA']);
  static TRANSICIONES = Object.freeze({
    BORRADOR: ['ACTIVA', 'FINALIZADA'],
    ACTIVA: ['PAUSADA', 'FINALIZADA'],
    PAUSADA: ['ACTIVA', 'FINALIZADA'],
    FINALIZADA: [],
  });
  static ETIQUETAS = Object.freeze({
    BORRADOR: 'Borrador',
    ACTIVA: 'Activa',
    PAUSADA: 'Pausada',
    FINALIZADA: 'Finalizada',
  });

  constructor(fila) {
    this.id = fila.id;
    this.titulo = fila.titulo;
    this.descripcion = fila.descripcion ?? '';
    this.inicio = fila.inicio;
    this.fin = fila.fin;
    /** @type {string[]} */
    this.provincias = Array.isArray(fila.provincias) ? fila.provincias : JSON.parse(fila.provincias || '[]');
    this.puntosSocio = Number(fila.puntosSocio);
    this.puntosReferido = Number(fila.puntosReferido);
    this.estado = fila.estado ?? 'BORRADOR';
    this.creadoEn = fila.creadoEn;
    this.actualizadoEn = fila.actualizadoEn;
    this.activadaEn = fila.activadaEn ?? null;
    this.finalizadaEn = fila.finalizadaEn ?? null;
  }

  /** Valida los datos de alta o edición. `texto` limpia y rechaza HTML (RNF-12). */
  static validar(datos, texto) {
    const campos = {};
    const titulo = texto(datos.titulo, 100, 'titulo');
    if (!titulo) campos.titulo = 'Escribe un título de hasta 100 caracteres.';
    const descripcion = texto(datos.descripcion ?? '', 500, 'descripcion');
    const fecha = (valor) =>
      typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
      new Date(valor + 'T00:00:00Z').toISOString().slice(0, 10) === valor
        ? valor
        : null;
    const inicio = fecha(datos.inicio);
    const fin = fecha(datos.fin);
    if (!inicio) campos.inicio = 'Elige la fecha de inicio (AAAA-MM-DD).';
    if (!fin) campos.fin = 'Elige la fecha de fin (AAAA-MM-DD).';
    if (inicio && fin && fin <= inicio) campos.fin = 'La fecha de fin debe ser posterior a la de inicio.';
    const provincias = Array.isArray(datos.provincias) ? [...new Set(datos.provincias)] : [];
    if (provincias.length < 1 || provincias.length > 8 || provincias.some((p) => !PROVINCIAS.includes(p)))
      campos.provincias = 'Elige entre 1 y 8 provincias de la lista.';
    const puntos = (valor) => {
      const n = typeof valor === 'number' ? valor : /^\d{1,5}$/.test(String(valor ?? '').trim()) ? Number(valor) : NaN;
      return Number.isSafeInteger(n) && n >= 1 && n <= 10000 ? n : null;
    };
    const puntosSocio = puntos(datos.puntosSocio);
    const puntosReferido = puntos(datos.puntosReferido);
    if (puntosSocio === null) campos.puntosSocio = 'Escribe un número entero entre 1 y 10000.';
    if (puntosReferido === null) campos.puntosReferido = 'Escribe un número entero entre 1 y 10000.';
    if (Object.keys(campos).length)
      throw errorDeDominio(
        campos.fin === 'La fecha de fin debe ser posterior a la de inicio.'
          ? 'La fecha de fin debe ser posterior a la de inicio.'
          : 'Revisa los datos de la campaña.',
        400,
        campos,
      );
    return { titulo, descripcion, inicio, fin, provincias, puntosSocio, puntosReferido };
  }

  /** RF-13-6: una campaña Finalizada no se modifica. */
  exigirEditable() {
    if (this.estado === 'FINALIZADA')
      throw errorDeDominio('Una campaña finalizada no se puede modificar.', 409);
  }

  /** RF-13-5: aplica la transición si está permitida. */
  cambiarEstado(nuevo, ahora, hoy) {
    if (!Campania.ESTADOS.includes(nuevo))
      throw errorDeDominio('Elige un estado válido.', 400, { estado: 'Elige Activa, Pausada o Finalizada.' });
    this.exigirEditable();
    if (!Campania.TRANSICIONES[this.estado].includes(nuevo))
      throw errorDeDominio(
        `No se puede pasar de ${Campania.ETIQUETAS[this.estado]} a ${Campania.ETIQUETAS[nuevo]}.`,
        409,
      );
    if (nuevo === 'ACTIVA' && this.fin < hoy)
      throw errorDeDominio('La campaña ya terminó: su fecha de fin es anterior a hoy.', 409);
    const primeraActivacion = nuevo === 'ACTIVA' && !this.activadaEn;
    this.estado = nuevo;
    if (primeraActivacion) this.activadaEn = ahora;
    if (nuevo === 'FINALIZADA') this.finalizadaEn = ahora;
    return { primeraActivacion };
  }

  /** RF-13-7: dos campañas activas no comparten provincia en fechas superpuestas. */
  superponeCon(otra) {
    return (
      otra.id !== this.id &&
      this.inicio <= otra.fin &&
      otra.inicio <= this.fin &&
      this.provincias.some((p) => otra.provincias.includes(p))
    );
  }

  /** RF-13-8: lo que ve el socio. */
  vistaSocio() {
    return {
      id: this.id,
      titulo: this.titulo,
      descripcion: this.descripcion,
      fin: this.fin,
      puntosSocio: this.puntosSocio,
      puntosReferido: this.puntosReferido,
    };
  }
}
