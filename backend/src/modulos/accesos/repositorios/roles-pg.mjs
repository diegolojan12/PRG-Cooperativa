/** Roles, módulos y permisos (HU-001, HU-002), en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioRoles} */
export function crearRolesPg(db) {
  return {
    modulos: (tx) => db.query('SELECT * FROM "Modulo" ORDER BY orden', [], tx),
    async rol(clave, tx) {
      return (await db.query('SELECT * FROM "Rol" WHERE clave=$1', [clave], tx))[0];
    },
    todos: () => db.query('SELECT * FROM "Rol" ORDER BY sistema DESC, "creadoEn", clave'),
    async permisosDe(clave, tx) {
      return JSON.parse((await db.query('SELECT modulos FROM "RolPermiso" WHERE rol=$1', [clave], tx))[0]?.modulos || '[]');
    },
    /** Módulos de cada rol y cuántas personas lo tienen. */
    async resumen() {
      const permisos = await db.query('SELECT * FROM "RolPermiso"');
      const conteos = await db.query('SELECT rol, COUNT(*)::int AS total FROM "Usuario" GROUP BY rol');
      return {
        permisos: (clave) => JSON.parse(permisos.find((x) => x.rol === clave)?.modulos || '[]'),
        personas: (clave) => conteos.find((x) => x.rol === clave)?.total ?? 0,
      };
    },
    async crear(rol, modulos, fecha, tx) {
      await db.query(
        'INSERT INTO "Rol" (clave,nombre,descripcion,sistema,"requiereSegundoFactor","alcanceGlobal",interfaz,disponibles,obligatorios,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
        [rol.clave, rol.nombre, rol.descripcion, false, rol.requiereSegundoFactor, false, rol.interfaz, JSON.stringify(rol.disponibles), JSON.stringify(rol.obligatorios), fecha], tx,
      );
      await db.query('INSERT INTO "RolPermiso" (rol,modulos) VALUES ($1,$2)', [rol.clave, JSON.stringify(modulos)], tx);
    },
    guardarPermisos: (clave, modulos, tx) =>
      db.query('INSERT INTO "RolPermiso" (rol,modulos) VALUES ($1,$2) ON CONFLICT (rol) DO UPDATE SET modulos=$2', [clave, JSON.stringify(modulos)], tx),
    renombrar: (clave, nombre, descripcion, tx) => db.query('UPDATE "Rol" SET nombre=$2,descripcion=$3 WHERE clave=$1', [clave, nombre, descripcion], tx),
    personasCon: async (clave, tx) => (await db.query('SELECT COUNT(*)::int AS total FROM "Usuario" WHERE rol=$1', [clave], tx))[0].total,
    async eliminar(clave, tx) {
      await db.query('DELETE FROM "RolPermiso" WHERE rol=$1', [clave], tx);
      await db.query('DELETE FROM "Rol" WHERE clave=$1', [clave], tx);
    },
  };
}
