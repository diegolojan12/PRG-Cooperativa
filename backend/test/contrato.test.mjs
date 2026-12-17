import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import express from 'express';
import request from 'supertest';
import { Database } from '../src/database.mjs';
import { createApi } from '../src/api.mjs';
import { BaseClientesMemoria } from '../src/infraestructura/base-clientes.mjs';
import { crearAppCooperativa } from '../cooperativa-api/app.mjs';
import { baseAislada } from './aislamiento-pg.mjs';

const leer = (archivo) => JSON.parse(readFileSync(new URL('../../docs/' + archivo, import.meta.url), 'utf8'));
const operaciones = (contrato) =>
  Object.entries(contrato.paths).flatMap(([ruta, metodos]) =>
    Object.entries(metodos).map(([metodo, operacion]) => ({ clave: metodo + ' ' + ruta, metodo, ruta, ...operacion })));

void test('el contrato OpenAPI coincide con las rutas de la API y con las que exigen sesión', async () => {
  const aislada = await baseAislada();
  const db = new Database(aislada.url, { esquema: aislada.esquema });
  try {
    const api = await createApi(db, { baseClientes: new BaseClientesMemoria(), programar: false });
    const reales = api.router.stack
      .filter((capa) => capa.route)
      .flatMap(({ route }) => Object.keys(route.methods).map((m) => m + ' ' + route.path.replace(/:(\w+)/g, '{$1}')));
    const contrato = operaciones(leer('openapi.json'));
    assert.deepEqual(contrato.map((o) => o.clave).toSorted(), reales.toSorted(), 'agrega o quita la ruta en docs/openapi.json');
    assert.equal(new Set(contrato.map((o) => o.operationId)).size, contrato.length);

    const servidor = express().use('/api/v1', api.router).listen(0, '127.0.0.1');
    await new Promise((listo) => servidor.once('listening', listo));
    const diferencias = [];
    for (const { clave, metodo, ruta, security } of contrato) {
      const { status } = await request(servidor)[metodo]('/api/v1' + ruta.replace(/\{\w+\}/g, '1'));
      const exige = security.length > 0 && !security.some((s) => !Object.keys(s).length);
      const sinSesion = status === 401 && clave !== 'post /auth/2fa'; // 2fa responde 401 por el código, no por la sesión
      if (sinSesion !== exige) diferencias.push(`${clave} respondió ${status} sin sesión`);
    }
    await new Promise((listo) => servidor.close(listo));
    assert.deepEqual(diferencias, []);
  } finally {
    await db.close();
    await aislada.limpiar();
  }
});

void test('el contrato de la Cooperativa coincide con la simulación y exige la clave', async () => {
  const app = crearAppCooperativa({ filas: () => Promise.resolve([]) }, { clave: 'clave-de-prueba' });
  const v1 = app.router.stack
    .map((capa) => capa.handle.stack)
    .find((capas) => capas?.some((capa) => capa.route?.path === '/salud'));
  const reales = v1
    .filter((capa) => capa.route)
    .flatMap(({ route }) => Object.keys(route.methods).map((m) => m + ' ' + route.path.replace(/:(\w+)/g, '{$1}')));
  const contrato = operaciones(leer('openapi-cooperativa.json'));
  assert.deepEqual(contrato.map((o) => o.clave).toSorted(), reales.toSorted());
  for (const { clave, metodo, ruta, security } of contrato) {
    const { status } = await request(app)[metodo]('/v1' + ruta.replace(/\{\w+\}/g, '1'));
    assert.equal(status, security?.length === 0 ? 200 : 401, clave);
  }
});
