import { Database } from '../src/database.mjs';
import { iniciarWorkerCorreo } from '../src/infraestructura/worker-correo.mjs';

/** Worker en otro proceso que se queda a mitad de un envío, para poder apagarlo de golpe. */
const db = new Database(process.argv[2], { esquema: process.argv[3] });
const correo = { sendMail: () => { process.send('enviando'); return new Promise(() => {}); } };
await iniciarWorkerCorreo({ db, correo, revisarMs: 100, bloqueoMs: 1_500 });
