import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { crearParametros } from '../src/comun/parametros.mjs';
import { crearAcreditacion } from '../src/modulos/puntos/aplicacion/acreditacion.mjs';
import { crearMovimientosPg } from '../src/modulos/puntos/repositorios/movimientos-pg.mjs';
import { hoyEcuador } from '../src/comun/dominio/calendario.mjs';
import { Database } from '../src/database.mjs';
import { createApi } from '../src/api.mjs';
import { ReplicaInstitucional } from '../src/infraestructura/fuente-institucional.mjs';
import { BaseClientesMemoria } from '../src/infraestructura/base-clientes.mjs';
import { baseAislada } from './aislamiento-pg.mjs';
import { cedulaDePrueba, NACIMIENTO } from './cedulas.mjs';

// Pruebas del Sprint 3 (HU-017 a HU-029) y de la validación automática revisada en la auditoría 1.
for (const clave of ['SMTP_SERVICE', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_ACCESS_TOKEN'])
  delete process.env[clave];

const dia = (desplazamiento) => {
  const base = new Date(hoyEcuador() + 'T12:00:00Z');
  base.setUTCDate(base.getUTCDate() + desplazamiento);
  return base.toISOString().slice(0, 10);
};
let ip = 0;
const desdeOtraIp = (req) => req.set('X-Forwarded-For', '10.8.' + Math.floor(++ip / 250) + '.' + (ip % 250));
const datosAlta = (datos) => ({
  provincia: 'Loja', cedula: cedulaDePrueba(datos.celular), fechaNacimiento: NACIMIENTO, ...datos, clave: 'Valida2026!', confirmacionClave: 'Valida2026!', aceptaTerminos: true, versionAviso: '0.1',
});

void test('Sprint 3: validación automática, campañas, saldo y reglas de puntos', async (t) => {
  process.env.SEED_DEMO = 'true';
  process.env.NODE_ENV = 'test';
  process.env.ENABLE_DEV_RESET_LINK = 'true';
  const aislada = await baseAislada();
  const db = new Database(aislada.url, { esquema: aislada.esquema });
  const replica = new ReplicaInstitucional(db);
  // Base de clientes de la Cooperativa por correo (nueva lógica de referidos).
  const clientes = new BaseClientesMemoria({ 'cliente@ejemplo.ec': { activa: true } });
  const api = await createApi(db, { fuente: replica, baseClientes: clientes, programar: false });
  const app = express();
  app.set('trust proxy', true);
  app.use('/api/v1', api.router);
  const corte = [
    { identificador: 'T-CAMP', tipoCuenta: 'ahorros', numero: '3100000001', correo: 'campania@ejemplo.ec', habilitada: true },
    { identificador: 'T-PAUSA', tipoCuenta: 'ahorros', numero: '3100000002', correo: 'pausa@ejemplo.ec', habilitada: true },
    { identificador: 'T-S2', tipoCuenta: 'ahorros', numero: '3100000003', correo: 'socio2@ejemplo.ec', habilitada: true },
    { identificador: 'T-S2', tipoCuenta: 'corriente', numero: '3100000004', correo: 'mismo-titular@ejemplo.ec', habilitada: true },
    { identificador: 'T-FALLA', tipoCuenta: 'ahorros', numero: '3100000005', correo: 'falla@ejemplo.ec', habilitada: true },
    { identificador: 'T-VIEJA', tipoCuenta: 'ahorros', numero: '3100000006', correo: 'vieja@ejemplo.ec', habilitada: true },
    { identificador: 'T-INHAB', tipoCuenta: 'ahorros', numero: '3100000007', correo: 'inhabilitada@ejemplo.ec', habilitada: false },
  ];
  await replica.cargar(corte, { referencia: 'corte-prueba-sprint-3', fechaCorte: new Date().toISOString() });
  await api.procesar();

  const admin = request.agent(app),
    socio = request.agent(app),
    socio2 = request.agent(app);
  const primero = await admin.post('/api/v1/auth/login').send({ correo: 'admin@suma.ec', clave: 'Suma2026!' });
  await admin.post('/api/v1/auth/2fa').send({ desafioId: primero.body.desafioId, codigo: primero.body.devCodigo });
  assert.equal((await socio.post('/api/v1/auth/login').send({ correo: 'socio@suma.ec', clave: 'Suma2026!' })).status, 200);
  const [socioDemo] = await db.query('SELECT id FROM "Usuario" WHERE nombre=$1', ['Daniela Medina']);
  const codigoSocio = (await socio.post('/api/v1/referidos/mi-codigo').send({})).body.codigo;

  /** Alta completa: registro y confirmación del correo, que dispara la validación automática. */
  const registrar = async (datos) => {
    const alta = await desdeOtraIp(request(app).post('/api/v1/auth/register')).send(datosAlta(datos));
    assert.equal(alta.status, 201, JSON.stringify(alta.body));
    const ok = await request(app).post('/api/v1/auth/confirmar-correo').send({ token: alta.body.token, codigo: alta.body.devCodigo });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const [usuario] = await db.query('SELECT id,"cuentaEstado" FROM "Usuario" WHERE nombre=$1', [datos.nombre]);
    return usuario;
  };
  const referidoDe = async (usuarioId) =>
    (await db.query('SELECT * FROM "Referido" WHERE "usuarioId"=$1 AND "eliminadoEn" IS NULL', [usuarioId]))[0];
  const campaniaBase = {
    titulo: 'Loja y Azuay suman', descripcion: 'Campaña de prueba', inicio: dia(-1), fin: dia(30),
    provincias: ['Loja', 'Azuay'], puntosSocio: 250, puntosReferido: 120,
  };
  let campaniaA;

  try {
    await t.test('HU-025 / RF-13-1 a RF-13-4: datos de la campaña', async () => {
      assert.equal((await socio.post('/api/v1/campanias').send(campaniaBase)).status, 403);
      const errores = async (cambio) => (await admin.post('/api/v1/campanias').send({ ...campaniaBase, ...cambio })).body;
      assert.ok((await errores({ titulo: 'x'.repeat(101) })).campos.titulo, 'RF-13-2: máximo 100 caracteres');
      const fechas = await errores({ fin: campaniaBase.inicio });
      assert.equal(fechas.detail, 'La fecha de fin debe ser posterior a la de inicio.', 'RF-13-1');
      assert.ok((await errores({ provincias: [] })).campos.provincias, 'RF-13-4: al menos 1 provincia');
      assert.ok(
        (await errores({ provincias: ['Azuay', 'Bolívar', 'Cañar', 'Carchi', 'Chimborazo', 'Cotopaxi', 'El Oro', 'Loja', 'Napo'] })).campos.provincias,
        'RF-13-4: máximo 8 provincias',
      );
      assert.ok((await errores({ provincias: ['Atlántida'] })).campos.provincias);
      assert.ok((await errores({ puntosSocio: 0 })).campos.puntosSocio, 'RF-13-3: mínimo 1');
      assert.ok((await errores({ puntosReferido: 10001 })).campos.puntosReferido, 'RF-13-3: máximo 10 000');
      assert.ok((await errores({ puntosSocio: '1.5' })).campos.puntosSocio, 'RF-13-3: enteros');
      assert.ok((await errores({ titulo: '<b>Hola</b>' })).campos.titulo, 'RNF-12: sin HTML');
      const creada = await admin.post('/api/v1/campanias').send(campaniaBase);
      assert.equal(creada.status, 201);
      assert.equal(creada.body.estado, 'BORRADOR');
      assert.deepEqual(creada.body.provincias, ['Loja', 'Azuay']);
      campaniaA = creada.body;
      const lista = (await admin.get('/api/v1/campanias')).body;
      assert.equal(lista.porPagina, 20);
      assert.ok(lista.items.some((c) => c.id === campaniaA.id));
    });

    await t.test('HU-026 / RF-13-5 a RF-13-7 / RF-37: estados, superposición y aviso a las provincias', async () => {
      const estado = (id, nuevo) => admin.patch(`/api/v1/campanias/${id}/estado`).send({ estado: nuevo });
      assert.equal((await estado(campaniaA.id, 'PAUSADA')).status, 409, 'Borrador no pasa a Pausada');
      const inicio = Date.now();
      const activa = await estado(campaniaA.id, 'ACTIVA');
      assert.equal(activa.status, 200);
      assert.ok(Date.now() - inicio < 2000, 'RF-13-5: máximo 2 s');
      assert.ok(activa.body.avisados >= 1, 'RF-37: avisa a los usuarios de sus provincias');
      const avisos = () => socio.get('/api/v1/notificaciones').then((r) => r.body.filter((n) => n.titulo === 'Nueva campaña: ' + campaniaBase.titulo));
      assert.equal((await avisos()).length, 1);
      // RF-13-7: otra campaña activa no puede compartir provincia en fechas superpuestas.
      const otra = (await admin.post('/api/v1/campanias').send({ ...campaniaBase, titulo: 'Choque en Loja', provincias: ['Loja'] })).body;
      const choque = await estado(otra.id, 'ACTIVA');
      assert.equal(choque.status, 409);
      assert.match(choque.body.detail, /Loja/);
      const sinChoque = (await admin.post('/api/v1/campanias').send({ ...campaniaBase, titulo: 'El Oro crece', provincias: ['El Oro'] })).body;
      assert.equal((await estado(sinChoque.id, 'ACTIVA')).status, 200);
      // Pausar y reactivar no repite el aviso.
      assert.equal((await estado(campaniaA.id, 'PAUSADA')).status, 200);
      assert.equal((await estado(campaniaA.id, 'ACTIVA')).status, 200);
      assert.equal((await avisos()).length, 1);
      // RF-13-6: una Finalizada no se modifica.
      assert.equal((await estado(sinChoque.id, 'FINALIZADA')).status, 200);
      assert.equal((await admin.put(`/api/v1/campanias/${sinChoque.id}`).send(campaniaBase)).status, 409);
      assert.equal((await estado(sinChoque.id, 'ACTIVA')).status, 409);
      const bitacora = (await admin.get('/api/v1/actividad?accion=' + encodeURIComponent('Estado de campaña'))).body.items;
      assert.ok(bitacora.some((x) => x.objetivoId === campaniaA.id && x.datos.nuevo === 'ACTIVA'));
    });

    await t.test('HU-027 / RF-13-8: el socio ve las campañas vigentes de su provincia', async () => {
      const vigentes = (await socio.get('/api/v1/campanias/vigentes')).body;
      assert.equal(vigentes.provincia, 'Loja');
      assert.deepEqual(vigentes.items.map((c) => c.titulo), [campaniaBase.titulo]);
      assert.deepEqual(Object.keys(vigentes.items[0]).sort(), ['descripcion', 'fin', 'id', 'puntosReferido', 'puntosSocio', 'titulo']);
      assert.equal(vigentes.items[0].puntosSocio, 250);
      assert.equal(vigentes.items[0].fin, campaniaBase.fin);
    });

    await t.test('RF-12-2 / HU-021: con campaña activa ambas partes reciben sus puntos, una sola vez', async () => {
      const persona = await registrar({
        nombre: 'Carla Campaña', correo: 'campania@ejemplo.ec', celular: '0980000001',
        cuenta: '3100000001', tipoCuenta: 'ahorros', codigoReferido: codigoSocio,
      });
      assert.equal(persona.cuentaEstado, null, 'el referido no vincula cuenta: no la tiene');
      let ref = await referidoDe(persona.id);
      assert.equal(ref.estado, 'EN_REVISION', 'recibió el correo de apertura');
      assert.ok(ref.linkEnviadoEn);
      clientes.abrir('campania@ejemplo.ec');
      await api.validacion.reevaluarReferido(ref.id);
      ref = await referidoDe(persona.id);
      assert.equal(ref.estado, 'EXITOSO');
      assert.equal(ref.campania, campaniaBase.titulo);
      // Reintentos y procesos repetidos no duplican puntos ni avisos (RNF-20, RF-39-2).
      await Promise.all([api.validacion.reevaluarReferido(ref.id), api.validacion.reevaluarReferido(ref.id), api.procesar()]);
      const movimientos = await db.query('SELECT "usuarioId",cantidad,"campaniaId" FROM "MovimientoPuntos" WHERE "referidoId"=$1 ORDER BY cantidad', [ref.id]);
      assert.deepEqual(movimientos.map((m) => [m.usuarioId, m.cantidad]), [[persona.id, 120], [socioDemo.id, 250]]);
      assert.ok(movimientos.every((m) => m.campaniaId === campaniaA.id));
      const avisosSocio = (await socio.get('/api/v1/notificaciones')).body;
      assert.equal(avisosSocio.filter((n) => n.mensaje === 'Carla: ¡referido exitoso! Ya abrió su cuenta en la Cooperativa.').length, 1);
      assert.equal(avisosSocio.filter((n) => n.titulo === 'Tu referido está en revisión de cuenta').length, 1);
      assert.equal(avisosSocio.filter((n) => n.mensaje === 'Ganaste 250 puntos.').length, 1);
      // HU-020: la lista del socio no expone apellidos ni datos de contacto.
      const fila = (await socio.get('/api/v1/referidos')).body.items.find((x) => x.id === ref.id);
      assert.equal(fila.nombre, 'Carla');
      assert.equal(fila.causa, null);
      assert.deepEqual(fila.progreso.map((e) => [e.clave, e.estado]), [['INICIAL', 'HECHA'], ['EN_REVISION', 'HECHA'], ['EXITOSO', 'HECHA']]);
      // Al abrir su cuenta en la agencia queda como socia verificada (reconocida por su correo) y puede invitar.
      const [verificada] = await db.query('SELECT "cuentaEstado","codigoReferido" FROM "Usuario" WHERE id=$1', [persona.id]);
      assert.equal(verificada.cuentaEstado, 'APROBADO');
      assert.ok(verificada.codigoReferido);
    });

    await t.test('Cuenta presencial: quien ya es cliente se reconoce al registrarse, sin número de cuenta', async () => {
      clientes.abrir('ya-cliente@ejemplo.ec');
      const persona = await registrar({ nombre: 'Rosa Reconocida', correo: 'ya-cliente@ejemplo.ec', celular: '0980000010' });
      assert.equal(persona.cuentaEstado, 'APROBADO');
      const avisos = await db.query('SELECT titulo FROM "Notificacion" WHERE "usuarioId"=$1', [persona.id]);
      assert.ok(avisos.some((n) => n.titulo === 'Tu cuenta de la Cooperativa está verificada'));
      // Con la cuenta inactiva no se reconoce.
      clientes.abrir('inactiva@ejemplo.ec', false);
      const otra = await registrar({ nombre: 'Iván Inactivo', correo: 'inactiva@ejemplo.ec', celular: '0980000011' });
      assert.notEqual(otra.cuentaEstado, 'APROBADO');
      // Sin invitación y sin cuenta: se muestra como Comunidad SUMA y ve el camino para abrir su cuenta.
      const sesion = request.agent(app);
      await sesion.post('/api/v1/auth/login').send({ correo: 'inactiva@ejemplo.ec', clave: 'Valida2026!' });
      assert.equal((await sesion.get('/api/v1/auth/me')).body.rolNombre, 'Comunidad SUMA');
      const camino = (await sesion.get('/api/v1/mi-invitacion')).body;
      assert.equal(camino.socio, null);
      assert.deepEqual(camino.progreso.map((e) => e.estado), ['HECHA', 'EN_CURSO', 'PENDIENTE']);
      // Ya reconocida, conserva su rol y no ve el camino.
      const rosa = request.agent(app);
      await rosa.post('/api/v1/auth/login').send({ correo: 'ya-cliente@ejemplo.ec', clave: 'Valida2026!' });
      assert.equal((await rosa.get('/api/v1/auth/me')).body.rolNombre, 'Socio / Cliente');
      assert.equal((await rosa.get('/api/v1/mi-invitacion')).body, null);
      // Referidos de prueba de la semilla: entran con Suma2026! y van en "Cuenta en revisión".
      for (const correo of ['jorge@suma.ec', 'maria@suma.ec']) {
        const demo = request.agent(app);
        assert.equal((await demo.post('/api/v1/auth/login').send({ correo, clave: 'Suma2026!' })).status, 200, correo);
        const inv = (await demo.get('/api/v1/mi-invitacion')).body;
        assert.equal(inv.socio, 'Daniela');
        assert.equal(inv.estado, 'EN_REVISION');
      }
    });

    await t.test('RF-13-5: con la campaña Pausada no se acreditan sus puntos', async () => {
      assert.equal((await admin.patch(`/api/v1/campanias/${campaniaA.id}/estado`).send({ estado: 'PAUSADA' })).status, 200);
      assert.deepEqual((await socio.get('/api/v1/campanias/vigentes')).body.items, []);
      const persona = await registrar({
        nombre: 'Pablo Pausa', correo: 'pausa@ejemplo.ec', celular: '0980000002', codigoReferido: codigoSocio,
      });
      clientes.abrir('pausa@ejemplo.ec');
      const ref = await referidoDe(persona.id);
      assert.equal((await api.validacion.reevaluarReferido(ref.id)).estado, 'EXITOSO');
      const movimientos = await db.query('SELECT cantidad,"campaniaId" FROM "MovimientoPuntos" WHERE "referidoId"=$1', [ref.id]);
      assert.deepEqual(movimientos.map((m) => m.cantidad), [100, 100], 'sin campaña activa se aplica Puntos por referido');
      assert.ok(movimientos.every((m) => m.campaniaId === null));
      assert.equal((await admin.patch(`/api/v1/campanias/${campaniaA.id}/estado`).send({ estado: 'ACTIVA' })).status, 200);
    });

    await t.test('Referidos: ya cliente no se refiere, cuenta no aprobada, plazo vencido y baja', async () => {
      const segundo = await registrar({
        nombre: 'Sofía Segunda', correo: 'socio2@ejemplo.ec', celular: '0980000003', cuenta: '3100000003', tipoCuenta: 'ahorros',
      });
      assert.equal(segundo.cuentaEstado, 'APROBADO', 'el socio sigue vinculando su cuenta por número');
      await socio2.post('/api/v1/auth/login').send({ correo: 'socio2@ejemplo.ec', clave: 'Valida2026!' });
      const codigo2 = (await socio2.post('/api/v1/referidos/mi-codigo').send({})).body.codigo;
      // Quien ya es cliente de la Cooperativa no puede ser referido, ni por enlace ni a mano.
      const cliente = await desdeOtraIp(request(app).post('/api/v1/auth/register')).send(
        datosAlta({ nombre: 'Clara Cliente', correo: 'cliente@ejemplo.ec', celular: '0980000004', codigoReferido: codigo2 }),
      );
      assert.equal(cliente.status, 409);
      assert.ok(cliente.body.campos.codigoReferido);
      const aMano = await admin.post('/api/v1/referidos').send({
        nombre: 'Clara Cliente', correo: 'cliente@ejemplo.ec', celular: '0980000004', consentimiento: true,
        socioId: (await socio2.get('/api/v1/auth/me')).body.id,
      });
      assert.equal(aMano.status, 409);
      assert.ok(aMano.body.campos.correo);
      // La Cooperativa no aprueba la cuenta (aparece inactiva): Rechazado con causa.
      const inhabilitada = await registrar({
        nombre: 'Inés Inhabilitada', correo: 'inhabilitada@ejemplo.ec', celular: '0980000005', codigoReferido: codigo2,
      });
      const rechazada = await referidoDe(inhabilitada.id);
      assert.equal(rechazada.estado, 'EN_REVISION');
      clientes.abrir('inhabilitada@ejemplo.ec', false);
      assert.equal((await api.validacion.reevaluarReferido(rechazada.id)).estado, 'RECHAZADO');
      assert.equal((await referidoDe(inhabilitada.id)).causa, 'La Cooperativa no aprobó la apertura de la cuenta.');
      // No abre la cuenta dentro del plazo: Rechazado.
      const tarde = await registrar({ nombre: 'Tomás Tarde', correo: 'tarde@ejemplo.ec', celular: '0980000008', codigoReferido: codigo2 });
      const refTarde = await referidoDe(tarde.id);
      await db.query('UPDATE "Referido" SET "linkEnviadoEn"=$2 WHERE id=$1', [refTarde.id, new Date(Date.now() - 31 * 86_400_000).toISOString()]);
      assert.equal((await api.validacion.reevaluarReferido(refTarde.id)).estado, 'RECHAZADO');
      assert.match((await referidoDe(tarde.id)).causa, /plazo de 30 días/);
      // La persona se da de baja mientras está en revisión: el referido queda Rechazado.
      const baja = await registrar({ nombre: 'Berta Baja', correo: 'baja@ejemplo.ec', celular: '0980000009', codigoReferido: codigo2 });
      const enEspera = await referidoDe(baja.id);
      assert.equal(enEspera.estado, 'EN_REVISION');
      const persona = request.agent(app);
      await persona.post('/api/v1/auth/login').send({ correo: 'baja@ejemplo.ec', clave: 'Valida2026!' });
      assert.equal((await persona.post('/api/v1/auth/perfil/baja').send({ clave: 'Valida2026!' })).status, 200);
      const tras = (await db.query('SELECT estado,causa FROM "Referido" WHERE id=$1', [enEspera.id]))[0];
      assert.equal(tras.estado, 'RECHAZADO');
      assert.equal(tras.causa, 'La persona dio de baja su cuenta.');
      const vista = (await socio2.get('/api/v1/referidos')).body.items.find((x) => x.id === enEspera.id);
      assert.equal(vista.causa, 'La persona dio de baja su cuenta.');
      assert.equal(vista.progreso.at(-1).clave, 'RECHAZADO');
    });

    await t.test('RNF-20: una falla al acreditar revierte la aprobación completa', async () => {
      assert.equal((await admin.patch(`/api/v1/campanias/${campaniaA.id}/estado`).send({ estado: 'PAUSADA' })).status, 200);
      await db.query('UPDATE "Configuracion" SET valor=$2 WHERE clave=$1', ['puntosReferido', 'roto']);
      const persona = await registrar({
        nombre: 'Fabián Falla', correo: 'falla@ejemplo.ec', celular: '0980000006', codigoReferido: codigoSocio,
      });
      const ref = await referidoDe(persona.id);
      clientes.abrir('falla@ejemplo.ec');
      await assert.rejects(api.validacion.reevaluarReferido(ref.id));
      assert.equal((await referidoDe(persona.id)).estado, 'EN_REVISION', 'sin aprobación parcial');
      assert.equal((await db.query('SELECT 1 FROM "MovimientoPuntos" WHERE "referidoId"=$1', [ref.id])).length, 0);
      await db.query('UPDATE "Configuracion" SET valor=$2 WHERE clave=$1', ['puntosReferido', '100']);
      assert.equal((await api.validacion.reevaluarReferido(ref.id)).estado, 'EXITOSO');
      assert.equal((await db.query('SELECT 1 FROM "MovimientoPuntos" WHERE "referidoId"=$1', [ref.id])).length, 2);
      assert.equal((await admin.patch(`/api/v1/campanias/${campaniaA.id}/estado`).send({ estado: 'ACTIVA' })).status, 200);
    });

    await t.test('RF-50 / RNF-07 / RNF-09: fuente desactualizada conserva Pendiente y un reinicio reanuda el reintento', async () => {
      const hace3Dias = new Date(Date.now() - 3 * 86_400_000).toISOString();
      await replica.cargar(corte, { referencia: 'corte-antiguo', fechaCorte: hace3Dias });
      const persona = await registrar({
        nombre: 'Vera Vieja', correo: 'vieja@ejemplo.ec', celular: '0980000007', cuenta: '3100000006', tipoCuenta: 'ahorros',
      });
      assert.equal(persona.cuentaEstado, 'PENDIENTE');
      const [v] = await db.query('SELECT "tipoCausa",causa,"siguienteReintento" FROM "ValidacionCuenta" WHERE "usuarioId"=$1', [persona.id]);
      assert.equal(v.tipoCausa, 'TECNICA');
      assert.match(v.causa, /desactualizada/);
      assert.ok(v.siguienteReintento);
      await replica.cargar(corte, { referencia: 'corte-nuevo', fechaCorte: new Date().toISOString() });
      // Otro proceso del servidor (reinicio) retoma el reintento persistido sin duplicar nada.
      const reiniciada = await createApi(db, { fuente: new ReplicaInstitucional(db), baseClientes: clientes, programar: false });
      await reiniciada.procesar(new Date(Date.now() + 5 * 60_000 + 1000));
      const [final] = await db.query('SELECT "cuentaEstado" FROM "Usuario" WHERE id=$1', [persona.id]);
      assert.equal(final.cuentaEstado, 'APROBADO');
      const avisos = await db.query('SELECT titulo FROM "Notificacion" WHERE "usuarioId"=$1 AND titulo LIKE $2', [persona.id, 'Validación de tu cuenta%']);
      assert.deepEqual(avisos.map((a) => a.titulo).sort(), ['Validación de tu cuenta en proceso', 'Validación de tu cuenta vinculada']);
    });

    await t.test('HU-019 / RF-11-5: quien ya tiene cuenta acepta la invitación al iniciar sesión', async () => {
      const persona = await registrar({ nombre: 'Elena Existente', correo: 'existente@ejemplo.ec', celular: '0980000020' });
      const agente = request.agent(app);
      assert.equal((await agente.post('/api/v1/auth/login').send({ correo: 'existente@ejemplo.ec', clave: 'Valida2026!' })).status, 200);
      const aceptar = (codigo) => agente.post('/api/v1/referidos/aceptar-invitacion').send({ codigoReferido: codigo });
      assert.equal((await aceptar('NOEXISTE')).status, 400);
      const ok = await aceptar(codigoSocio);
      assert.equal(ok.status, 201, JSON.stringify(ok.body));
      assert.equal(ok.body.socio, 'Daniela');
      assert.equal(ok.body.estado, 'EN_REVISION', 'asociar no equivale a aprobar: recibe el enlace');
      assert.equal(ok.body.causa, 'Debe abrir su cuenta en una agencia de la Cooperativa; esperamos su confirmación.');
      const ref = await referidoDe(persona.id);
      assert.equal(ref.socioId, socioDemo.id);
      assert.equal((await aceptar(codigoSocio)).status, 409, 'un solo socio referidor');
      // Su propio enlace no sirve y una cuenta de más de 30 días no se asocia.
      const propio = (await socio2.post('/api/v1/referidos/mi-codigo').send({})).body.codigo;
      const antigua = await registrar({ nombre: 'Omar Antiguo', correo: 'antiguo3@ejemplo.ec', celular: '0980000021' });
      await db.query('UPDATE "Usuario" SET "creadoEn"=$2 WHERE id=$1', [antigua.id, new Date(Date.now() - 31 * 86_400_000)]);
      const viejo = request.agent(app);
      await viejo.post('/api/v1/auth/login').send({ correo: 'antiguo3@ejemplo.ec', clave: 'Valida2026!' });
      const tarde = await viejo.post('/api/v1/referidos/aceptar-invitacion').send({ codigoReferido: propio });
      assert.equal(tarde.status, 409);
      assert.match(tarde.body.detail, /30 días/);
      assert.equal((await socio2.post('/api/v1/referidos/aceptar-invitacion').send({ codigoReferido: propio })).status, 409);
      assert.equal((await request(app).post('/api/v1/referidos/aceptar-invitacion').send({ codigoReferido: propio })).status, 401);
    });

    await t.test('HU-011: solo administración corrige los datos de un referido; el socio solo consulta su avance', async () => {
      const datosRosa = {
        nombre: 'Rosa Pérez', correo: 'rosa@ejemplo.ec', celular: '0980000010', consentimiento: true, notas: 'Llamar en la tarde',
      };
      assert.equal((await socio.post('/api/v1/referidos').send(datosRosa)).status, 403, 'el socio invita con su enlace');
      const creado = await admin.post('/api/v1/referidos').send({ ...datosRosa, socioId: socioDemo.id });
      assert.equal(creado.status, 201);
      assert.equal(creado.body.editable, true);
      const vista = (await socio.get('/api/v1/referidos')).body.items.find((x) => x.id === creado.body.id);
      assert.equal(vista.editable, false, 'el socio no edita ni da de baja');
      assert.equal((await socio.get('/api/v1/referidos/' + creado.body.id)).status, 403);
      assert.equal((await socio.patch('/api/v1/referidos/' + creado.body.id).send(datosRosa)).status, 403);
      const datos = (await admin.get('/api/v1/referidos/' + creado.body.id)).body;
      assert.equal(datos.correo, 'rosa@ejemplo.ec');
      assert.equal(datos.notas, 'Llamar en la tarde');
      const editado = await admin.patch('/api/v1/referidos/' + creado.body.id).send({ ...datos, celular: '0980000011' });
      assert.equal(editado.status, 200);
      assert.equal((await admin.get('/api/v1/referidos/' + creado.body.id)).body.celular, '0980000011');
    });

    await t.test('HU-024: CSV de pendientes para el equipo comercial', async () => {
      assert.equal((await socio.get('/api/v1/referidos/exportar')).status, 403);
      const inicio = Date.now();
      const csv = await admin.get('/api/v1/referidos/exportar');
      assert.ok(Date.now() - inicio < 10_000, 'máximo 10 s');
      assert.equal(csv.status, 200);
      const [cabecera] = csv.text.replace('﻿', '').split('\r\n');
      assert.equal(cabecera, '"Nombre","Correo","Celular","Socio referidor","Fecha de registro"');
      assert.match(csv.text, /rosa@ejemplo\.ec/);
      assert.doesNotMatch(csv.text, /campania@ejemplo\.ec/, 'solo los que siguen en curso');
      const registro = (await admin.get('/api/v1/actividad?accion=' + encodeURIComponent('Exportación de referidos pendientes'))).body.items[0];
      assert.ok(registro.datos.registros >= 1);
    });

    await t.test('HU-028 / RF-12-3 / RF-12-4: saldo disponible, acumulado e historial de 20 por página', async () => {
      await db.query('UPDATE "Configuracion" SET valor=$2 WHERE clave=$1', ['puntosTrivia', '3']);
      // Como en producción, cada movimiento queda en la campaña de premios vigente (HU-064).
      const servicio = crearAcreditacion({
        movimientos: crearMovimientosPg(db), parametros: crearParametros({ db }).ajustes,
        notificar: () => null, temporadaDe: async (client) => (await api.temporadas.vigente(client)).id,
      });
      for (let i = 1; i <= 21; i++) {
        const fecha = new Date(Date.now() + i * 1000).toISOString();
        await db.transaction((client) => servicio.registrar('TRIVIA', 1000 + i, [socioDemo.id], fecha, client));
      }
      const pagina1 = (await socio.get('/api/v1/puntos')).body;
      const [suma] = await db.query('SELECT SUM(cantidad) AS total FROM "MovimientoPuntos" WHERE "usuarioId"=$1', [socioDemo.id]);
      assert.equal(pagina1.disponible, Number(suma.total));
      assert.equal(pagina1.acumulado, Number(suma.total));
      assert.equal(pagina1.porPagina, 20);
      assert.equal(pagina1.items.length, 20);
      const fechas = pagina1.items.map((m) => m.fecha);
      assert.deepEqual(fechas, [...fechas].sort().reverse(), 'del más reciente al más antiguo');
      assert.equal(pagina1.items[0].detalle, 'Partida de trivia');
      const pagina2 = (await socio.get('/api/v1/puntos?pagina=2')).body;
      assert.equal(pagina1.total, pagina1.items.length + pagina2.items.length);
      assert.ok(pagina2.items.some((m) => m.detalle.startsWith('Referido exitoso: Carla')));
      assert.equal((await admin.get('/api/v1/puntos')).status, 403, 'módulo del socio');
    });

    await t.test('HU-029 / RF-14-3 / RF-14-4: reglas de puntos con bitácora', async () => {
      const config = (await admin.get('/api/v1/configuracion')).body;
      assert.equal((await admin.put('/api/v1/configuracion').send({ ...config, puntosTaller: '10001' })).status, 400);
      assert.equal((await admin.put('/api/v1/configuracion').send({ ...config, puntosTaller: '2.5' })).status, 400);
      assert.equal((await admin.put('/api/v1/configuracion').send({ ...config, valorPunto: '0.255' })).status, 400);
      assert.equal((await admin.put('/api/v1/configuracion').send({ ...config, puntosTaller: '40', valorPunto: '0.25' })).status, 200);
      const bitacora = (await admin.get('/api/v1/actividad?accion=' + encodeURIComponent('Parámetro actualizado'))).body.items;
      assert.ok(bitacora.some((x) => x.datos.parametro === 'puntosTaller' && x.datos.nuevo === '40'));
      assert.ok(bitacora.some((x) => x.datos.parametro === 'valorPunto' && x.datos.nuevo === '0.25'));
      assert.equal((await socio.get('/api/v1/puntos')).body.valorPunto, '0.25');
    });

    await t.test('HU-006 / HU-007: bienvenida configurada y bitácora de origen Sistema', async () => {
      const config = (await admin.get('/api/v1/configuracion')).body;
      assert.equal((await socio.get('/api/v1/overview')).body.bienvenida, config.mensajeBienvenida);
      assert.equal((await admin.get('/api/v1/actividad/opciones')).body.sistema, true);
      const sistema = (await admin.get('/api/v1/actividad?usuarioId=sistema')).body;
      assert.ok(sistema.total > 0);
      assert.ok(sistema.items.every((x) => x.actor === 'Sistema' && x.usuarioId === null));
    });

    await t.test('RF-13-6: una campaña vencida se finaliza sola y deja de bonificar', async () => {
      const [vencida] = await db.query(
        `INSERT INTO "Campania" (titulo,inicio,fin,provincias,"puntosSocio","puntosReferido",estado,"creadoEn","actualizadoEn")
         VALUES ('Vencida',$1,$2,'["Napo"]',5,5,'ACTIVA',$3,$3) RETURNING id`,
        [dia(-10), dia(-1), new Date().toISOString()],
      );
      const resultado = await api.procesar();
      assert.ok(resultado.campaniasFinalizadas >= 1);
      const [fila] = await db.query('SELECT estado FROM "Campania" WHERE id=$1', [vencida.id]);
      assert.equal(fila.estado, 'FINALIZADA');
    });

    await t.test('RF-27-1 / RF-30 / RNF-12: moderación previa de publicaciones y comentarios', async () => {
      const validar = (agente, texto, tipo = 'comentario') => agente.post('/api/v1/comunidad/validar').send({ tipo, texto });
      assert.equal((await request(app).post('/api/v1/comunidad/validar').send({ tipo: 'comentario', texto: 'Hola' })).status, 401);
      const bueno = await validar(socio, '  Qué buen taller, gracias  ');
      assert.equal(bueno.status, 200);
      assert.equal(bueno.body.texto, 'Qué buen taller, gracias');
      for (const malo of ['Cooperativa de mrd', 'mierda', 'Cooperativa basura', 'cooperativa de M1ERD4aaa', 'p.u.t.a', 'eres un idiota']) {
        const r = await validar(socio, malo);
        assert.equal(r.status, 422, malo);
        assert.match(r.body.detail, /normas de la comunidad/);
        assert.doesNotMatch(r.body.detail, /mrd|mierda|puta|idiota/i, 'no revela la palabra detectada');
      }
      assert.equal((await validar(socio, 'Llámame al 0991234567')).status, 422, 'datos de contacto');
      assert.equal((await validar(socio, 'Visita www.gana-rapido.com', 'publicacion')).status, 422, 'enlaces');
      assert.equal((await validar(socio, 'x'.repeat(251))).status, 400, 'RF-27-1: máximo 250 caracteres');
      assert.equal((await validar(socio, 'Buen día a todos. '.repeat(25).slice(0, 450), 'publicacion')).status, 200, 'RF-26-1: 500');
      assert.equal((await validar(socio, 'Gané 1000 puntos y la computadora del sorteo')).status, 200, 'sin falsos positivos');
      assert.equal((await validar(socio, 'Hoy toca sacar la basura y reciclar')).status, 200, 'basura en contexto neutro');
      // El administrador añade términos propios sin tocar código.
      assert.equal((await validar(socio, 'Son unos estafadores')).status, 200);
      const config = (await admin.get('/api/v1/configuracion')).body;
      assert.equal((await admin.put('/api/v1/configuracion').send({ ...config, palabrasBloqueadas: 'estafadores, rateros' })).status, 200);
      assert.equal((await validar(socio, 'Son unos ESTAFADORES')).status, 422);
      const [bitacora] = await db.query('SELECT * FROM "Actividad" WHERE accion=$1 ORDER BY id DESC LIMIT 1', ['Contenido bloqueado']);
      assert.equal(bitacora.usuarioId, socioDemo.id);
      const datos = typeof bitacora.datos === 'string' ? JSON.parse(bitacora.datos) : bitacora.datos;
      assert.equal(datos.motivo, 'OFENSIVO');
      assert.doesNotMatch(JSON.stringify(bitacora), /estafadores/i, 'la bitácora no guarda el texto');
    });
  } finally {
    await db.close();
    await aislada.limpiar();
  }
});
