import { Database } from '../src/database.mjs';

/** Vuelve a poner en la bandeja los correos que agotaron sus intentos y todavía sirven. */
const db = new Database();
try {
  const filas = await db.queryRaw(
    `UPDATE "CorreoPendiente" SET estado='PENDIENTE',"terminadoEn"=NULL
      WHERE estado='FALLIDO' AND cuerpo IS NOT NULL AND (vence IS NULL OR vence>now()) RETURNING id`,
  );
  console.log(`${filas.length} correos vuelven a la bandeja. El worker los enviara en segundos.`);
} finally {
  await db.close();
}
