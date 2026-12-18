/**
 * Módulo Accesos: sesión, roles y permisos, registro, ingreso, perfil, cuenta de la Cooperativa y usuarios.
 * Arquitectura hexagonal (ADR-14). Lo que devuelve `crearModuloAccesos` es lo único que los demás pueden usar.
 * Se arma en dos tiempos: la sesión primero (todos los módulos la necesitan para autorizar) y las rutas
 * después, cuando ya existen los servicios de Referidos que el registro y la cuenta usan.
 */
import { crearAviso } from './aplicacion/aviso.mjs';
import { crearConfirmacionCorreo } from './aplicacion/confirmacion-correo.mjs';
import { crearCuenta } from './aplicacion/cuenta.mjs';
import { crearIngreso } from './aplicacion/ingreso.mjs';
import { crearPerfil } from './aplicacion/perfil.mjs';
import { crearRecuperacion } from './aplicacion/recuperacion.mjs';
import { crearRegistro } from './aplicacion/registro.mjs';
import { crearRoles } from './aplicacion/roles.mjs';
import { crearSesiones } from './aplicacion/sesiones.mjs';
import { crearUnicidad } from './aplicacion/unicidad.mjs';
import { crearUsuarios } from './aplicacion/usuarios.mjs';
import { crearAvisoPg } from './repositorios/aviso-pg.mjs';
import { crearConfirmacionesPg } from './repositorios/confirmaciones-pg.mjs';
import { crearCuentasPg } from './repositorios/cuentas-pg.mjs';
import { crearPersonasPg } from './repositorios/personas-pg.mjs';
import { crearRecuperacionPg } from './repositorios/recuperacion-pg.mjs';
import { crearRolesPg } from './repositorios/roles-pg.mjs';
import { crearSesionesPg } from './repositorios/sesiones-pg.mjs';
import { rutasAviso } from './rutas/aviso.mjs';
import { rutasCuenta } from './rutas/cuenta.mjs';
import { rutasIngreso } from './rutas/ingreso.mjs';
import { rutasPerfil } from './rutas/perfil.mjs';
import { rutasRegistro } from './rutas/registro.mjs';
import { rutasRoles } from './rutas/roles.mjs';
import { crearGuardias } from './rutas/sesion.mjs';
import { rutasUsuarios } from './rutas/usuarios.mjs';

export function crearModuloAccesos({ db, registrar }) {
  const transaccion = (trabajo) => db.transaction(trabajo);
  const repositorios = {
    cuentas: crearCuentasPg(db),
    sesiones: crearSesionesPg(db),
    roles: crearRolesPg(db),
    aviso: crearAvisoPg(db),
    recuperaciones: crearRecuperacionPg(db),
    confirmaciones: crearConfirmacionesPg(db),
  };
  const personas = crearPersonasPg(db);
  const sesion = crearSesiones({ ...repositorios, transaccion, registrar });
  const { entregar, olvidar, ...guardias } = crearGuardias(sesion);

  return {
    /** Contrato de personas para los demás módulos. */
    personas,
    /** Para las rutas de todos los módulos: current, admin, gestor, participante, esGestion, esParticipante, participa, readToken. */
    guardias,
    /**
     * @param dependencias.validacion y dependencias.invitaciones contratos de Referidos
     * @param dependencias.baseClientes consulta de socios a la Cooperativa
     */
    publicarRutas({ route, rate, actorDe, notify, ajustes, validacion, invitaciones, baseClientes, ...servicios }) {
      const { guardarCorreo, exigirCorreoDisponible, devExpose, correoTransaccional, claveCorreo } = servicios;
      const { cifrar, correoIndice, cuentaIndice, cedulaIndice, celularIndice } = servicios;
      const puertos = {
        ...repositorios, personas, sesion, transaccion, registrar, notificar: notify, parametros: ajustes, validacion, invitaciones, baseClientes,
        correo: { guardarCorreo, exigirCorreoDisponible, devExpose, correoTransaccional, claveCorreo },
        cifrado: { cifrar, correoIndice, cuentaIndice, cedulaIndice, celularIndice },
        sitio: process.env.FRONTEND_URL || 'http://localhost:4200',
      };
      puertos.unicidad = crearUnicidad(puertos);
      puertos.aviso = crearAviso({ ...puertos, aviso: repositorios.aviso });
      puertos.confirmacion = crearConfirmacionCorreo({ ...puertos, huellaDato: (valor) => db.datos.huella(valor) });
      const recuperacion = crearRecuperacion(puertos);
      const http = { route, rate, actorDe, entregar, olvidar, ...guardias };

      rutasIngreso({ ...http, ingreso: crearIngreso(puertos), sesion, recuperacion });
      rutasPerfil({ ...http, perfil: crearPerfil(puertos) });
      rutasCuenta({ ...http, cuenta: crearCuenta(puertos) });
      rutasRegistro({ ...http, registro: crearRegistro(puertos) });
      rutasAviso({ ...http, aviso: puertos.aviso });
      rutasUsuarios({ ...http, usuarios: crearUsuarios({ ...puertos, recuperacion }) });
      rutasRoles({ ...http, roles: crearRoles(puertos) });
    },
  };
}
