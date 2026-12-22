/**
 * Módulo Referidos: invitaciones, validación automática, campañas y verificación con la Cooperativa.
 * Arquitectura hexagonal (ADR-14), con la misma organización que el módulo Puntos:
 *   dominio/ reglas puras · aplicacion/ casos de uso y puertos · rutas/ HTTP · repositorios/ PostgreSQL
 * Lo que devuelve `crearModuloReferidos` es lo único que los demás módulos pueden usar.
 */
import { crearVerificaciones } from './aplicacion/verificaciones.mjs';
import { crearCampanias } from './aplicacion/campanias.mjs';
import { crearInvitaciones } from './aplicacion/invitaciones.mjs';
import { crearReferidos } from './aplicacion/referidos.mjs';
import { ValidacionAutomatica } from './aplicacion/validacion.mjs';
import { crearCampaniasPg } from './repositorios/campanias-pg.mjs';
import { crearReferidosPg } from './repositorios/referidos-pg.mjs';
import { crearReportesReferidos } from './repositorios/reportes-pg.mjs';
import { crearValidacionesPg } from './repositorios/validaciones-pg.mjs';
import { rutasVerificaciones } from './rutas/verificaciones.mjs';
import { rutasCampanias } from './rutas/campanias.mjs';
import { rutasReferidos } from './rutas/referidos.mjs';

export function crearModuloReferidos({
  db, cifrar, correoIndice, claveCorreo, ajustes, notify, auditar, registrar, personas, guardarCorreo,
  participa, esParticipante, acreditarReferido, fuente, baseClientes, cooperativa, ...http
}) {
  const puertos = {
    referidos: crearReferidosPg(db, { cifrar, correoIndice, claveCorreo }),
    validaciones: crearValidacionesPg(db),
    campanias: crearCampaniasPg(db),
    transaccion: (trabajo) => db.transaction(trabajo),
    parametros: ajustes,
    notificar: notify,
    auditar, registrar, personas, guardarCorreo, participa, esParticipante, acreditarReferido, fuente, baseClientes, cooperativa,
  };
  const campanias = crearCampanias(puertos);
  const invitaciones = crearInvitaciones({
    ...puertos,
    campaniaVigente: campanias.vigenteEn,
    // Opcional: página oficial con requisitos y agencias, p. ej. https://www.lorente.fin.ec/ahorro-socio/
    urlInfoApertura: process.env.SUMA_URL_APERTURA_CUENTA || null,
  });
  const validacion = new ValidacionAutomatica({ ...puertos, ...invitaciones, campaniaVigente: campanias.vigenteEn });
  const referidos = crearReferidos({ ...puertos, ...invitaciones, validacion });
  const verificaciones = crearVerificaciones({ ...puertos, validacion });

  return {
    /** Contrato para los demás módulos. */
    validacion,
    invitaciones,
    reportes: crearReportesReferidos(db),
    /** Para api.mjs: rutas y tareas programadas. */
    publicarRutas() {
      rutasCampanias({ ...http, campanias });
      rutasReferidos({ ...http, referidos });
      rutasVerificaciones({ ...http, verificaciones });
    },
    async revisar(ahora) {
      const resultado = await validacion.procesarPendientes(ahora);
      resultado.verificacion = await validacion.verificarSiCorresponde(ahora);
      resultado.campaniasFinalizadas = await campanias.finalizarVencidas(ahora);
      return resultado;
    },
  };
}
