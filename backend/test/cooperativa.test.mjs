import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import { BaseCooperativa } from '../cooperativa-api/base.mjs';
import { crearAppCooperativa } from '../cooperativa-api/app.mjs';
import { createApi } from '../src/api.mjs';
import { Database } from '../src/database.mjs';
import { cedulaValida } from '../src/comun/dominio/cedula.mjs';
import { TurnosVerificacion } from '../src/modulos/referidos/dominio/turnos.mjs';
import { CooperativaApi } from '../src/infraestructura/cooperativa-api.mjs';
import { baseAislada } from './aislamiento-pg.mjs';
import { cedulaDePrueba } from './cedulas.mjs';

for (const clave of ['SMTP_SERVICE', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_ACCESS_TOKEN']) delete process.env[clave];

const CLAVE = 'clave-de-prueba';
const minutos = (n) => n * 60_000;

void test('Cédula: provincia, tercer dígito y dígito verificador', () => {
  assert.equal(cedulaValida('1104680135'), true);
  assert.equal(cedulaValida('1104680136'), false, 'dígito verificador');
  assert.equal(cedulaValida('9904680135'), false, 'provincia inexistente');
  assert.equal(cedulaValida('1174680135'), false, 'tercer dígito');
  for (const v of ['110468013', '11046801355', '110468013a', '', null, undefined]) assert.equal(cedulaValida(v), false);
});

void test('Turnos: varias veces al día, en hora de Ecuador', () => {
  const t = new TurnosVerificacion('20, 8,12,16');
  assert.deepEqual(t.horas, [8, 12, 16, 20]);
  // 2026-12-15 13:30 en Ecuador = 18:30 UTC.
  assert.equal(t.ultimo(new Date('2026-12-15T18:30:00Z')).toISOString(), '2026-12-15T17:00:00.000Z');
  assert.equal(t.proximo(new Date('2026-12-15T18:30:00Z')).toISOString(), '2026-12-15T21:00:00.000Z');
  // De madrugada, el turno vigente es el último de ayer.
  assert.equal(t.ultimo(new Date('2026-12-15T09:00:00Z')).toISOString(), '2026-12-15T01:00:00.000Z');
  // Después del último turno, el siguiente es mañana (23:00 en Ecuador ya es otro día en UTC).
  assert.equal(t.proximo(new Date('2026-12-16T04:00:00Z')).toISOString(), '2026-12-16T13:00:00.000Z');
  assert.throws(() => new TurnosVerificacion('8,25'));
});

void test('API de la Cooperativa y paso de referido a socio', async (t) => {
  process.env.SEED_DEMO = 'true';
  process.env.NODE_ENV = 'test';
  process.env.ENABLE_DEV_RESET_LINK = 'true';
  const aislada = await baseAislada();
  const desfase = { ms: 0 };
  const reloj = () => new Date(Date.now() + desfase.ms);
  const coop = new BaseCooperativa(aislada.url, {
    esquema: 'coop_' + randomBytes(5).toString('hex'), esperaMs: 30_000, reloj,
  });
  const db = new Database(aislada.url, { esquema: aislada.esquema });
  let servidor;
  t.after(async () => {
    servidor?.close();
    await coop.pool.query('DROP SCHEMA IF EXISTS ' + coop.esquema + ' CASCADE');
    await coop.cerrar();
    await db.close();
    await aislada.limpiar();
  });
  await coop.iniciar();
  const appCoop = crearAppCooperativa(coop, { clave: CLAVE });
  servidor = await new Promise((listo) => {
    const s = appCoop.listen(0, '127.0.0.1', () => listo(s));
  });
  const puerto = servidor.address().port;
  const cooperativa = new CooperativaApi({ url: 'http://127.0.0.1:' + puerto, clave: CLAVE });
  const v1 = (ruta, cuerpo, clave = CLAVE) => request(appCoop).post('/v1' + ruta).set('X-Api-Key', clave).send(cuerpo);

  await t.test('carga los CSV una sola vez y conserva lo registrado', async () => {
    const contar = async () => (await coop.filas('SELECT count(*)::int AS n FROM deposito'))[0].n;
    const antes = await contar();
    assert.ok(antes >= 60);
    await coop.iniciar();
    assert.equal(await contar(), antes);
  });

  await t.test('convierte las tablas de la primera versión sin perder lo registrado', async () => {
    const vieja = new BaseCooperativa(aislada.url, { esquema: coop.esquema + '_v1' });
    try {
      await vieja.pool.query(`CREATE SCHEMA ${vieja.esquema}`);
      await vieja.pool.query(`
        CREATE TABLE cliente (cedula TEXT PRIMARY KEY, nombre TEXT NOT NULL, apellidos TEXT NOT NULL DEFAULT '', correo TEXT, telefono TEXT,
          creado_en TIMESTAMPTZ NOT NULL DEFAULT now());
        CREATE INDEX cliente_correo ON cliente (lower(correo));
        CREATE TABLE cuenta (numero TEXT PRIMARY KEY, cedula TEXT NOT NULL REFERENCES cliente (cedula), agencia TEXT, producto TEXT,
          producto_ahorro TEXT, estado TEXT NOT NULL CHECK (estado IN ('EN_TRAMITE', 'ACTIVA')), fecha_apertura DATE,
          origen TEXT NOT NULL DEFAULT 'CORTE', creada_en TIMESTAMPTZ NOT NULL DEFAULT now());
        CREATE INDEX cuenta_cedula ON cuenta (cedula);
        INSERT INTO cliente VALUES ('1710034065','Rosa','Vega','rosa@example.com','0990000009'),('1104680135','Luis','Paz','luis@example.com','0990000008');
        INSERT INTO cuenta VALUES ('4000000001','1710034065','MATRIZ','Ahorro','Ahorro Futuro','ACTIVA','2026-12-01','VENTANILLA'),
          ('4000000002','1104680135','MATRIZ','Ahorro','Ahorro Futuro','EN_TRAMITE',NULL,'CORTE');`);
      await vieja.iniciar();
      await vieja.iniciar();
      const r = await vieja.verificar([{ cedula: '1710034065', celular: '0990000009' }, { cedula: '1104680135', correo: 'luis@example.com' }], 'LOTE');
      assert.deepEqual(r.map((x) => [x.estado, x.abiertaEn]), [['SOCIO', '2026-12-01'], ['EN_TRAMITE', null]]);
      await vieja.pool.query("UPDATE deposito SET estado_cuenta=3 WHERE numero_cuenta='4000000001'");
      const [cancelada] = await vieja.verificar([{ cedula: '1710034065', celular: '0990000009' }], 'INDIVIDUAL');
      assert.equal(cancelada.estado, 'SIN_CUENTA_ACTIVA');
      assert.equal(CooperativaApi.aConsulta(cancelada).cliente, null, 'para SUMA no hay cuenta activa');
    } finally {
      await vieja.pool.query(`DROP SCHEMA IF EXISTS ${vieja.esquema} CASCADE`);
      await vieja.cerrar();
    }
  });

  await t.test('exige la clave y responde sin datos personales', async () => {
    assert.equal((await v1('/socios/verificacion', { cedula: '1715483622' }, 'otra')).status, 401);
    assert.equal((await request(appCoop).post('/v1/socios/verificacion').send({ cedula: '1715483622' })).status, 401);
    const consultar = async (p) => (await v1('/socios/verificacion', p)).body;
    assert.deepEqual(await consultar({ cedula: '1715483622', correo: 'Carlos.Perez@example.com' }), {
      estado: 'SOCIO', coincidencia: 'CEDULA', abiertaEn: null,
    });
    assert.equal((await consultar({ cedula: '1715483622', celular: '0987452136' })).estado, 'SOCIO', 'también con su celular');
    assert.equal((await consultar({ cedula: '1715483622', correo: 'otro@example.com' })).estado, 'DATOS_NO_COINCIDEN');
    assert.equal((await consultar({ cedula: '1720938453', correo: 'maria.gomez@example.com' })).estado, 'EN_TRAMITE', 'cuenta por crear');
    assert.equal((await consultar({ cedula: '1104680135' })).estado, 'NO_REGISTRADO');
    assert.equal((await consultar({ correo: 'carlos.perez@example.com' })).coincidencia, 'CORREO');
    assert.equal((await v1('/socios/verificacion', { cedula: '123' })).status, 400);
    const lote = await v1('/socios/verificacion-lote', { personas: [{ cedula: '1104680135' }, { cedula: '1715483622', correo: 'carlos.perez@example.com' }] });
    assert.deepEqual(lote.body.resultados.map((r) => r.estado), ['NO_REGISTRADO', 'SOCIO'], 'en el mismo orden');
    assert.equal((await v1('/socios/verificacion-lote', { personas: [] })).status, 400);
  });

  await t.test('la ventanilla solo se atiende desde su propia página y equipo', async () => {
    assert.equal((await request(appCoop).get('/ventanilla/')).status, 200);
    assert.equal((await request(appCoop).get('/ventanilla/datos').set('Host', 'malicioso.example')).status, 403);
    assert.equal((await request(appCoop).post('/ventanilla/cuentas').set('Origin', 'http://malicioso.example').send({})).status, 403);
  });

  const api = await createApi(db, { cooperativa, programar: false });
  const app = express();
  app.set('trust proxy', true);
  app.use('/api/v1', api.router);
  let ip = 0;
  const registrar = async (datos) => {
    const alta = await request(app).post('/api/v1/auth/register').set('X-Forwarded-For', '10.70.0.' + ++ip).send({
      provincia: 'Loja', clave: 'Valida2026!', confirmacionClave: 'Valida2026!', aceptaTerminos: true, versionAviso: '0.1', ...datos,
    });
    if (alta.status !== 201) return alta;
    assert.equal((await request(app).post('/api/v1/auth/confirmar-correo').send({ token: alta.body.token, codigo: alta.body.devCodigo })).status, 200);
    return alta;
  };
  const entrar = async (correo, clave = 'Valida2026!') => {
    const agente = request.agent(app);
    const r = await agente.post('/api/v1/auth/login').set('X-Forwarded-For', '10.71.0.' + ++ip).send({ correo, clave });
    if (r.body.requiere2fa) await agente.post('/api/v1/auth/2fa').send({ desafioId: r.body.desafioId, codigo: r.body.devCodigo });
    return agente;
  };
  const rol = async (agente) => (await agente.get('/api/v1/auth/me')).body.rolNombre;
  const ventanilla = (datos) => request(appCoop).post('/ventanilla/cuentas').send({ agencia: 'MATRIZ', productoAhorro: 'Ahorro a la Vista', ...datos });
  const socio = await entrar('socio@suma.ec', 'Suma2026!');
  const admin = await entrar('admin@suma.ec', 'Suma2026!');
  const codigo = (await socio.post('/api/v1/referidos/mi-codigo').send({})).body.codigo;

  const lucia = { nombre: 'Lucía Celi', correo: 'lucia.celi@example.com', celular: '0991234567', cedula: '1104680135', codigoReferido: codigo };
  await t.test('el registro pide una cédula válida, única y cifrada', async () => {
    for (const cedula of [undefined, '1104680136']) {
      const r = await registrar({ ...lucia, cedula });
      assert.equal(r.status, 400);
      assert.ok(r.body.campos.cedula);
    }
    assert.equal((await registrar(lucia)).status, 201);
    const repetida = await registrar({ ...lucia, correo: 'otra@example.com', celular: '0991234568' });
    assert.equal(repetida.status, 409);
    assert.ok(repetida.body.campos.cedula);
    const agente = await entrar(lucia.correo);
    const yo = (await agente.get('/api/v1/auth/me')).body;
    assert.equal(yo.cedula, '••••••0135');
    assert.ok(!JSON.stringify(yo).includes(lucia.cedula));
    assert.ok(!JSON.stringify((await admin.get('/api/v1/usuarios')).body).includes(lucia.cedula));
  });

  await t.test('quien ya es cliente no entra como referido, pero sí como socio', async () => {
    const carlos = { nombre: 'Carlos Pérez', correo: 'carlos.perez@example.com', celular: '0981112233', cedula: '1715483622' };
    assert.equal((await registrar({ ...carlos, codigoReferido: codigo })).status, 409);
    assert.equal((await registrar(carlos)).status, 201);
    assert.equal(await rol(await entrar(carlos.correo)), 'Socio', 'reconocido al confirmar su correo');
  });

  await t.test('usar la cédula de otra persona no la convierte en socia ni lo delata', async () => {
    const intruso = { nombre: 'Iván Intruso', correo: 'ivan@example.com', celular: '0981112244', cedula: '0104629175' };
    assert.equal((await registrar(intruso)).status, 201);
    const agente = await entrar(intruso.correo);
    const r = (await agente.post('/api/v1/auth/cuenta/reconocer').send({})).body;
    assert.equal(r.cuentaVerificada, false);
    assert.equal(r.motivo, 'SIN_CUENTA');
    assert.equal(await rol(agente), 'Referido');
  });

  const referidoDe = async (nombre) =>
    (await db.query('SELECT estado,causa FROM "Referido" WHERE "usuarioId"=(SELECT id FROM "Usuario" WHERE nombre=$1)', [nombre]))[0];

  await t.test('abre la cuenta en ventanilla y el siguiente turno la pasa a socia', async () => {
    const agente = await entrar(lucia.correo);
    assert.equal(await rol(agente), 'Referido');
    assert.equal((await referidoDe('Lucía Celi')).estado, 'EN_REVISION');
    assert.ok((await api.procesar()).verificacion.completa, 'primer turno');
    assert.equal((await referidoDe('Lucía Celi')).estado, 'EN_REVISION', 'aún no abre su cuenta');

    const abierta = await ventanilla({ nombre: 'Lucía', apellidos: 'Celi Ruiz', cedula: lucia.cedula, correo: 'lucia.personal@example.com', telefono: lucia.celular });
    assert.equal(abierta.status, 201, JSON.stringify(abierta.body));
    assert.equal((await ventanilla({ nombre: 'Lucía', apellidos: 'Celi Ruiz', cedula: lucia.cedula, correo: lucia.correo, telefono: lucia.celular })).status, 409);

    assert.equal((await api.procesar()).verificacion, null, 'el mismo turno no se repite');
    assert.equal(await rol(agente), 'Referido');
    const siguiente = new Date(+api.validacion.turnos.proximo() + minutos(1));
    const { verificacion } = await api.procesar(siguiente);
    assert.equal(verificacion.nuevosSocios, 1);
    assert.equal((await referidoDe('Lucía Celi')).estado, 'EXITOSO');
    assert.equal(await rol(agente), 'Socio');
    const puntos = await db.query('SELECT 1 FROM "MovimientoPuntos" m JOIN "Usuario" u ON u.id=m."usuarioId" WHERE u.nombre=$1', ['Lucía Celi']);
    assert.equal(puntos.length, 1, 'puntos de bienvenida una sola vez');
    assert.equal((await agente.put('/api/v1/auth/cedula').send({ cedula: '1710034065' })).status, 409, 'verificada: ya no se cambia');
    await db.query('DELETE FROM "VerificacionCooperativa"');
  });

  await t.test('una cuenta «por crear» se activa y la administración verifica a pedido', async () => {
    const jorge = await entrar('jorge@suma.ec', 'Suma2026!');
    assert.equal((await jorge.post('/api/v1/auth/cuenta/reconocer').send({})).body.cuentaVerificada, false);
    const { porCrear } = (await request(appCoop).get('/ventanilla/datos')).body;
    const { numero } = porCrear.find((c) => c.correo === 'jorge@suma.ec');
    assert.equal((await request(appCoop).post(`/ventanilla/cuentas/${numero}/activar`).send({})).status, 200);
    assert.equal((await request(appCoop).post(`/ventanilla/cuentas/${numero}/activar`).send({})).status, 404);
    assert.equal((await socio.post('/api/v1/cooperativa/verificaciones').send({})).status, 403);
    const r = await admin.post('/api/v1/cooperativa/verificaciones').send({});
    assert.equal(r.body.nuevosSocios, 1, JSON.stringify(r.body));
    assert.equal(await rol(jorge), 'Socio');
    const estado = (await admin.get('/api/v1/cooperativa/verificaciones')).body;
    assert.equal(estado.conectada, true);
    assert.equal(estado.ultimas[0].origen, 'MANUAL');
  });

  await t.test('corregir la cédula a la de una cuenta antigua no da puntos', async () => {
    const vieja = { nombre: 'Franklin Maldonado', correo: 'franklin.maldonado@example.com', celular: '0981112255', cedula: cedulaDePrueba('0981112255') };
    // Se registra con otro correo para pasar el primer control; luego pone su cédula y celular verdaderos.
    assert.equal((await registrar({ ...vieja, correo: 'franklin.nuevo@example.com', celular: '0963521087', codigoReferido: codigo })).status, 201);
    assert.equal((await referidoDe('Franklin Maldonado')).estado, 'EN_REVISION');
    const agente = await entrar('franklin.nuevo@example.com');
    assert.equal((await agente.put('/api/v1/auth/cedula').send({ cedula: '1137863294' })).status, 200);
    assert.equal((await referidoDe('Franklin Maldonado')).estado, 'RECHAZADO');
    assert.equal(await rol(agente), 'Socio', 'sí es socio, pero no un referido nuevo');
  });

  await t.test('formulario virtual: usa los datos del perfil y se aprueba tras la espera', async () => {
    const mateo = { nombre: 'Mateo Rojas', correo: 'mateo.rojas@example.com', celular: '0997654321', cedula: '1710034065' };
    assert.equal((await registrar(mateo)).status, 201);
    const agente = await entrar(mateo.correo);
    const datos = {
      nombre: 'Mateo', apellidos: 'Rojas Tapia', cedula: mateo.cedula, correo: mateo.correo, telefono: mateo.celular, agencia: 'MATRIZ',
      producto: 'Ahorro', productoAhorro: 'Ahorro Futuro', comentarios: 'Quiero ahorrar', tratamientoDatos: 'SI', noSoyRobot: true, desdeSuma: true,
    };
    assert.equal((await agente.post('/api/v1/apertura/solicitudes').send({ ...datos, cedula: '1104680135' })).status, 400);
    assert.equal((await request(app).post('/api/v1/apertura/solicitudes').send(datos)).status, 401);
    const invalida = await agente.post('/api/v1/apertura/solicitudes').send({ ...datos, tratamientoDatos: 'NO' });
    assert.equal(invalida.status, 400);
    assert.ok(invalida.body.campos.tratamientoDatos, 'los errores por campo de la Cooperativa llegan al formulario');
    const pedida = await agente.post('/api/v1/apertura/solicitudes').send(datos);
    assert.equal(pedida.status, 201, JSON.stringify(pedida.body));
    assert.equal(pedida.body.estado, 'RECIBIDA');
    assert.equal((await agente.post('/api/v1/apertura/solicitudes').send(datos)).status, 409, 'una solicitud a la vez');
    desfase.ms = 31_000;
    const final = (await agente.get('/api/v1/apertura/solicitudes/' + pedida.body.id)).body;
    assert.equal(final.estado, 'APROBADA');
    assert.match(final.numeroCuenta, /^••••\d{4}$/);
    assert.equal((await agente.post('/api/v1/auth/cuenta/reconocer').send({})).body.reconocida, true);
    assert.equal(await rol(agente), 'Socio');
  });

  await t.test('si la Cooperativa no responde, nadie cambia y se reintenta en el mismo turno', async () => {
    const maria = await entrar('maria@suma.ec', 'Suma2026!');
    const url = cooperativa.url;
    cooperativa.url = 'http://127.0.0.1:1';
    const ahora = new Date(+api.validacion.turnos.proximo() + minutos(1));
    const caida = (await api.procesar(ahora)).verificacion;
    assert.equal(caida.completa, false);
    assert.equal((await referidoDe('María López')).estado, 'EN_REVISION');
    assert.equal((await maria.post('/api/v1/auth/cuenta/reconocer').send({})).body.motivo, 'SIN_RESPUESTA');
    cooperativa.url = url;
    assert.equal((await api.procesar(new Date(+ahora + minutos(2)))).verificacion, null, 'espera el intervalo');
    assert.equal((await api.procesar(new Date(+ahora + minutos(6)))).verificacion.completa, true);
  });
});
