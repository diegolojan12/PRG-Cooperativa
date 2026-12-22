import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import express from 'express';
import request from 'supertest';
import { BaseCooperativa } from '../cooperativa-api/base.mjs';
import { crearAppCooperativa } from '../cooperativa-api/app.mjs';
import { leerCorte } from '../cooperativa-api/csv.mjs';
import { codigoAgencia, PRODUCTOS_AHORRO } from '../cooperativa-api/formulario.mjs';
import { createApi } from '../src/api.mjs';
import { Database } from '../src/database.mjs';
import { cedulaValida } from '../src/comun/dominio/cedula.mjs';
import { TurnosVerificacion } from '../src/modulos/referidos/dominio/turnos.mjs';
import { CooperativaApi } from '../src/infraestructura/cooperativa-api.mjs';
import { ReglaReferido } from '../src/modulos/referidos/dominio/validacion.mjs';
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

void test('Corte en CSV: solo cuentas activas, inactivas o canceladas', () => {
  const corte = (estado) => leerCorte('Nombre,Cédula,Correo,Cuenta Activa\nAna,1710034065,ana@example.com,' + estado);
  assert.deepEqual(['Sí', 'Inactiva', 'Cancelada'].map((e) => corte(e)[0].estado), [1, 2, 3]);
  assert.throws(() => corte('No'), /Sí, Inactiva o Cancelada/, 'no hay cuentas «por crear»');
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

void test('Referido: reactivar una cuenta o abrir otra no lo vuelve una persona nueva', () => {
  const caso = {
    persona: { id: 'p', activo: true }, socio: { id: 's', activo: true, cuentaEstado: 'APROBADO' },
    estadoActual: 'EN_REVISION', linkEnviadoEn: '2026-12-10T15:00:00Z', referidoEn: '2026-12-10T15:00:00Z',
  };
  const con = (cliente) => ReglaReferido.evaluar({ ...caso, consulta: { disponible: true, cliente } }).estado;
  assert.equal(con({ activa: true, titularConfirmado: true, abiertaEn: '2026-12-15', clienteDesde: '2026-12-15' }), 'EXITOSO', 'primera cuenta');
  assert.equal(con({ activa: true, titularConfirmado: true, abiertaEn: '2026-12-15', clienteDesde: '2019-05-20' }), 'RECHAZADO', 'tenía una cuenta inactiva');
  assert.equal(con({ activa: false, titularConfirmado: true, abiertaEn: null, clienteDesde: '2019-05-20' }), 'RECHAZADO', 'sigue inactiva');
  assert.equal(con({ activa: true, titularConfirmado: true, abiertaEn: '2026-12-15' }), 'EXITOSO', 'una API sin clienteDesde usa abiertaEn');
  assert.equal(con(null), 'EN_REVISION', 'aún no abre su cuenta');
});

void test('API de la Cooperativa y paso de referido a socio', async (t) => {
  process.env.SEED_DEMO = 'true';
  process.env.NODE_ENV = 'test';
  process.env.ENABLE_DEV_RESET_LINK = 'true';
  const aislada = await baseAislada();
  const coop = new BaseCooperativa(aislada.url, { esquema: 'coop_' + randomBytes(5).toString('hex') });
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
  /** Nacimiento de cada persona del corte, como si lo escribiera ella misma. */
  const nacimientos = Object.fromEntries((await coop.filas("SELECT identificacion AS c, to_char(fecha_nacimiento,'YYYY-MM-DD') AS f FROM socio")).map((p) => [p.c, p.f]));
  const appCoop = crearAppCooperativa(coop, { clave: CLAVE });
  servidor = await new Promise((listo) => {
    const s = appCoop.listen(0, '127.0.0.1', () => listo(s));
  });
  const puerto = servidor.address().port;
  const cooperativa = new CooperativaApi({ url: 'http://127.0.0.1:' + puerto, clave: CLAVE });
  const v1 = (ruta, cuerpo, clave = CLAVE) => request(appCoop).post('/v1' + ruta).set('X-Api-Key', clave).send(cuerpo);
  const v1Get = (ruta) => request(appCoop).get('/v1' + ruta).set('X-Api-Key', CLAVE);

  await t.test('carga los CSV una sola vez y conserva lo registrado', async () => {
    const contar = async () => (await coop.filas('SELECT count(*)::int AS n FROM deposito'))[0].n;
    const antes = await contar();
    assert.ok(antes >= 60);
    await coop.iniciar();
    assert.equal(await contar(), antes);
    const productos = (await coop.filas('SELECT DISTINCT producto_ahorro AS p FROM deposito')).map((f) => f.p);
    assert.ok(productos.every((p) => PRODUCTOS_AHORRO.some((x) => x.nombre === p)), 'solo productos reales: ' + productos);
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
      const cuentas = await vieja.filas("SELECT oficina, producto_ahorro AS p FROM deposito WHERE numero_cuenta IN ('4000000001','4000000002')");
      assert.deepEqual(cuentas, [{ oficina: 1, p: 'Ahorro Programado Futuro' }], 'agencia como código y producto real; la cuenta «por crear» se quita');
      await vieja.pool.query("UPDATE socio SET fecha_nacimiento='1990-01-02' WHERE identificacion='1710034065'");
      const r = await vieja.verificar([{ cedula: '1710034065', fechaNacimiento: '1990-01-02' }, { cedula: '1104680135', fechaNacimiento: '1990-01-02' }], 'LOTE');
      assert.deepEqual(r.map((x) => [x.estado, x.abiertaEn]), [['SOCIO', '2026-12-01'], ['NO_REGISTRADO', null]]);
      await vieja.pool.query("UPDATE deposito SET estado_cuenta=3 WHERE numero_cuenta='4000000001'");
      const [cancelada] = await vieja.verificar([{ cedula: '1710034065', fechaNacimiento: '1990-01-02' }], 'INDIVIDUAL');
      assert.equal(cancelada.estado, 'SIN_CUENTA_ACTIVA');
      assert.equal(cancelada.clienteDesde, '2026-12-01');
      assert.deepEqual(CooperativaApi.aConsulta(cancelada).cliente, {
        activa: false, titularConfirmado: true, vinculo: 'CLIENTE', abiertaEn: null, clienteDesde: '2026-12-01',
      }, 'para SUMA no hay cuenta activa, pero ya fue cliente');
    } finally {
      await vieja.pool.query(`DROP SCHEMA IF EXISTS ${vieja.esquema} CASCADE`);
      await vieja.cerrar();
    }
  });

  await t.test('exige la clave y responde sin datos personales', async () => {
    assert.equal((await v1('/socios/verificacion', { cedula: '1715483622' }, 'otra')).status, 401);
    assert.equal((await request(appCoop).post('/v1/socios/verificacion').send({ cedula: '1715483622' })).status, 401);
    const consultar = async (p) => (await v1('/socios/verificacion', p)).body;
    assert.deepEqual(await consultar({ cedula: '1715483622', fechaNacimiento: nacimientos['1715483622'] }), {
      estado: 'SOCIO', coincidencia: 'CEDULA', vinculo: 'CLIENTE', abiertaEn: null, clienteDesde: null,
    });
    assert.equal((await consultar({ cedula: '1137863294', fechaNacimiento: nacimientos['1137863294'] })).vinculo, 'SOCIO', 'tiene número de socio');
    assert.equal((await consultar({ correo: 'carlos.perez@example.com' })).vinculo, null, 'sin la cédula no se dice si es socio');
    for (const p of [{}, { fechaNacimiento: '1990-01-02' }, { correo: 'carlos.perez@example.com', celular: '0987452136' }])
      assert.equal((await consultar({ cedula: '1715483622', ...p })).estado, 'DATOS_NO_COINCIDEN', 'ni el correo ni el celular confirman');
    assert.equal((await v1('/socios/verificacion', { cedula: '1715483622', fechaNacimiento: '1990-02-30' })).status, 400, 'fecha inexistente');
    assert.equal((await consultar({ cedula: '1720938453', correo: 'carlos.perez@example.com' })).estado, 'NO_REGISTRADO', 'con cédula no se busca por correo');
    assert.equal((await consultar({ cedula: '1104680135' })).estado, 'NO_REGISTRADO');
    assert.equal((await consultar({ correo: 'carlos.perez@example.com' })).coincidencia, 'CORREO');
    assert.equal((await v1('/socios/verificacion', { cedula: '123' })).status, 400);
    const lote = await v1('/socios/verificacion-lote', { personas: [{ cedula: '1104680135' }, { cedula: '1715483622', fechaNacimiento: nacimientos['1715483622'] }] });
    assert.deepEqual(lote.body.resultados.map((r) => r.estado), ['NO_REGISTRADO', 'SOCIO'], 'en el mismo orden');
    assert.equal((await v1('/socios/verificacion-lote', { personas: [] })).status, 400);
  });

  await t.test('la ventanilla solo se atiende desde su propia página y equipo', async () => {
    assert.equal((await request(appCoop).get('/ventanilla/')).status, 200);
    assert.equal((await request(appCoop).get('/ventanilla/datos').set('Host', 'malicioso.example')).status, 403);
    assert.equal((await request(appCoop).post('/ventanilla/cuentas').set('Origin', 'http://malicioso.example').send({})).status, 403);
  });

  await t.test('cada producto real se abre como socio, como cliente o de ambas formas', async () => {
    const persona = { cedula: '1710034065', nombre: 'Ana', apellidos: 'Prueba Real', correo: 'ana.prueba@example.com', telefono: '0990001122', agencia: 5, fechaNacimiento: '1992-07-01' };
    const abrir = (productoAhorro, haceSocio) => request(appCoop).post('/ventanilla/cuentas').send({ ...persona, productoAhorro, haceSocio });
    for (const [producto, socio] of [['Ahorro Socio', false], ['Ahorro Programado', false], ['Ahorro Clientes', true], ['Ahorro Obligatorio', true]]) {
      const r = await abrir(producto, socio);
      assert.equal(r.status, 400, producto);
      assert.ok(r.body.campos.productoAhorro, producto);
    }
    const { productos } = (await request(appCoop).get('/ventanilla/datos')).body;
    assert.deepEqual(productos.find((p) => p.nombre === 'Cuenta Básica'), { nombre: 'Cuenta Básica', para: 'TODOS' });
    assert.ok(!productos.some((p) => p.nombre === 'Ahorro Programado En Línea'), 'se contrata en Coop Virtual, no al abrir');
    const catalogo = (await v1Get('/catalogo')).body;
    assert.deepEqual(Object.keys(catalogo), ['agencias'], 'la API no abre cuentas en línea');
    assert.equal((await request(appCoop).post('/v1/solicitudes').set('X-Api-Key', CLAVE).send({})).status, 404);
    assert.equal((await abrir('Ahorro Programado En Línea', true)).status, 400);
    assert.deepEqual(['AGENCIA QUITO', '9 DE OCTUBRE', 'Parque California', 'Quito El Ejido'].map(codigoAgencia), [13, 25, 26, 13]);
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
  const ventanilla = (datos) =>
    request(appCoop).post('/ventanilla/cuentas').send({ agencia: 1, fechaNacimiento: '1998-06-20', productoAhorro: 'Ahorro Socio', haceSocio: true, ...datos });
  const socio = await entrar('socio@suma.ec', 'Suma2026!');
  const admin = await entrar('admin@suma.ec', 'Suma2026!');
  const codigo = (await socio.post('/api/v1/referidos/mi-codigo').send({})).body.codigo;

  const lucia = { nombre: 'Lucía Celi', correo: 'lucia.celi@example.com', celular: '0991234567', cedula: '1104680135', fechaNacimiento: '1998-06-20', codigoReferido: codigo };
  await t.test('con invitación se piden una cédula válida, única y cifrada, y la fecha de nacimiento', async () => {
    for (const cedula of [undefined, '1104680136']) {
      const r = await registrar({ ...lucia, cedula });
      assert.equal(r.status, 400);
      assert.ok(r.body.campos.cedula);
    }
    for (const fechaNacimiento of [undefined, '1998-02-30', '2999-01-01'])
      assert.ok((await registrar({ ...lucia, fechaNacimiento })).body.campos.fechaNacimiento);
    assert.equal((await registrar(lucia)).status, 201);
    const repetida = await registrar({ ...lucia, correo: 'otra@example.com', celular: '0991234568' });
    assert.equal(repetida.status, 409);
    assert.ok(repetida.body.campos.cedula);
    const agente = await entrar(lucia.correo);
    const yo = (await agente.get('/api/v1/auth/me')).body;
    assert.equal(yo.cedula, '••••••0135');
    assert.equal(yo.identidadCompleta, true);
    assert.ok(!JSON.stringify(yo).includes(lucia.fechaNacimiento), 'la fecha de nacimiento no sale del servidor');
    const [cruda] = await db.queryRaw('SELECT "fechaNacimiento" AS f FROM "Usuario" WHERE nombre=$1', ['Lucía Celi']);
    assert.ok(!process.env.SUMA_DATA_KEY || !cruda.f.includes('1998'), 'se guarda cifrada');
    assert.ok(!JSON.stringify(yo).includes(lucia.cedula));
    assert.ok(!JSON.stringify((await admin.get('/api/v1/usuarios')).body).includes(lucia.cedula));
  });

  const carlos = { nombre: 'Carlos Pérez', correo: 'carlos.perez@example.com', celular: '0981112233', cedula: '1715483622', fechaNacimiento: nacimientos['1715483622'] };
  await t.test('quien ya es cliente no entra como referido, pero sí con su cuenta', async () => {
    assert.equal((await registrar({ ...carlos, codigoReferido: codigo })).status, 409);
    assert.equal((await registrar(carlos)).status, 201);
    const agente = await entrar(carlos.correo);
    assert.equal(await rol(agente), 'Socio / Cliente', 'reconocido al confirmar su correo; no tiene certificados de aportación');
    const yo = (await agente.get('/api/v1/auth/me')).body;
    assert.equal(yo.cuentaVerificada, true);
    assert.equal(yo.vinculo, 'CLIENTE');
    assert.ok((await agente.post('/api/v1/referidos/mi-codigo').send({})).body.codigo, 'un cliente también invita');
  });

  await t.test('el cliente compra sus certificados en la agencia y pasa a socio', async () => {
    const agente = await entrar(carlos.correo);
    const antes = (await agente.post('/api/v1/auth/cuenta/reconocer').send({})).body;
    assert.deepEqual([antes.cuentaVerificada, antes.reconocida, antes.vinculo], [true, false, 'CLIENTE']);
    assert.equal((await request(appCoop).post('/ventanilla/socios/1720938453').send({})).status, 404, 'sin cuenta activa no hay certificados');
    const certificados = await request(appCoop).post('/ventanilla/socios/' + carlos.cedula).send({});
    assert.equal(certificados.status, 200);
    assert.ok(certificados.body.numeroSocio >= 300000);
    assert.equal((await api.validacion.verificarConCooperativa('MANUAL')).nuevosSocios, 0, 'no es una cuenta nueva');
    assert.equal(await rol(agente), 'Socio / Cliente', 'la revisión por lote también consulta a los clientes');
    assert.equal((await agente.post('/api/v1/auth/cuenta/reconocer').send({})).body.vinculo, 'SOCIO');
    const avisos = await db.query(
      `SELECT n.titulo FROM "Notificacion" n JOIN "Usuario" u ON u.id=n."usuarioId" WHERE u.nombre=$1 AND n.titulo LIKE 'Ya eres socio%'`, [carlos.nombre]);
    assert.equal(avisos.length, 1, 'se le avisa una sola vez');
    await db.query('DELETE FROM "VerificacionCooperativa"');
  });

  await t.test('usar la cédula de otra persona no la convierte en socia ni lo delata', async () => {
    const intruso = { nombre: 'Iván Intruso', correo: 'ivan@example.com', celular: '0981112244', cedula: '0104629175', fechaNacimiento: '1990-01-02' };
    assert.equal((await registrar(intruso)).status, 201);
    const agente = await entrar(intruso.correo);
    const r = (await agente.post('/api/v1/auth/cuenta/reconocer').send({})).body;
    assert.equal(r.cuentaVerificada, false);
    assert.equal(r.motivo, 'SIN_CUENTA');
    assert.equal(await rol(agente), 'Comunidad SUMA');
    // Volver a consultar enseguida no vuelve a preguntar a la Cooperativa: espera de 1 minuto por persona.
    const contar = async () => (await coop.filas("SELECT count(*)::int AS n FROM consulta WHERE operacion='INDIVIDUAL'"))[0].n;
    const antes = await contar();
    const otra = (await agente.post('/api/v1/auth/cuenta/reconocer').send({})).body;
    assert.deepEqual([otra.consultaReciente, otra.motivo], [true, 'SIN_CUENTA'], 'misma respuesta que la consulta anterior');
    assert.ok(Date.parse(otra.siguienteConsultaEn) - Date.now() <= 60_000);
    assert.equal(await contar(), antes, 'sin una consulta nueva');
  });

  await t.test('la ronda deja de consultar a quien dio su cédula hace más del plazo de apertura', async () => {
    const [{ id }] = await db.query('SELECT id FROM "Usuario" WHERE nombre=$1', ['Iván Intruso']);
    const hace = (dias) => new Date(Date.now() - dias * 86_400_000).toISOString();
    const enRonda = async (ademas = []) =>
      (await api.validacion.personas.porVerificar(ademas, hace(30))).some((p) => p.id === id);
    assert.equal(await enRonda(), true, 'recién registrado');
    await db.query('UPDATE "Usuario" SET "cedulaEn"=$2 WHERE id=$1', [id, hace(31)]);
    assert.equal(await enRonda(), false, 'pasaron los 30 días');
    assert.equal(await enRonda([id]), true, 'una invitación en revisión lo sigue incluyendo');
    const agente = await entrar('ivan@example.com');
    assert.equal((await agente.post('/api/v1/auth/cuenta/reconocer').send({})).status, 200, 'al entrar se le consulta igual');
  });

  await t.test('quien tuvo una cuenta, hoy inactiva, no entra como referido y sabe que debe reactivarla', async () => {
    const rosa = { nombre: 'Rosa Ordóñez', correo: 'rosa.ordonez@example.com', celular: '0987001122', cedula: '1103774426', fechaNacimiento: nacimientos['1103774426'] };
    const respuesta = (await v1('/socios/verificacion', { cedula: rosa.cedula, fechaNacimiento: rosa.fechaNacimiento })).body;
    assert.deepEqual(respuesta, { estado: 'SIN_CUENTA_ACTIVA', coincidencia: 'CEDULA', vinculo: 'SOCIO', abiertaEn: null, clienteDesde: '2019-05-20' });
    assert.equal((await registrar({ ...rosa, codigoReferido: codigo })).status, 409, 'no es una persona nueva');
    assert.equal((await registrar(rosa)).status, 201);
    const agente = await entrar(rosa.correo);
    const r = (await agente.post('/api/v1/auth/cuenta/reconocer').send({})).body;
    assert.equal(r.cuentaVerificada, false);
    assert.equal(r.motivo, 'CUENTA_INACTIVA');
    assert.equal(await rol(agente), 'Comunidad SUMA');
  });

  const referidoDe = async (nombre) =>
    (await db.query('SELECT estado,causa FROM "Referido" WHERE "usuarioId"=(SELECT id FROM "Usuario" WHERE nombre=$1)', [nombre]))[0];

  await t.test('abre la cuenta en ventanilla y el siguiente turno la pasa a socia', async () => {
    const agente = await entrar(lucia.correo);
    assert.equal(await rol(agente), 'Comunidad SUMA');
    assert.equal((await referidoDe('Lucía Celi')).estado, 'EN_REVISION');
    assert.ok((await api.procesar()).verificacion.completa, 'primer turno');
    assert.equal((await referidoDe('Lucía Celi')).estado, 'EN_REVISION', 'aún no abre su cuenta');

    const abierta = await ventanilla({ nombre: 'Lucía', apellidos: 'Celi Ruiz', cedula: lucia.cedula, correo: 'lucia.personal@example.com', telefono: lucia.celular });
    assert.equal(abierta.status, 201, JSON.stringify(abierta.body));
    assert.equal((await ventanilla({ nombre: 'Lucía', apellidos: 'Celi Ruiz', cedula: lucia.cedula, correo: lucia.correo, telefono: lucia.celular })).status, 409);

    assert.equal((await api.procesar()).verificacion, null, 'el mismo turno no se repite');
    assert.equal(await rol(agente), 'Comunidad SUMA');
    const siguiente = new Date(+api.validacion.turnos.proximo() + minutos(1));
    const { verificacion } = await api.procesar(siguiente);
    assert.equal(verificacion.nuevosSocios, 1);
    assert.equal((await referidoDe('Lucía Celi')).estado, 'EXITOSO');
    assert.equal(await rol(agente), 'Socio / Cliente');
    const puntos = await db.query('SELECT 1 FROM "MovimientoPuntos" m JOIN "Usuario" u ON u.id=m."usuarioId" WHERE u.nombre=$1', ['Lucía Celi']);
    assert.equal(puntos.length, 1, 'puntos de bienvenida una sola vez');
    assert.equal((await agente.put('/api/v1/auth/cedula').send({ cedula: '1710034065', fechaNacimiento: '1998-06-20' })).status, 409, 'verificada: ya no se cambia');
    await db.query('DELETE FROM "VerificacionCooperativa"');
  });

  await t.test('la cuenta se abre en la ventanilla y la administración verifica a pedido', async () => {
    const jorge = await entrar('jorge@suma.ec', 'Suma2026!');
    assert.equal((await jorge.post('/api/v1/auth/cuenta/reconocer').send({})).body.cuentaVerificada, false);
    const datos = (await request(appCoop).get('/ventanilla/datos')).body;
    assert.equal(datos.porCrear, undefined, 'no hay cuentas «por crear»');
    const abierta = await ventanilla({
      nombre: 'Jorge', apellidos: 'Loján', cedula: '1105550006', correo: 'jorge@suma.ec', telefono: '0990000004', fechaNacimiento: '1999-04-12',
      productoAhorro: 'Ahorro Clientes', haceSocio: false,
    });
    assert.equal(abierta.status, 201, JSON.stringify(abierta.body));
    assert.equal((await socio.post('/api/v1/cooperativa/verificaciones').send({})).status, 403);
    const r = await admin.post('/api/v1/cooperativa/verificaciones').send({});
    assert.equal(r.body.nuevosSocios, 1, JSON.stringify(r.body));
    assert.equal(await rol(jorge), 'Socio / Cliente', 'abrió su cuenta sin certificados de aportación');
    const estado = (await admin.get('/api/v1/cooperativa/verificaciones')).body;
    assert.equal(estado.conectada, true);
    assert.equal(estado.ultimas[0].origen, 'MANUAL');
  });

  await t.test('corregir la cédula a la de una cuenta antigua no da puntos', async () => {
    const vieja = { nombre: 'Franklin Maldonado', correo: 'franklin.maldonado@example.com', celular: '0981112255', cedula: cedulaDePrueba('0981112255'), fechaNacimiento: nacimientos['1137863294'] };
    // Se registra con otra cédula para pasar el primer control; luego pone la suya.
    assert.equal((await registrar({ ...vieja, correo: 'franklin.nuevo@example.com', celular: '0963521087', codigoReferido: codigo })).status, 201);
    assert.equal((await referidoDe('Franklin Maldonado')).estado, 'EN_REVISION');
    const agente = await entrar('franklin.nuevo@example.com');
    assert.equal((await agente.put('/api/v1/auth/cedula').send({ cedula: '1137863294', fechaNacimiento: vieja.fechaNacimiento })).status, 200);
    assert.equal((await referidoDe('Franklin Maldonado')).estado, 'RECHAZADO');
    assert.equal(await rol(agente), 'Socio / Cliente', 'sí es socio, pero no un referido nuevo');
  });

  await t.test('registro por etapas: sin invitación la cédula se da después, en «Mi cuenta»', async () => {
    const luis = { nombre: 'Lucho', correo: 'lucho@example.com', celular: '0981112266' };
    assert.equal((await registrar({ ...luis, nombre: '7' })).status, 400, 'el nombre es libre, pero no un número');
    assert.equal((await registrar(luis)).status, 201, 'un apodo basta y no se pide la cédula');
    const agente = await entrar(luis.correo);
    const yo = (await agente.get('/api/v1/auth/me')).body;
    assert.deepEqual([yo.rolNombre, yo.cedula, yo.identidadCompleta], ['Comunidad SUMA', null, false]);
    const [{ id }] = await db.query('SELECT id FROM "Usuario" WHERE nombre=$1', ['Lucho']);
    const enRonda = async () => (await api.validacion.personas.porVerificar([], new Date(0).toISOString())).some((p) => p.id === id);
    assert.equal(await enRonda(), false, 'sin cédula no hay qué preguntar');
    assert.equal((await agente.post('/api/v1/auth/cuenta/reconocer').send({})).body.motivo, 'FALTA_CEDULA');

    const dar = (fechaNacimiento, cedula = '0926581349') => agente.put('/api/v1/auth/cedula').send({ cedula, fechaNacimiento });
    assert.ok((await dar(undefined)).body.campos.fechaNacimiento);
    assert.equal((await dar('1990-01-02')).body.cuentaVerificada, false, 'la fecha no es la de la Cooperativa');
    assert.equal(await enRonda(), true);
    assert.equal((await agente.post('/api/v1/auth/cuenta/reconocer').send({})).body.motivo, 'SIN_CUENTA', 'no dice que la cédula sí existe');
    assert.equal((await dar('1990-01-02')).status, 200, 'repetir lo mismo no gasta un intento');
    assert.equal((await dar('1990-01-03')).status, 200);
    assert.equal((await dar('1990-01-04')).status, 200);
    assert.equal((await dar(nacimientos['0926581349'])).status, 429, 'tres intentos al día');
    await db.query('UPDATE "Usuario" SET "identidadDia"=$2 WHERE id=$1', [id, '2026-01-01']);
    const bien = await dar(nacimientos['0926581349']);
    assert.deepEqual([bien.body.cuentaVerificada, bien.body.rolNombre, bien.body.nombre], [true, 'Socio / Cliente', 'Lucho'], 'se verifica con un apodo');
  });

  await t.test('aceptar la invitación sin haber dado la cédula no salta el control', async () => {
    const usadas = new Set((await db.query('SELECT cedula FROM "Usuario" WHERE cedula IS NOT NULL')).map((u) => u.cedula));
    const cuentas = await coop.filas('SELECT s.identificacion AS c FROM socio s ORDER BY 1');
    const consultas = await cooperativa.buscarLote(cuentas.map(({ c }) => ({ cedula: c, fechaNacimiento: nacimientos[c] })));
    const { c: cedula } = cuentas.find(({ c }, i) => nacimientos[c] && !usadas.has(c) && consultas[i].cliente?.activa && consultas[i].cliente.clienteDesde < '2026-12-01');
    const nora = { nombre: 'Norita', correo: 'norita@example.com', celular: '0981112277' };
    assert.equal((await registrar(nora)).status, 201);
    const agente = await entrar(nora.correo);
    assert.equal((await agente.post('/api/v1/referidos/aceptar-invitacion').send({ codigoReferido: codigo })).status, 201, 'aún no se sabe que ya es clienta');
    assert.equal((await referidoDe('Norita')).estado, 'EN_REVISION');
    const r = await agente.put('/api/v1/auth/cedula').send({ cedula, fechaNacimiento: nacimientos[cedula] });
    assert.equal(r.body.cuentaVerificada, true, 'su cuenta sí se verifica');
    assert.equal((await referidoDe('Norita')).estado, 'RECHAZADO', 'pero la invitación no da puntos');
  });

  await t.test('el correo y el celular se revisan antes de pedir la contraseña', async () => {
    const revisar = (datos) => request(app).post('/api/v1/auth/registro/disponibles').set('X-Forwarded-For', '10.73.0.' + ++ip).send(datos);
    assert.equal((await revisar({ correo: 'libre@example.com', celular: '0981119999' })).status, 200);
    const r = await revisar({ correo: 'LUCHO@example.com', celular: '0981112266' });
    assert.equal(r.status, 409);
    assert.deepEqual(Object.keys(r.body.campos), ['correo', 'celular'], 'dice los dos de una vez');
    assert.deepEqual(Object.keys((await revisar({ correo: 'libre@example.com', celular: '0981112266' })).body.campos), ['celular']);
    assert.equal((await revisar({ correo: 'mal', celular: '0981119999' })).status, 400);
  });

  await t.test('el código se revisa antes de pedir la cédula', async () => {
    const revisar = (codigoReferido) => request(app).post('/api/v1/auth/invitacion').set('X-Forwarded-For', '10.74.0.' + ++ip).send({ codigoReferido });
    assert.equal((await revisar(codigo)).status, 200);
    assert.equal((await revisar(codigo.toLowerCase())).status, 200);
    for (const malo of ['00000000', 'ABC', undefined]) {
      const r = await revisar(malo);
      assert.equal(r.status, 400);
      assert.ok(r.body.campos.codigoReferido);
    }
  });

  await t.test('la invitación revisa primero la cédula', async () => {
    const revisar = (cedula, codigoReferido = codigo) => request(app).post('/api/v1/auth/invitacion/cedula').set('X-Forwarded-For', '10.72.0.' + ++ip).send({ cedula, codigoReferido });
    assert.equal((await revisar('1710034065')).body.estado, 'NUEVA');
    assert.equal((await revisar('1105551111')).body.estado, 'CON_PERFIL');
    const [{ c }] = await coop.filas("SELECT identificacion AS c FROM socio WHERE nombres='Marco'");
    assert.equal((await revisar(c)).body.estado, 'CON_CUENTA');
    assert.ok((await revisar('123')).body.campos.cedula);
    assert.ok((await revisar('1710034065', 'ZZZZ9999')).body.campos.codigoReferido, 'solo con una invitación real');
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
