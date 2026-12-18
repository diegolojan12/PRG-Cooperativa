/**
 * Módulo Aprendizaje: capacitaciones, talleres, trivia, juegos, valoraciones y borradores con IA.
 * Arquitectura hexagonal (ADR-14). Lo que devuelve `crearModuloAprendizaje` es lo único que los demás pueden usar.
 */
import QRCode from 'qrcode';
import { certificadoPdf } from '../../infraestructura/certificado-pdf.mjs';
import { TIPOS_FUENTE, textoDeArchivo } from '../../infraestructura/texto-de-archivo.mjs';
import { crearBorradoresIA } from './aplicacion/borradores-ia.mjs';
import { crearCapacitaciones } from './aplicacion/capacitaciones.mjs';
import { crearJuegos } from './aplicacion/juegos.mjs';
import { crearTalleres } from './aplicacion/talleres.mjs';
import { crearTrivia } from './aplicacion/trivia.mjs';
import { crearValoraciones } from './aplicacion/valoraciones.mjs';
import { crearCapacitacionesPg } from './repositorios/capacitaciones-pg.mjs';
import { crearFuentesIAPg } from './repositorios/fuentes-ia-pg.mjs';
import { crearJuegosPg } from './repositorios/juegos-pg.mjs';
import { crearReportesAprendizaje } from './repositorios/reportes-pg.mjs';
import { crearTalleresPg } from './repositorios/talleres-pg.mjs';
import { crearTriviaPg } from './repositorios/trivia-pg.mjs';
import { crearValoracionesPg } from './repositorios/valoraciones-pg.mjs';
import { rutasBorradoresIA } from './rutas/borradores-ia.mjs';
import { rutasCapacitaciones } from './rutas/capacitaciones.mjs';
import { rutasJuegos } from './rutas/juegos.mjs';
import { rutasTalleres } from './rutas/talleres.mjs';
import { rutasTrivia } from './rutas/trivia.mjs';
import { rutasValoraciones } from './rutas/valoraciones.mjs';

/** @param dependencias.acreditar contrato de Puntos; @param dependencias.ia servicio de IA */
export function crearModuloAprendizaje({ db, ajustes, notify, registrar, personas, acreditar, ia, ...http }) {
  const valoraciones = crearValoraciones({ valoraciones: crearValoracionesPg(db) });
  const puertos = {
    trivia: crearTriviaPg(db),
    juegos: crearJuegosPg(db),
    talleres: crearTalleresPg(db),
    capacitaciones: crearCapacitacionesPg(db),
    fuentes: crearFuentesIAPg(db),
    transaccion: (trabajo) => db.transaction(trabajo),
    parametros: ajustes,
    notificar: notify,
    valoracionDe: (actividad, ids) => valoraciones.valoracionDe(actividad, ids),
    certificadoPdf,
    codigoQr: (destino) => QRCode.toString(destino, { type: 'svg', errorCorrectionLevel: 'M', margin: 0, color: { dark: '#12315f', light: '#ffffff' } }),
    leerArchivo: textoDeArchivo,
    sitio: process.env.FRONTEND_URL || 'http://localhost:4200',
    registrar, personas, acreditar, ia,
  };
  const trivia = crearTrivia(puertos);
  const juegos = crearJuegos(puertos);
  const talleres = crearTalleres(puertos);
  const capacitaciones = crearCapacitaciones(puertos);

  return {
    /** Para api.mjs: rutas y contenido de partida. */
    publicarRutas() {
      rutasValoraciones({ ...http, valoraciones });
      rutasTrivia({ ...http, trivia });
      rutasJuegos({ ...http, juegos });
      rutasTalleres({ ...http, talleres });
      rutasCapacitaciones({ ...http, capacitaciones });
      const borradores = crearBorradoresIA({ ...puertos, cargarCapacitacion: capacitaciones.cargar });
      rutasBorradoresIA({ ...http, borradores, tiposFuente: Object.keys(TIPOS_FUENTE) });
    },
    async sembrar() {
      await trivia.sembrar();
      await juegos.sembrar();
    },
    /** RF-40-1: recordatorios de talleres; devuelve cuántos avisos nuevos envió. */
    recordarTalleres: (ahora) => talleres.recordar(ahora),
    /** Cifras para el tablero de Administración. */
    reportes: crearReportesAprendizaje(db),
  };
}
