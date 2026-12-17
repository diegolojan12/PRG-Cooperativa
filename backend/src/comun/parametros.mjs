/** Lectura de los parámetros globales (tabla Configuracion). */

export function crearParametros({ db }) {
  const ajustes = async (claves, client) =>
    Object.fromEntries(
      (await db.query('SELECT clave,valor FROM "Configuracion" WHERE clave = ANY($1)', [claves], client)).map((x) => [x.clave, x.valor]),
    );
  const setting = async (clave) =>
    (await db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', [clave]))[0]?.valor;

  return { ajustes, setting };
}
