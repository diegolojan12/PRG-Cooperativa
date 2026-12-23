/** Sesión, roles y permisos (HU-001, HU-002). Los demás módulos autorizan cada petición con lo que devuelve este archivo. */
import { cedulaEnmascarada } from '../../../comun/dominio/cedula.mjs';
import { fail, now } from '../../../comun/entrada.mjs';
import { CodigoVerificacion, Modulo, Rol, Sesion, publicUser } from '../dominio/acceso.mjs';

const huella = CodigoVerificacion.huella;

/**
 * @param {{ sesiones: import('./puertos.mjs').RepositorioSesiones, roles: import('./puertos.mjs').RepositorioRoles,
 *   cuentas: import('./puertos.mjs').RepositorioCuentas, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar }} puertos
 */
export function crearSesiones({ sesiones, roles, cuentas, transaccion, registrar }) {
  /* ---------- Roles, módulos y permisos: todo sale de la base ---------- */
  const listarModulos = async (tx) => (await roles.modulos(tx)).map((fila) => new Modulo({ ...fila, id: fila.clave }));
  async function cargarRol(clave, tx, catalogo) {
    const fila = await roles.rol(clave, tx);
    if (!fila) return null;
    const rol = new Rol(fila);
    // El rol de alcance global puede recibir cualquier módulo, incluso los que se agreguen después.
    if (rol.alcanceGlobal) rol.disponibles = (catalogo ?? (await listarModulos(tx))).map((m) => m.id);
    return rol;
  }
  /** Participa en el programa de referidos (RF-06): rol con experiencia Comunidad y sin alcance global. */
  const esParticipante = (rol) => Boolean(rol && rol.interfaz === 'COMUNIDAD' && !rol.alcanceGlobal);
  /** Adjunta al usuario su rol, si es administrador y los módulos que hoy tiene permitidos. */
  async function conPermisos(user, tx) {
    user.rolInfo = await cargarRol(user.rol, tx);
    user.esAdmin = Boolean(user.rolInfo?.alcanceGlobal);
    user.modulos = await roles.permisosDe(user.rol, tx);
    return user;
  }
  // Sin cuenta verificada es parte de la «Comunidad SUMA»; con ella, «Socio / Cliente». «Referido» se usa solo en las invitaciones.
  const nombreVisible = (rolInfo, publico) =>
    !esParticipante(rolInfo) ? (rolInfo?.nombre ?? publico.rol)
      : !publico.cuentaVerificada ? 'Comunidad SUMA'
        : rolInfo.clave === 'SOCIO' ? 'Socio / Cliente' : rolInfo.nombre;
  /** Respuesta de sesión: perfil + módulos permitidos + menú (HU-002: el menú sale del rol). */
  async function perfil(user) {
    const catalogo = await listarModulos();
    const publico = publicUser(user);
    return {
      ...publico,
      // La cédula completa nunca sale del servidor.
      cedula: cedulaEnmascarada(user.cedula),
      // Falta la cédula o la fecha de nacimiento: «Mi perfil» las pide.
      identidadCompleta: Boolean(user.cedula && user.fechaNacimiento),
      modulos: user.modulos,
      menu: catalogo.filter((m) => user.modulos.includes(m.id)).map(({ ambito: _ambito, ...m }) => m),
      esAdmin: user.esAdmin,
      interfaz: user.rolInfo?.interfaz ?? 'COMUNIDAD',
      rolNombre: nombreVisible(user.rolInfo, publico),
    };
  }
  const esGestion = (user) => user.rolInfo?.interfaz === 'ADMINISTRACION';

  return {
    listarModulos, cargarRol, esParticipante, conPermisos, nombreVisible, perfil, esGestion,
    participa: async (clave, tx) => esParticipante(await cargarRol(clave, tx)),
    permisosDe: (clave, tx) => roles.permisosDe(clave, tx),
    perfilActualizado: async (id) => perfil(await conPermisos(await cuentas.porId(id))),

    /** La persona dueña del token, con sus permisos. Cada uso alarga la sesión (RNF-06: 15 min de inactividad). */
    async autenticar(token, modulo, renovar = true) {
      if (!token) fail('Inicia sesión para continuar.', 401);
      const duena = await sesiones.usuarioDe(huella(token), now());
      if (!duena || !duena.activo || !duena.correoVerificado) fail('Tu sesión terminó. Vuelve a ingresar.', 401);
      const user = await conPermisos(duena);
      if (modulo && !user.modulos.includes(modulo)) fail('No tienes permiso para acceder a este módulo.', 403);
      if (renovar) await sesiones.renovar(huella(token), Sesion.vencimiento(), now());
      return user;
    },
    /** Acciones de administración: exigen el módulo Y un rol de alcance global. */
    exigirAdmin(user) {
      if (!user.esAdmin) fail('Esta acción requiere una cuenta de administrador.', 403);
      return user;
    },
    /* ---------- Quien administra contenido vs. quien participa ---------- */
    exigirGestor(user) {
      if (!esGestion(user)) fail('Esta acción es para el equipo que administra el contenido.', 403);
      return user;
    },
    exigirParticipante(user) {
      if (esGestion(user)) fail('Esta sección es para los socios.', 403);
      return user;
    },
    /** Abre la sesión si las credenciales no cambiaron desde que se comprobaron. @returns el token y el perfil */
    async abrir(actor) {
      const user = actor.usuario;
      const token = CodigoVerificacion.token();
      await transaccion(async (tx) => {
        const actual = await cuentas.porId(user.id, tx, { bloquear: true });
        if (!actual?.activo || !actual.correoVerificado || actual.passwordHash !== user.passwordHash || actual.rol !== user.rol)
          fail('Tus credenciales cambiaron. Vuelve a iniciar sesión.', 401);
        await conPermisos(user, tx);
        await sesiones.abrir(huella(token), user.id, Sesion.vencimiento(), now(), tx);
        await registrar(actor, 'Inicio de sesión', 'Acceso a la plataforma', tx);
      });
      return { token, perfil: await perfil(user) };
    },
    async cerrar(actor, token) {
      await sesiones.cerrar(huella(token));
      await registrar(actor, 'Cierre de sesión', 'Sesión cerrada por el usuario');
    },
  };
}
