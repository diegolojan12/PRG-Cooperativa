/**
 * Módulo Sistema: estado del servicio, inicio, avisos, archivos y correos sin entregar.
 * Arquitectura hexagonal (ADR-14). Lo que devuelve `crearModuloSistema` es lo único que los demás pueden usar.
 */
import { crearArchivos } from './aplicacion/archivos.mjs';
import { crearEntregaCorreos } from './aplicacion/correos.mjs';
import { crearInicio } from './aplicacion/inicio.mjs';
import { crearNotificaciones } from './aplicacion/notificaciones.mjs';
import { crearArchivosPg } from './repositorios/archivos-pg.mjs';
import { crearEstadoPg } from './repositorios/estado-pg.mjs';
import { crearNotificacionesPg } from './repositorios/notificaciones-pg.mjs';
import { rutasArchivos } from './rutas/archivos.mjs';
import { rutasCorreos } from './rutas/correos.mjs';
import { rutasInicio } from './rutas/inicio.mjs';
import { rutasNotificaciones } from './rutas/notificaciones.mjs';

export function crearModuloSistema({ db, demo, ajustes, notify, registrar, personas, almacenamiento, bandeja, avisosEnVivo, ...http }) {
  const puertos = {
    archivos: crearArchivosPg(db),
    notificaciones: crearNotificacionesPg(db),
    transaccion: (trabajo) => db.transaction(trabajo),
    parametros: ajustes,
    notificar: notify,
    registrar, personas, almacenamiento, bandeja, demo,
  };
  const archivos = crearArchivos(puertos);
  const correos = crearEntregaCorreos(puertos);
  const notificaciones = crearNotificaciones(puertos);

  return {
    /** Contrato para los demás módulos. */
    guardarArchivo: archivos.guardar,
    imagenPropia: archivos.imagenPropia,
    /** Para api.mjs: tarea programada y rutas. El inicio reúne cifras de Puntos y Referidos. */
    entregaCorreos: correos,
    publicarRutas({ puntos, referidos }) {
      rutasInicio({ ...http, inicio: crearInicio({ ...puertos, puntos, referidos }), estado: crearEstadoPg(db) });
      rutasNotificaciones({ ...http, avisosEnVivo, notificaciones });
      rutasArchivos({ ...http, archivos });
      rutasCorreos({ ...http, correos });
    },
  };
}
