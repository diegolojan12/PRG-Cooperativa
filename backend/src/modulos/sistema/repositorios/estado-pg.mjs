/** Comprueba que PostgreSQL responde; lo usa la ruta de salud. */
export const crearEstadoPg = (db) => ({ comprobar: () => db.query('SELECT 1 AS ok') });
