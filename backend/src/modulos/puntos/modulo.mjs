/**
 * Módulo Puntos y premios. Arquitectura hexagonal (ADR-14):
 *   dominio/       reglas puras
 *   aplicacion/    casos de uso; piden lo que necesitan por los puertos de aplicacion/puertos.mjs
 *   rutas/         adaptadores de entrada (HTTP)
 *   repositorios/  adaptadores de salida (PostgreSQL)
 * Lo que devuelve `crearModuloPuntos` es lo único que los demás módulos pueden usar.
 */
import { crearAcreditacion } from './aplicacion/acreditacion.mjs';
import { crearLogros } from './aplicacion/logros.mjs';
import { crearPremios } from './aplicacion/premios.mjs';
import { crearConsultaPuntos } from './aplicacion/puntos.mjs';
import { crearSaldo } from './aplicacion/saldo.mjs';
import { crearTareasPuntos } from './aplicacion/tareas.mjs';
import { crearTemporadas } from './aplicacion/temporadas.mjs';
import { crearLogrosPg } from './repositorios/logros-pg.mjs';
import { crearMovimientosPg } from './repositorios/movimientos-pg.mjs';
import { crearPremiosPg } from './repositorios/premios-pg.mjs';
import { crearTemporadasPg } from './repositorios/temporadas-pg.mjs';
import { rutasLogros } from './rutas/logros.mjs';
import { rutasPuntos } from './rutas/puntos.mjs';
import { rutasRecompensas } from './rutas/recompensas.mjs';

export function crearModuloPuntos({ db, demo, ajustes, notify, auditar, registrar, personas, imagenPropia, ...http }) {
  const puertos = {
    movimientos: crearMovimientosPg(db),
    logros: crearLogrosPg(db),
    premios: crearPremiosPg(db),
    transaccion: (trabajo) => db.transaction(trabajo),
    parametros: ajustes,
    notificar: notify,
    auditar,
    registrar,
    personas,
    imagenPropia,
  };
  const temporadas = crearTemporadas({ ...puertos, temporadas: crearTemporadasPg(db) });
  const acreditacion = crearAcreditacion({ ...puertos, temporadaDe: async (tx) => (await temporadas.vigente(tx)).id });
  const motor = crearSaldo({ ...puertos, acreditacion, temporadas });
  const puntos = crearConsultaPuntos({ ...puertos, ...motor, temporadas });
  const logros = crearLogros({ ...puertos, ...motor });
  const premios = crearPremios({ ...puertos, ...motor });
  const tareas = crearTareasPuntos({ ...puertos, temporadas });

  return {
    /** Contrato para los demás módulos. */
    saldo: motor.saldo,
    acreditar: motor.acreditar,
    acreditarReferido: motor.acreditarReferido,
    total: puertos.movimientos.total,
    reportes: {
      puntos: puertos.movimientos.resumen,
      participacion: puertos.logros.participacion,
      canjesPorEntregar: puertos.premios.porEntregar,
    },
    /** Para api.mjs: rutas, contenido de partida y tareas programadas. */
    temporadas,
    publicarRutas() {
      rutasPuntos({ ...http, puntos });
      rutasLogros({ ...http, logros });
      rutasRecompensas({ ...http, premios });
    },
    async sembrar() {
      await temporadas.vigente();
      await logros.sembrar();
      if (demo) await premios.sembrar();
    },
    revisar: tareas.revisar,
    avisarMetas: premios.avisarMetas,
  };
}
