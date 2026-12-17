import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as esperar } from 'node:timers/promises';
import { Database } from '../src/database.mjs';
import { BandejaCorreo } from '../src/infraestructura/bandeja-correo.mjs';
import { iniciarWorkerCorreo } from '../src/infraestructura/worker-correo.mjs';
import { baseAislada } from './aislamiento-pg.mjs';

void test('RNF-14: cola de correos con BullMQ sobre PostgreSQL', async (t) => {
  const clave = process.env.SUMA_DATA_KEY;
  process.env.SUMA_DATA_KEY = 'ab'.repeat(32);
  const aislada = await baseAislada();
  const db = new Database(aislada.url, { esquema: aislada.esquema });
  const bandeja = new BandejaCorreo(db);
  const mensaje = { to: 'persona@example.com', subject: 'Aviso', text: 'Contenido privado 123456' };
  const filas = () => db.queryRaw('SELECT * FROM "CorreoPendiente" ORDER BY "creadoEn"');
  const limpiar = () => db.queryRaw('DELETE FROM "CorreoPendiente"');
  const hasta = async (condicion, ms = 20_000) => {
    const limite = Date.now() + ms;
    while (!(await condicion())) {
      if (Date.now() > limite) assert.fail('No se cumplió a tiempo: ' + condicion);
      await esperar(50);
    }
  };
  const terminados = (estado, n = 1) => hasta(async () => (await filas()).filter((f) => f.estado === estado).length === n);
  const trabajar = (sendMail, opciones = {}) =>
    iniciarWorkerCorreo({ db, correo: { sendMail }, revisarMs: 50, esperar: () => 100, bloqueoMs: 1_500, avisar: () => {}, ...opciones });
  try {
    await db.migrar();

    await t.test('se guarda cifrado y solo si la operación se confirma', async () => {
      await assert.rejects(db.transaction(async (client) => {
        await bandeja.guardar(mensaje, {}, client);
        throw new Error('la operación falló');
      }));
      assert.equal((await filas()).length, 0, 'sin operación no hay correo');
      await db.transaction((client) => bandeja.guardar(mensaje, {}, client));
      const [fila] = await filas();
      assert.match(fila.destinatario, /^aes:v1:/);
      assert.match(fila.cuerpo, /^aes:v1:/);
    });

    await t.test('con el worker apagado no se pierde: lo envía al encenderse y borra el contenido', async () => {
      const enviados = [];
      const detener = await trabajar(async (m) => { enviados.push(m); return { messageId: 'prov-1' }; });
      await terminados('ENVIADO');
      await detener();
      assert.equal(enviados.length, 1);
      assert.equal(enviados[0].to, mensaje.to);
      assert.equal(enviados[0].text, mensaje.text);
      const [fila] = await filas();
      assert.deepEqual([fila.destinatario, fila.cuerpo, fila.mensajeId, fila.intentos], [null, null, 'prov-1', 1]);
      await limpiar();
    });

    await t.test('el worker se apaga a mitad de un envío y otro lo retoma', async () => {
      await bandeja.guardar(mensaje);
      const hijo = fork(new URL('./worker-hijo.mjs', import.meta.url), [aislada.url, aislada.esquema]);
      await once(hijo, 'message');
      hijo.kill('SIGKILL');
      await once(hijo, 'exit');
      const enviados = [];
      const detener = await trabajar(async (m) => { enviados.push(m); });
      await terminados('ENVIADO');
      await detener();
      assert.equal(enviados.length, 1);
      await limpiar();
    });

    await t.test('si el proveedor falla, reintenta; al agotarse avisa y se puede reprocesar', async () => {
      let fallos = 2, intentos = 0;
      const avisos = [];
      const proveedor = async () => {
        intentos++;
        if (fallos-- > 0) throw Object.assign(new Error('rechazo de persona@example.com'), { code: 'ECONNECTION' });
      };
      const detener = await trabajar(proveedor, { avisar: (m) => avisos.push(m) });
      await bandeja.guardar(mensaje);
      await terminados('ENVIADO');
      assert.equal(intentos, 3);
      await limpiar();

      fallos = 4;
      intentos = 0;
      await bandeja.guardar(mensaje);
      await terminados('FALLIDO');
      assert.equal(intentos, 4, 'el primero y tres reintentos');
      const [fila] = await filas();
      assert.deepEqual([fila.causa, fila.intentos], ['ECONNECTION', 4]);
      assert.equal(avisos.length, 1);
      assert.ok(!avisos[0].includes('persona@example.com'));
      assert.deepEqual(await bandeja.estado(), { atrasados: 0, fallidosHoy: 1, reenviables: 1, causa: 'ECONNECTION' });
      assert.equal(await bandeja.reprocesar(), 1);
      await terminados('ENVIADO');
      await detener();
      await limpiar();
    });

    await t.test('no envía códigos vencidos ni sustituidos', async () => {
      await bandeja.guardar(mensaje, { vence: new Date(Date.now() - 1000).toISOString() });
      await bandeja.guardar(mensaje, { vence: new Date(Date.now() + 60_000).toISOString(), vigencia: ['DOS_FACTOR', 'ya-no-existe'] });
      let enviados = 0;
      const detener = await trabajar(async () => { enviados++; });
      await terminados('VENCIDO', 2);
      await detener();
      assert.equal(enviados, 0);
      assert.ok((await filas()).every((f) => f.cuerpo === null && f.destinatario === null));
      await limpiar();
    });

    await t.test('dos workers a la vez y la cola vaciada: cada correo sale una sola vez', async () => {
      for (let i = 0; i < 60; i++) await bandeja.guardar({ ...mensaje, text: 'correo ' + i });
      // Como si la cola se hubiera perdido o mudado (por ejemplo, a Redis) con todo ya encolado.
      await db.queryRaw(`UPDATE "CorreoPendiente" SET estado='ENCOLADO'`);
      const enviados = [];
      const proveedor = async (m) => { await esperar(5); enviados.push(m.text); };
      const detener = await Promise.all([trabajar(proveedor), trabajar(proveedor)]);
      await terminados('ENVIADO', 60);
      await Promise.all(detener.map((d) => d()));
      assert.equal(enviados.length, 60);
      assert.equal(new Set(enviados).size, 60);
      assert.equal((await bandeja.estado()).atrasados, 0);
    });
  } finally {
    await db.close();
    await aislada.limpiar();
    if (clave === undefined) delete process.env.SUMA_DATA_KEY;
    else process.env.SUMA_DATA_KEY = clave;
  }
});
