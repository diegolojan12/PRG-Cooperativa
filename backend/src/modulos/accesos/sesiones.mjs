/** Sesión, roles y permisos. Los demás módulos autorizan cada petición con lo que devuelve este archivo. */
import { cedulaEnmascarada } from '../../comun/dominio/cedula.mjs';
import { fail, now } from '../../comun/entrada.mjs';
import { CodigoVerificacion, Modulo, Rol, Sesion, publicUser } from './dominio/acceso.mjs';

const digest = CodigoVerificacion.huella;

export function crearSesiones({ db, log }) {
  /* ---------- Sesión ---------- */
  const readToken = (req) =>
    (req.headers.cookie || '')
      .split(';')
      .map((x) => x.trim())
      .find((x) => x.startsWith('suma_session='))
      ?.slice(13);
  /* ---------- Roles, módulos y permisos (HU-001, HU-002): todo sale de la base ---------- */
  const modulo = (fila) => new Modulo({ ...fila, id: fila.clave });
  const listarModulos = async (client) =>
    (await db.query('SELECT * FROM "Modulo" ORDER BY orden', [], client)).map(modulo);
  async function cargarRol(clave, client, catalogo) {
    const [fila] = await db.query('SELECT * FROM "Rol" WHERE clave=$1', [clave], client);
    if (!fila) return null;
    const rol = new Rol(fila);
    // El rol de alcance global puede recibir cualquier módulo, incluso los que se agreguen después.
    if (rol.alcanceGlobal)
      rol.disponibles = (catalogo ?? (await listarModulos(client))).map((m) => m.id);
    return rol;
  }
  /** Participa en el programa de referidos (RF-06): rol con experiencia Comunidad y sin alcance global. */
  const esParticipante = (rol) => Boolean(rol && rol.interfaz === 'COMUNIDAD' && !rol.alcanceGlobal);
  const participa = async (clave, client) => esParticipante(await cargarRol(clave, client));
  const ROLES_PARTICIPANTES = `SELECT clave FROM "Rol" WHERE interfaz='COMUNIDAD' AND NOT "alcanceGlobal"`;
  const permisosDe = async (clave, client) =>
    JSON.parse((await db.query('SELECT modulos FROM "RolPermiso" WHERE rol=$1', [clave], client))[0]?.modulos || '[]');
  /** Adjunta al usuario su rol, si es administrador y los módulos que hoy tiene permitidos. */
  async function conPermisos(user, client) {
    user.rolInfo = await cargarRol(user.rol, client);
    user.esAdmin = Boolean(user.rolInfo?.alcanceGlobal);
    user.modulos = await permisosDe(user.rol, client);
    return user;
  }
  // Quien aún no tiene su cuenta de ahorro reconocida es "Referido"; al reconocerla pasa a su rol.
  const nombreVisible = (rolInfo, publico) =>
    esParticipante(rolInfo) && !publico.cuentaVerificada ? 'Referido' : (rolInfo?.nombre ?? publico.rol);
  /** Respuesta de sesión: perfil + módulos permitidos + menú (HU-002: el menú sale del rol). */
  async function perfil(user) {
    const catalogo = await listarModulos();
    const publico = publicUser(user);
    return {
      ...publico,
      // La cédula completa nunca sale del servidor.
      cedula: cedulaEnmascarada(user.cedula),
      modulos: user.modulos,
      menu: catalogo.filter((m) => user.modulos.includes(m.id)).map(({ ambito: _ambito, ...m }) => m),
      esAdmin: user.esAdmin,
      interfaz: user.rolInfo?.interfaz ?? 'COMUNIDAD',
      rolNombre: nombreVisible(user.rolInfo, publico),
    };
  }
  async function current(req, module, renovar = true) {
    const raw = readToken(req);
    if (!raw) fail('Inicia sesión para continuar.', 401);
    const [user] = await db.query(
      'SELECT u.* FROM "Sesion" s JOIN "Usuario" u ON u.id=s."usuarioId" WHERE s.token=$1 AND s.expira>$2',
      [digest(raw), now()],
    );
    if (!user || !user.activo || !user.correoVerificado) fail('Tu sesión terminó. Vuelve a ingresar.', 401);
    await conPermisos(user);
    if (module && !user.modulos.includes(module))
      fail('No tienes permiso para acceder a este módulo.', 403);
    if (renovar) {
      const expira = Sesion.vencimiento();
      await db.query('UPDATE "Sesion" SET expira=$2 WHERE token=$1 AND expira<$2 AND expira>$3', [
        digest(raw), expira, now(),
      ]);
    }
    return user;
  }
  /** Acciones de administración: exigen el módulo Y un rol de alcance global. */
  async function admin(req, module) {
    const user = await current(req, module);
    if (!user.esAdmin) fail('Esta acción requiere una cuenta de administrador.', 403);
    return user;
  }
  async function openSession(req, res, user) {
    const token = CodigoVerificacion.token();
    await db.transaction(async (client) => {
      const [actual] = await db.query(
        'SELECT * FROM "Usuario" WHERE id=$1' + ' FOR UPDATE', [user.id], client,
      );
      if (!actual?.activo || !actual.correoVerificado || actual.passwordHash !== user.passwordHash || actual.rol !== user.rol)
        fail('Tus credenciales cambiaron. Vuelve a iniciar sesión.', 401);
      await conPermisos(user, client);
      await db.query('DELETE FROM "Sesion" WHERE expira<$1', [now()], client);
      await db.query('INSERT INTO "Sesion" (token,"usuarioId",expira) VALUES ($1,$2,$3)', [
        digest(token), user.id, Sesion.vencimiento(),
      ], client);
      await log(req, user, 'Inicio de sesión', 'Acceso a la plataforma', client);
    });
    res.cookie('suma_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });
    return perfil(user);
  }
  const perfilActualizado = async (id) => {
    const [fila] = await db.query('SELECT * FROM "Usuario" WHERE id=$1', [id]);
    return perfil(await conPermisos(fila));
  };
  /* ---------- Acceso: quien administra contenido vs. quien participa ---------- */
  const esGestion = (user) => user.rolInfo?.interfaz === 'ADMINISTRACION';
  async function gestor(req, modulo) {
    const user = await current(req, modulo);
    if (!esGestion(user)) fail('Esta acción es para el equipo que administra el contenido.', 403);
    return user;
  }
  async function participante(req, modulo) {
    const user = await current(req, modulo);
    if (esGestion(user)) fail('Esta sección es para los socios.', 403);
    return user;
  }

  return {
    readToken, listarModulos, cargarRol, esParticipante, participa, ROLES_PARTICIPANTES, permisosDe, conPermisos,
    nombreVisible, perfil, perfilActualizado, current, admin, openSession, esGestion, gestor, participante,
  };
}
