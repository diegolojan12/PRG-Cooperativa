import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { Database } from '../src/database.mjs';
import { createApi } from '../src/api.mjs';
import { BaseClientesMemoria } from '../src/infraestructura/base-clientes.mjs';
import { baseAislada } from './aislamiento-pg.mjs';

void test('RF-39: avisos en vivo por SSE con PostgreSQL', { timeout: 120_000 }, async (t) => {
  for (const k of Object.keys(process.env)) if (k.startsWith('SMTP_')) delete process.env[k];
  Object.assign(process.env, { SEED_DEMO: 'true', NODE_ENV: 'test', ENABLE_DEV_RESET_LINK: 'true' });
  const aislada = await baseAislada();
  const bases = [1, 2].map(() => new Database(aislada.url, { esquema: aislada.esquema }));
  const apis = [];
  const servidores = [];
  const abiertas = [];
  try {
    for (const db of bases) {
      const api = await createApi(db, { baseClientes: new BaseClientesMemoria(), programar: false, avisos: { latidoMs: 200, reintentoMs: 100 } });
      apis.push(api);
      const servidor = express().use('/api/v1', api.router).listen(0, '127.0.0.1');
      await new Promise((listo) => servidor.once('listening', listo));
      servidores.push(servidor);
    }
    const [db] = bases;
    const url = (n) => `http://127.0.0.1:${servidores[n].address().port}/api/v1/notificaciones/eventos`;
    const entrar = async (correo) => {
      const r = await request(servidores[0]).post('/api/v1/auth/login').send({ correo, clave: 'Suma2026!' });
      assert.equal(r.status, 200);
      return r.headers['set-cookie'][0].split(';')[0];
    };
    const abrir = async (cookie, n = 0) => {
      const control = new AbortController();
      const r = await fetch(url(n), { headers: { cookie }, signal: control.signal });
      const c = { r, texto: '', fin: false, cortar: () => control.abort() };
      if (r.ok) {
        abiertas.push(c);
        void (async () => { for await (const b of r.body) c.texto += Buffer.from(b).toString(); })().catch(() => {}).finally(() => (c.fin = true));
      } else c.cuerpo = await r.json();
      return c;
    };
    const avisos = (c) => c.texto.split('data: nuevo').length - 1;
    const hasta = async (condicion, ms = 5_000) => {
      for (const limite = Date.now() + ms; !condicion(); await new Promise((r) => setTimeout(r, 10)))
        if (Date.now() > limite) assert.fail('No se cumplió a tiempo: ' + condicion);
    };
    const idDe = async (cookie) => (await request(servidores[0]).get('/api/v1/auth/me').set('Cookie', cookie)).body.id;
    const crear = (id, client) =>
      db.query('INSERT INTO "Notificacion" ("usuarioId",titulo,mensaje,fecha) VALUES ($1,$2,$3,$4)', [id, 'Aviso privado', 'x', new Date().toISOString()], client);

    const socio = await entrar('socio@suma.ec');
    const gestor = await entrar('gestor@suma.ec');
    const idSocio = await idDe(socio);

    await t.test('avisa solo a su destinatario, en todas las copias de la API y sin el contenido', async () => {
      const [a, b, ajeno] = [await abrir(socio, 0), await abrir(socio, 1), await abrir(gestor, 0)];
      assert.match(a.r.headers.get('content-type'), /^text\/event-stream/);
      const inicio = performance.now();
      await crear(idSocio);
      await hasta(() => avisos(a) === 1 && avisos(b) === 1);
      t.diagnostic(`aviso recibido en ${Math.round(performance.now() - inicio)} ms`);
      assert.equal(avisos(ajeno), 0);
      assert.doesNotMatch(a.texto, /privado/);
      for (const c of [a, b, ajeno]) c.cortar();
      await hasta(() => apis.every((api) => api.avisosEnVivo.abiertas === 0));
    });

    await t.test('no avisa si la operación se revierte', async () => {
      const a = await abrir(socio);
      await assert.rejects(db.transaction(async (client) => { await crear(idSocio, client); throw new Error('falló'); }));
      await crear(idSocio);
      await hasta(() => avisos(a) >= 1);
      assert.equal(avisos(a), 1);
      a.cortar();
    });

    await t.test('si PostgreSQL corta la conexión, vuelve a escuchar y pide revisar la bandeja', async () => {
      const a = await abrir(socio);
      await db.query(`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE query='LISTEN suma_notificaciones' AND pid<>pg_backend_pid() AND application_name=$1`, [aislada.esquema]);
      await hasta(() => avisos(a) >= 1);
      const antes = avisos(a);
      await crear(idSocio);
      await hasta(() => avisos(a) > antes);
      a.cortar();
    });

    await t.test('exige sesión, limita las pestañas y se cierra al terminar la sesión', async () => {
      assert.equal((await abrir('')).r.status, 401);
      const otra = await entrar('socio@suma.ec');
      await hasta(() => apis[0].avisosEnVivo.abiertas === 0);
      const cinco = [];
      for (let i = 0; i < 5; i++) cinco.push(await abrir(otra));
      const sexta = await abrir(otra);
      assert.equal(sexta.r.status, 429);
      await request(servidores[0]).post('/api/v1/auth/logout').set('Cookie', otra).expect(200);
      await hasta(() => cinco.every((c) => c.fin));
      assert.equal((await abrir(otra)).r.status, 401);
    });
  } finally {
    for (const c of abiertas) c.cortar();
    for (const api of apis) await api.detener();
    for (const s of servidores) { s.closeAllConnections(); s.close(); }
    for (const db of bases) await db.close();
    await aislada.limpiar();
  }
});
