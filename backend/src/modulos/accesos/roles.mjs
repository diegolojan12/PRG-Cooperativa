import { fail, now, text } from '../../comun/entrada.mjs';
import { Rol } from './dominio/acceso.mjs';

export function rutasRoles({ permisosDe, db, route, cargarRol, log, admin, listarModulos }) {
  /* ---------- Roles y permisos (HU-001): CRUD sobre las tablas Rol y RolPermiso ---------- */
  const describirRol = (rol, modulos, usuarios = 0) => ({
    rol: rol.clave,
    nombre: rol.nombre,
    descripcion: rol.descripcion,
    sistema: rol.sistema,
    requiereSegundoFactor: rol.requiereSegundoFactor,
    alcanceGlobal: rol.alcanceGlobal,
    interfaz: rol.interfaz,
    modulos,
    disponibles: rol.disponibles,
    obligatorios: rol.obligatorios,
    usuarios,
  });
  route('get', '/modulos', async (req, res) => {
    await admin(req, 'roles');
    res.json(await listarModulos());
  });
  route('get', '/roles', async (req, res) => {
    await admin(req, 'roles');
    const catalogo = await listarModulos();
    const filas = await db.query('SELECT * FROM "Rol" ORDER BY sistema DESC, "creadoEn", clave');
    const permisos = await db.query('SELECT * FROM "RolPermiso"');
    const conteos = await db.query('SELECT rol, COUNT(*) AS total FROM "Usuario" GROUP BY rol');
    res.json(
      await Promise.all(
        filas.map(async (fila) => {
          const rol = await cargarRol(fila.clave, undefined, catalogo);
          return describirRol(
            rol,
            JSON.parse(permisos.find((x) => x.rol === rol.clave)?.modulos || '[]'),
            Number(conteos.find((x) => x.rol === rol.clave)?.total || 0),
          );
        }),
      ),
    );
  });
  // Lista corta para los formularios de Usuarios (no exige el módulo Roles).
  route('get', '/roles/opciones', async (req, res) => {
    await admin(req, 'usuarios');
    const filas = await db.query('SELECT * FROM "Rol" ORDER BY sistema DESC, "creadoEn", clave');
    res.json(
      filas.map((f) => {
        const r = new Rol(f);
        return { rol: r.clave, nombre: r.nombre, descripcion: r.descripcion, alcanceGlobal: r.alcanceGlobal, interfaz: r.interfaz };
      }),
    );
  });
  route('post', '/roles', async (req, res) => {
    const user = await admin(req, 'roles');
    const catalogo = await listarModulos();
    const clave = text(req.body.clave, 30, 'clave').toUpperCase();
    const rol = Rol.crear(
      {
        clave,
        nombre: text(req.body.nombre, 60, 'nombre'),
        descripcion: text(req.body.descripcion, 200, 'descripcion'),
        interfaz: req.body.interfaz,
        requiereSegundoFactor: req.body.requiereSegundoFactor,
      },
      catalogo,
    );
    const modulos = rol.validarPermisos(req.body.modulos ?? rol.obligatorios, catalogo);
    await db.transaction(async (client) => {
      const [existe] = await db.query('SELECT clave FROM "Rol" WHERE clave=$1', [rol.clave], client);
      if (existe) fail('Ya existe un rol con esa clave.', 409, { clave: 'Elige otra clave para el rol.' });
      await db.query(
        'INSERT INTO "Rol" (clave,nombre,descripcion,sistema,"requiereSegundoFactor","alcanceGlobal",interfaz,disponibles,obligatorios,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
        [rol.clave, rol.nombre, rol.descripcion, false, rol.requiereSegundoFactor, false, rol.interfaz,
          JSON.stringify(rol.disponibles), JSON.stringify(rol.obligatorios), now()],
        client,
      );
      await db.query('INSERT INTO "RolPermiso" (rol,modulos) VALUES ($1,$2)', [rol.clave, JSON.stringify(modulos)], client);
      await log(req, user, 'Rol creado', `Rol ${rol.clave}: ${rol.nombre}`, client, {
        datos: { rol: rol.clave, interfaz: rol.interfaz, nuevo: modulos },
      });
    });
    res.status(201).json(describirRol(rol, modulos));
  });
  route('put', '/roles/:rol', async (req, res) => {
    const user = await admin(req, 'roles');
    const clave = req.params.rol;
    const catalogo = await listarModulos();
    await db.transaction(async (client) => {
      const rol = await cargarRol(clave, client, catalogo);
      if (!rol) fail('Rol no encontrado.', 404);
      const modulos = rol.validarPermisos(req.body.modulos, catalogo);
      const antes = await permisosDe(clave, client);
      await db.query(
        'INSERT INTO "RolPermiso" (rol,modulos) VALUES ($1,$2) ON CONFLICT (rol) DO UPDATE SET modulos=$2',
        [clave, JSON.stringify(modulos)],
        client,
      );
      if (req.body.nombre !== undefined || req.body.descripcion !== undefined) {
        const nombre = req.body.nombre === undefined ? rol.nombre : text(req.body.nombre, 60, 'nombre');
        if (nombre.length < 3) fail('El nombre del rol no es válido.', 400, { nombre: 'Escribe entre 3 y 60 caracteres.' });
        await db.query('UPDATE "Rol" SET nombre=$2,descripcion=$3 WHERE clave=$1', [
          clave, nombre, req.body.descripcion === undefined ? rol.descripcion : text(req.body.descripcion, 200, 'descripcion'),
        ], client);
      }
      await log(req, user, 'Permisos actualizados', `Rol ${clave}: ${modulos.join(', ')}`, client, {
        datos: { rol: clave, anterior: antes, nuevo: modulos },
      });
    });
    res.json({ ok: true });
  });
  route('delete', '/roles/:rol', async (req, res) => {
    const user = await admin(req, 'roles');
    const clave = req.params.rol;
    await db.transaction(async (client) => {
      const rol = await cargarRol(clave, client);
      if (!rol) fail('Rol no encontrado.', 404);
      if (rol.sistema) fail('Los roles del sistema no se pueden eliminar.', 409);
      const [enUso] = await db.query('SELECT COUNT(*) AS total FROM "Usuario" WHERE rol=$1', [clave], client);
      if (Number(enUso.total) > 0) fail('Reasigna a las personas de este rol antes de eliminarlo.', 409);
      await db.query('DELETE FROM "RolPermiso" WHERE rol=$1', [clave], client);
      await db.query('DELETE FROM "Rol" WHERE clave=$1', [clave], client);
      await log(req, user, 'Rol eliminado', `Rol ${clave}: ${rol.nombre}`, client, { datos: { rol: clave } });
    });
    res.json({ ok: true });
  });
}
