/** Datos de los archivos subidos, en PostgreSQL. El contenido lo guarda el puerto de almacenamiento. */

/** @returns {import('../aplicacion/puertos.mjs').RepositorioArchivos} */
export function crearArchivosPg(db) {
  return {
    async crear({ nombre, tipo, tamano, clave, por, fecha }) {
      const [fila] = await db.query(
        'INSERT INTO "Archivo" (nombre,tipo,tamano,clave,"creadoPor","creadoEn") VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,nombre,tipo,tamano',
        [nombre, tipo, tamano, clave, por, fecha],
      );
      return fila;
    },
    async porId(id) {
      return (await db.query('SELECT * FROM "Archivo" WHERE id=$1', [id]))[0];
    },
  };
}
