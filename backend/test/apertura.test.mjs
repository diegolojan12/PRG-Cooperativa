import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SimuladorAperturaCuentas, cedulaValida } from '../src/infraestructura/apertura-cuentas.mjs';
import { BaseClientesCsv } from '../src/infraestructura/base-clientes.mjs';

// Simulador de apertura de cuentas: no necesita PostgreSQL, trabaja con archivos temporales.
const formulario = (datos = {}) => ({
  nombre: 'Lucía',
  apellidos: 'Celi Merino',
  cedula: '1104680135',
  correo: 'lucia.celi@example.com',
  telefono: '0991234567',
  agencia: 'MATRIZ',
  producto: 'Ahorro',
  productoAhorro: 'Mi Ahorro Programado',
  comentarios: 'Quiero abrir mi cuenta.',
  tratamientoDatos: 'SI',
  noSoyRobot: true,
  ...datos,
});

void test('Simulador de apertura: espera, aprobación y alta en la base de cuentas activas', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'suma-apertura-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const rutaCuentas = join(dir, 'cuentas.csv');
  await writeFile(
    rutaCuentas,
    'Número de cuenta,Nombre,Apellidos,Cédula,Dirección de correo electrónico,Cuenta Activa\n' +
      '410000001,Ana,Ríos,1710034065,ana.rios@example.com,Sí\n',
  );
  let ahora = new Date('2026-12-03T10:00:00Z');
  const sim = new SimuladorAperturaCuentas({
    rutaCuentas,
    rutaSolicitudes: join(dir, 'solicitudes.json'),
    esperaMs: 60_000,
    reloj: () => ahora,
  });
  const base = new BaseClientesCsv(rutaCuentas);

  await t.test('cédula ecuatoriana con dígito verificador', () => {
    assert.equal(cedulaValida('1104680135'), true);
    assert.equal(cedulaValida('1104680136'), false);
    assert.equal(cedulaValida('9904680135'), false);
  });

  await t.test('en la demostración basta una cédula de 10 dígitos', async () => {
    await assert.rejects(sim.solicitar(formulario({ cedula: '12345' })), (e) => !!e.campos.cedula);
    await assert.rejects(sim.solicitar(formulario({ cedula: '1150124951', tratamientoDatos: 'NO' })), (e) => {
      assert.equal(e.campos.cedula, undefined, 'no exige el dígito verificador');
      return true;
    });
  });

  await t.test('valida los campos del formulario de la Cooperativa', async () => {
    await assert.rejects(sim.solicitar(formulario({ tratamientoDatos: 'NO', telefono: '123', noSoyRobot: false })), (e) => {
      assert.ok(e.campos.tratamientoDatos && e.campos.telefono && e.campos.noSoyRobot);
      return true;
    });
    await assert.rejects(sim.solicitar(formulario({ correo: 'ana.rios@example.com' })), (e) => e.status === 409);
  });

  let id;
  await t.test('la solicitud queda Recibida, pasa a En verificación y se aprueba al vencer la espera', async () => {
    const s = await sim.solicitar(formulario());
    id = s.id;
    assert.equal(s.estado, 'RECIBIDA');
    assert.equal(s.segundosRestantes, 60);
    assert.equal(s.cedula, undefined, 'la vista pública no expone la cédula');
    await assert.rejects(sim.solicitar(formulario()), (e) => e.status === 409, 'no se duplica la solicitud');
    assert.equal((await base.buscarPorCorreo('lucia.celi@example.com')).cliente, null);

    ahora = new Date(ahora.getTime() + 25_000);
    assert.equal((await sim.consultar(id)).estado, 'EN_VERIFICACION');

    ahora = new Date(ahora.getTime() + 40_000);
    const [aprobada] = await sim.procesar();
    assert.equal(aprobada.correo, 'lucia.celi@example.com');
    assert.match(aprobada.numero, /^\d{10}$/, 'número de 10 dígitos, vinculable en SUMA');
    const final = await sim.consultar(id);
    assert.equal(final.estado, 'APROBADA');
    assert.match(final.numeroCuenta, /^••••\d{4}$/);
    assert.deepEqual(await sim.procesar(), [], 'se aprueba una sola vez');
  });

  await t.test('la cuenta aprobada queda activa en el CSV que consulta SUMA', async () => {
    const csv = await readFile(rutaCuentas, 'utf8');
    assert.match(csv, /Lucía,Celi Merino,1104680135,lucia\.celi@example\.com/);
    assert.deepEqual((await base.buscarPorCorreo('LUCIA.CELI@example.com')).cliente, { activa: true });
  });
});

void test('Flujo completo: el referido abre su cuenta en el simulador y pasa a Referido exitoso', async (t) => {
  const express = (await import('express')).default;
  const request = (await import('supertest')).default;
  const { Database } = await import('../src/database.mjs');
  const { createApi } = await import('../src/api.mjs');
  const { baseAislada } = await import('./aislamiento-pg.mjs');
  for (const clave of ['SMTP_SERVICE', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_ACCESS_TOKEN']) delete process.env[clave];
  process.env.SEED_DEMO = 'true';
  process.env.NODE_ENV = 'test';
  process.env.ENABLE_DEV_RESET_LINK = 'true';

  const dir = await mkdtemp(join(tmpdir(), 'suma-apertura-api-'));
  const rutaCuentas = join(dir, 'cuentas.csv');
  await writeFile(rutaCuentas, 'Número de cuenta,Nombre,Apellidos,Cédula,Dirección de correo electrónico,Cuenta Activa\n');
  let ahora = new Date();
  const simulador = new SimuladorAperturaCuentas({
    rutaCuentas, rutaSolicitudes: join(dir, 'solicitudes.json'), esperaMs: 30_000, reloj: () => ahora,
  });
  const aislada = await baseAislada();
  const db = new Database(aislada.url, { esquema: aislada.esquema });
  t.after(async () => {
    await db.close();
    await aislada.limpiar();
    await rm(dir, { recursive: true, force: true });
  });
  const api = await createApi(db, { baseClientes: new BaseClientesCsv(rutaCuentas), simuladorApertura: simulador, programar: false });
  const app = express();
  app.set('trust proxy', true);
  app.use('/api', api.router);

  const socio = request.agent(app);
  assert.equal((await socio.post('/api/auth/login').send({ correo: 'socio@suma.ec', clave: 'Suma2026!' })).status, 200);
  const codigo = (await socio.post('/api/referidos/mi-codigo').send({})).body.codigo;
  const alta = await request(app).post('/api/auth/register').set('X-Forwarded-For', '10.77.0.1').send({
    nombre: 'Lucía Celi', correo: 'lucia.celi@example.com', celular: '0991234567', provincia: 'Loja',
    codigoReferido: codigo, clave: 'Valida2026!', confirmacionClave: 'Valida2026!', aceptaTerminos: true, versionAviso: '0.1',
  });
  assert.equal(alta.status, 201, JSON.stringify(alta.body));
  assert.equal((await request(app).post('/api/auth/confirmar-correo').send({ token: alta.body.token, codigo: alta.body.devCodigo })).status, 200);
  const referido = async () =>
    (await db.query('SELECT estado FROM "Referido" WHERE "usuarioId"=(SELECT id FROM "Usuario" WHERE nombre=$1)', ['Lucía Celi']))[0];
  assert.equal((await referido()).estado, 'EN_REVISION');

  const opciones = (await request(app).get('/api/apertura/opciones')).body;
  assert.equal(opciones.esperaSegundos, 30);
  const solicitud = await request(app).post('/api/apertura/solicitudes').set('X-Forwarded-For', '10.77.0.2').send(formulario());
  assert.equal(solicitud.status, 201, JSON.stringify(solicitud.body));
  assert.equal((await request(app).get('/api/apertura/solicitudes/' + solicitud.body.id)).body.estado, 'RECIBIDA');
  assert.equal((await referido()).estado, 'EN_REVISION', 'mientras la Cooperativa revisa, sigue en revisión');

  ahora = new Date(ahora.getTime() + 31_000);
  const final = await request(app).get('/api/apertura/solicitudes/' + solicitud.body.id);
  assert.equal(final.body.estado, 'APROBADA');
  assert.equal((await referido()).estado, 'EXITOSO', 'al aprobarse la cuenta el referido queda exitoso');
  const lista = (await socio.get('/api/referidos')).body.items;
  assert.deepEqual(
    lista.find((x) => x.nombre === 'Lucía').progreso.map((e) => [e.clave, e.estado]),
    [['INICIAL', 'HECHA'], ['EN_REVISION', 'HECHA'], ['EXITOSO', 'HECHA']],
  );

  await t.test('desde el panel de SUMA: abre la cuenta y queda vinculada y verificada', async () => {
    const alta2 = await request(app).post('/api/auth/register').set('X-Forwarded-For', '10.77.0.3').send({
      nombre: 'Mateo Rojas', correo: 'mateo.rojas@example.com', celular: '0997654321', provincia: 'Loja',
      clave: 'Valida2026!', confirmacionClave: 'Valida2026!', aceptaTerminos: true, versionAviso: '0.1',
    });
    assert.equal(alta2.status, 201, JSON.stringify(alta2.body));
    await request(app).post('/api/auth/confirmar-correo').send({ token: alta2.body.token, codigo: alta2.body.devCodigo });
    const mateo = request.agent(app);
    const login = await mateo.post('/api/auth/login').send({ correo: 'mateo.rojas@example.com', clave: 'Valida2026!' });
    assert.equal(login.status, 200, JSON.stringify(login.body));
    assert.equal(login.body.cuentaVerificada ?? login.body.usuario?.cuentaVerificada ?? false, false);

    const datos = formulario({ nombre: 'Mateo', apellidos: 'Rojas Tapia', cedula: '1710034065', correo: 'mateo.rojas@example.com', desdeSuma: true });
    const ajeno = await mateo.post('/api/apertura/solicitudes').set('X-Forwarded-For', '10.77.0.4').send({ ...datos, correo: 'otro@example.com' });
    assert.equal(ajeno.status, 400, 'solo con el correo de su cuenta SUMA');
    assert.equal((await request(app).post('/api/apertura/solicitudes').set('X-Forwarded-For', '10.77.0.5').send(datos)).status, 401);
    const pedida = await mateo.post('/api/apertura/solicitudes').set('X-Forwarded-For', '10.77.0.6').send(datos);
    assert.equal(pedida.status, 201, JSON.stringify(pedida.body));
    assert.equal(pedida.body.desdeSuma, true);

    ahora = new Date(ahora.getTime() + 31_000);
    assert.equal((await mateo.get('/api/apertura/solicitudes/' + pedida.body.id)).body.estado, 'APROBADA');
    const cuenta = (await mateo.get('/api/auth/cuenta')).body;
    assert.equal(cuenta.estado, 'APROBADO', JSON.stringify(cuenta));
    assert.equal(cuenta.tipo, 'ahorros');
  });
});
