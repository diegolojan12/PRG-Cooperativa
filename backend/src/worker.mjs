import { Database } from './database.mjs';
import { crearCorreo } from './infraestructura/correo.mjs';
import { iniciarWorkerCorreo } from './infraestructura/worker-correo.mjs';

/** Proceso aparte de la API: entrega los correos. Se pueden ejecutar varios a la vez. */
const db = Database.instancia();
await db.migrar();
const correo = crearCorreo();
const detener = correo.disponible ? await iniciarWorkerCorreo({ db, correo }) : null;
console.log(detener ? 'Worker de SUMA: entregando correos.' : 'Worker de SUMA: sin SMTP configurado, no hay correos que entregar.');

// Mantiene vivo el proceso aunque no haya SMTP, para que el arranque lo trate como un servicio más.
const vivo = setInterval(() => {}, 60_000);
for (const senal of ['SIGINT', 'SIGTERM'])
  process.once(senal, async () => {
    clearInterval(vivo);
    await detener?.();
    await db.close();
  });
