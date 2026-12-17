import { Database } from '../src/database.mjs';
import { BandejaCorreo } from '../src/infraestructura/bandeja-correo.mjs';

/** Vuelve a poner en la bandeja los correos que agotaron sus intentos y todavía sirven. */
const db = new Database();
try {
  console.log(`${await new BandejaCorreo(db).reprocesar()} correos vuelven a la bandeja. El worker los enviara en segundos.`);
} finally {
  await db.close();
}
