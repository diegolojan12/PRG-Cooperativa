/** Parámetros globales (tabla común "Configuracion"), en PostgreSQL. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioConfiguracion} */
export function crearConfiguracionPg(db) {
  const comoObjeto = (filas) => Object.fromEntries(filas.map((x) => [x.clave, x.valor]));
  return {
    visibles: async (ocultas) => comoObjeto(await db.query('SELECT clave,valor FROM "Configuracion" WHERE clave <> ALL($1)', [ocultas])),
    /** Bloquea los parámetros hasta terminar: dos administradores no se pisan los cambios. */
    bloquear: async (tx) => comoObjeto(await db.query('SELECT clave,valor FROM "Configuracion" ORDER BY clave FOR UPDATE', [], tx)),
    cambiar: (clave, valor, tx) => db.query('UPDATE "Configuracion" SET valor=$2 WHERE clave=$1', [clave, valor], tx),
  };
}
