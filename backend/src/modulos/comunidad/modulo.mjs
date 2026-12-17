/**
 * Módulo Comunidad: muro, comentarios, reacciones y moderación. Arquitectura hexagonal (ADR-14).
 * Lo que devuelve `crearModuloComunidad` es lo único que los demás pueden usar.
 */
import { crearModeracion } from './aplicacion/moderacion.mjs';
import { crearModeracionPrevia } from './aplicacion/moderacion-previa.mjs';
import { crearMuro } from './aplicacion/muro.mjs';
import { crearMuroPg } from './repositorios/muro-pg.mjs';
import { crearReportesComunidad } from './repositorios/reportes-pg.mjs';
import { rutasMuro } from './rutas/muro.mjs';

export function crearModuloComunidad({ db, demo, ajustes, notify, auditar, registrar, esGestion, imagenPropia, guardarArchivo, ...http }) {
  const puertos = {
    muro: crearMuroPg(db),
    transaccion: (trabajo) => db.transaction(trabajo),
    parametros: ajustes,
    notificar: notify,
    auditar, registrar, esGestion, imagenPropia, guardarArchivo,
  };
  const moderar = crearModeracionPrevia(puertos);
  const muro = crearMuro({ ...puertos, moderar });
  const moderacion = crearModeracion(puertos);

  return {
    /** Contrato para los demás módulos. */
    reportes: crearReportesComunidad(db),
    /** Para api.mjs: rutas y contenido de partida. */
    publicarRutas: () => rutasMuro({ ...http, esGestion, moderar, muro, moderacion }),
    sembrar: async () => demo && muro.sembrar(),
  };
}
