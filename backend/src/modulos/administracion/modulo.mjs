/**
 * Módulo Administración: parámetros, bitácora, tablero, portadas de gestión y asesor comercial.
 * Arquitectura hexagonal (ADR-14). Lo que devuelve `crearModuloAdministracion` es lo único que los demás pueden usar.
 */
import { crearAsesoria } from './aplicacion/asesoria.mjs';
import { crearBitacora } from './aplicacion/bitacora.mjs';
import { crearConfiguracion } from './aplicacion/configuracion.mjs';
import { crearReportes } from './aplicacion/reportes.mjs';
import { crearAsesoriaPg } from './repositorios/asesoria-pg.mjs';
import { crearBitacoraPg } from './repositorios/bitacora-pg.mjs';
import { crearConfiguracionPg } from './repositorios/configuracion-pg.mjs';
import { rutasAsesoria } from './rutas/asesoria.mjs';
import { rutasBitacora } from './rutas/bitacora.mjs';
import { rutasConfiguracion } from './rutas/configuracion.mjs';
import { rutasIndicadores } from './rutas/indicadores.mjs';

/** @param dependencias.fuentes cifras de los demás módulos; @param dependencias.saldo contrato de Puntos */
export function crearModuloAdministracion({ db, ajustes, notify, registrar, personas, fuentes, saldo, ...http }) {
  const puertos = {
    bitacora: crearBitacoraPg(db),
    configuracion: crearConfiguracionPg(db),
    asesoria: crearAsesoriaPg(db),
    transaccion: (trabajo) => db.transaction(trabajo),
    parametros: ajustes,
    notificar: notify,
    registrar, personas, fuentes, saldo,
  };
  const asesoria = crearAsesoria(puertos);

  return {
    /** Para api.mjs: rutas y contenido de partida. */
    publicarRutas() {
      rutasConfiguracion({ ...http, configuracion: crearConfiguracion(puertos) });
      rutasBitacora({ ...http, bitacora: crearBitacora(puertos) });
      rutasIndicadores({ ...http, reportes: crearReportes(puertos) });
      rutasAsesoria({ ...http, asesoria });
    },
    sembrar: () => asesoria.sembrar(),
  };
}
