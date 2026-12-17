/** Formato de los errores de la API y traducción de los fallos de PostgreSQL (guía §8.3). */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { Database } from '../src/database.mjs';
import { createApi } from '../src/api.mjs';
import { BaseClientesMemoria } from '../src/infraestructura/base-clientes.mjs';
import { DUPLICADOS, traducirErrorBd } from '../src/infraestructura/errores-bd.mjs';
import { baseAislada } from './aislamiento-pg.mjs';

let aislada, db, api, app;
before(async () => {
  for (const clave of ['SMTP_SERVICE', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_ACCESS_TOKEN', 'SUMA_ADMIN_DEMO_EMAIL']) delete process.env[clave];
  Object.assign(process.env, { SEED_DEMO: 'true', ENABLE_DEV_RESET_LINK: 'true', NODE_ENV: 'test' });
  aislada = await baseAislada();
  db = new Database(aislada.url, { esquema: aislada.esquema });
  api = await createApi(db, { baseClientes: new BaseClientesMemoria(), programar: false });
  app = express().use('/api/v1', api.router);
});
after(async () => {
  await db.close();
  await aislada.limpiar();
});

void test('todo error sale como application/problem+json, sin detalles internos y sin guardarse en caché', async () => {
  const noExiste = await request(app).get('/api/v1/nada');
  assert.equal(noExiste.status, 404);
  assert.match(noExiste.headers['content-type'], /^application\/problem\+json/);
  assert.equal(noExiste.headers['cache-control'], 'no-store');
  assert.deepEqual(noExiste.body, { type: 'about:blank', title: 'Not Found', status: 404, detail: 'Ruta no encontrada.' });

  const malJson = await request(app).post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{mal');
  assert.equal(malJson.status, 400);
  assert.equal(malJson.body.detail, 'El contenido enviado no es un JSON válido.');
});

void test('un fallo inesperado da 500 con identificador; una base caída da 503 y cuándo reintentar', async (t) => {
  const registro = t.mock.method(console, 'error', () => undefined);
  const consulta = t.mock.method(db, 'query', () => Promise.reject(new Error('detalle interno')));
  const inesperado = await request(app).get('/api/v1/health');
  assert.equal(inesperado.status, 500);
  assert.doesNotMatch(JSON.stringify(inesperado.body), /detalle interno/);
  const id = inesperado.body.instance.replace('urn:uuid:', '');
  assert.ok(registro.mock.calls.some(({ arguments: [linea] }) => linea.includes(id)), 'el identificador está en el registro');

  consulta.mock.mockImplementation(() => Promise.reject(Object.assign(new Error('connect'), { code: 'ECONNREFUSED' })));
  const caida = await request(app).get('/api/v1/health');
  assert.equal(caida.status, 503);
  assert.equal(caida.headers['retry-after'], '30');
});

void test('cada restricción de la base tiene su mensaje; las desconocidas no se culpan al correo', async () => {
  const de = (code, constraint) => traducirErrorBd(Object.assign(new Error('x'), { code, constraint }));
  assert.deepEqual(Object.keys(de('23505', 'usuario_correo_indice').campos), ['correo']);
  assert.deepEqual(Object.keys(de('23505', 'usuario_cedula_indice').campos), ['cedula']);
  const otra = de('23505', 'otra_cosa');
  assert.equal(otra.status, 409);
  assert.doesNotMatch(otra.message, /correo/);
  assert.equal(de('23503').status, 409);
  assert.equal(de('23514').status, 400);
  assert.equal(de('40P01').status, 503);
  assert.equal(de('42601').status, undefined, 'un error de SQL es un defecto: queda como 500');

  const indices = new Set((await db.queryRaw(
    'SELECT indexname FROM pg_indexes WHERE schemaname=$1', [aislada.esquema])).map((f) => f.indexname));
  assert.deepEqual(Object.keys(DUPLICADOS).filter((nombre) => !indices.has(nombre)), [], 'nombres que ya no existen en la base');
});

void test('lo público que casi no cambia se guarda en caché; lo personal, nunca', async () => {
  assert.equal((await request(app).get('/api/v1/auth/provincias')).headers['cache-control'], 'public, max-age=86400');
  assert.equal((await request(app).get('/api/v1/convenios')).headers['cache-control'], 'public, max-age=300');
  const aviso = await request(app).get('/api/v1/auth/aviso-privacidad');
  assert.equal(aviso.headers['cache-control'], 'no-cache');
  const igual = await request(app).get('/api/v1/auth/aviso-privacidad').set('If-None-Match', aviso.headers.etag);
  assert.equal(igual.status, 304);
  assert.equal((await request(app).get('/api/v1/auth/me')).headers['cache-control'], 'no-store');
});

void test('RNF-14: los correos fallidos avisan al administrador en el panel y se pueden reenviar', async () => {
  const { entregaCorreos } = api;
  assert.equal(await entregaCorreos.avisarFallos(), 0, 'sin fallos no hay avisos');
  await db.queryRaw(`INSERT INTO "CorreoPendiente" (destinatario,asunto,cuerpo,estado,intentos,causa,"terminadoEn") VALUES
    ('x','Aviso','x','FALLIDO',4,'EAUTH',now()), (NULL,'Código',NULL,'FALLIDO',4,'EAUTH',now())`);
  assert.ok((await entregaCorreos.avisarFallos()) >= 1);
  assert.equal(await entregaCorreos.avisarFallos(), 0, 'un solo aviso al día');

  const entrar = async (correo) => {
    const agente = request.agent(app);
    const r = await agente.post('/api/v1/auth/login').send({ correo, clave: 'Suma2026!' });
    if (r.body.desafioId) await agente.post('/api/v1/auth/2fa').send({ desafioId: r.body.desafioId, codigo: r.body.devCodigo });
    return agente;
  };
  const admin = await entrar('admin@suma.ec');
  const aviso = (await admin.get('/api/v1/notificaciones')).body.find((n) => n.titulo === 'Correos sin entregar');
  assert.match(aviso.mensaje, /2 correos .* rechazó la cuenta/);
  assert.equal((await admin.get('/api/v1/correos/estado')).body.reenviables, 1, 'el que ya no tiene contenido no se puede reenviar');
  assert.deepEqual((await admin.post('/api/v1/correos/reenviar')).body, { reenviados: 1 });
  assert.equal((await admin.get('/api/v1/correos/estado')).body.reenviables, 0);
  assert.equal((await (await entrar('socio@suma.ec')).get('/api/v1/correos/estado')).status, 403);
});
