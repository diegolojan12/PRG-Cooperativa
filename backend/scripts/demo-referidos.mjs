/**
 * Datos de prueba del seguimiento de referidos (solo desarrollo). Idempotente: se puede ejecutar varias veces.
 * Jorge Loján (jorge@suma.ec) y María López (maria@suma.ec), clave Suma2026!, van en "Cuenta en revisión".
 * El arranque con SEED_DEMO=true ya los carga; este script sirve para hacerlo a mano.
 */
import { Database } from '../src/database.mjs';

if (process.env.NODE_ENV === 'production') throw new Error('Los datos demo solo se crean en desarrollo.');

const db = new Database();
try {
  await db.init();
  await db.sembrarReferidosDemo();
  console.log('Listo: jorge@suma.ec y maria@suma.ec (clave Suma2026!) están en "Cuenta en revisión".');
} finally {
  await db.close();
}
