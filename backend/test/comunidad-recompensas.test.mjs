import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import request from 'supertest';
import { Database } from '../src/database.mjs';
import { hashPassword } from '../src/modulos/accesos/dominio/clave.mjs';
import { createApi } from '../src/api.mjs';
import { ReplicaInstitucional } from '../src/infraestructura/fuente-institucional.mjs';
import { BaseClientesMemoria } from '../src/infraestructura/base-clientes.mjs';
import { firma, tipoDeImagen } from '../src/modulos/comunidad/dominio/muro.mjs';
import { baseAislada } from './aislamiento-pg.mjs';

// Sprint 5: comunidad (HU-047 a 050), recompensas (HU-044 a 046 y 058) y reportes (HU-054).
for (const clave of ['SMTP_SERVICE', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_ACCESS_TOKEN'])
  delete process.env[clave];

let ip = 0;
const desdeOtraIp = (req) => req.set('X-Forwarded-For', '10.11.' + Math.floor(++ip / 250) + '.' + (ip % 250));
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);

void test('Sprint 5: comunidad, recompensas y reportes', async (t) => {
  process.env.SEED_DEMO = 'true';
  process.env.NODE_ENV = 'test';
  process.env.ENABLE_DEV_RESET_LINK = 'true';
  const archivos = await mkdtemp(join(tmpdir(), 'suma-archivos-'));
  process.env.SUMA_ARCHIVOS_DIR = archivos;
  const aislada = await baseAislada();
  const db = new Database(aislada.url, { esquema: aislada.esquema });
  const api = await createApi(db, { fuente: new ReplicaInstitucional(db), baseClientes: new BaseClientesMemoria({}), programar: false });
  const app = express();
  app.set('trust proxy', true);
  app.use('/api/v1', api.router);

  const entrar = async (correo) => {
    const agente = request.agent(app);
    const r = await desdeOtraIp(agente.post('/api/v1/auth/login')).send({ correo, clave: 'Suma2026!' });
    if (r.body.desafioId) await agente.post('/api/v1/auth/2fa').send({ desafioId: r.body.desafioId, codigo: r.body.devCodigo });
    else assert.equal(r.status, 200, JSON.stringify(r.body));
    return agente;
  };
  const nuevoSocio = async (nombre, correo, estado = 'APROBADO') => {
    const [u] = await db.query(
      `INSERT INTO "Usuario" (correo,nombre,rol,"passwordHash","correoIndice","cuentaEstado",provincia) VALUES ($1,$2,'SOCIO',$3,$4,$5,'Loja') RETURNING id`,
      [db.datos.cifrar('correo', correo), nombre, hashPassword('Suma2026!'), db.datos.correoIndice(correo), estado],
    );
    return { id: u.id, agente: await entrar(correo) };
  };
  const admin = await entrar('admin@suma.ec');
  const gestor = await entrar('gestor@suma.ec');
  const socio = await entrar('socio@suma.ec');
  const asesor = await entrar('asesor@suma.ec');
  const ana = await nuevoSocio('Ana Paz Ríos', 'ana.paz@suma.ec');
  const beto = await nuevoSocio('Beto Cueva', 'beto.cueva@suma.ec');
  const caro = await nuevoSocio('Caro Luna', 'caro.luna@suma.ec');
  const invitado = await nuevoSocio('Iván Sol', 'ivan.sol@suma.ec', 'PENDIENTE');
  const avisos = async (agente, titulo) => (await agente.get('/api/v1/notificaciones')).body.filter((n) => n.titulo.startsWith(titulo));
  const darPuntos = async (id, cantidad) => {
    const r = await admin.post(`/api/v1/usuarios/${id}/ajuste-puntos`).send({ cantidad, motivo: 'Puntos para las pruebas' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
  };
  const saldo = async (agente) => (await agente.get('/api/v1/recompensas')).body.saldo;

  try {
    await t.test('HU-047 / RF-26: publicar, validar, editar y eliminar solo lo propio', async () => {
      assert.equal((await ana.agente.post('/api/v1/muro').send({ texto: '   ' })).status, 400);
      assert.equal((await ana.agente.post('/api/v1/muro').send({ texto: 'x'.repeat(501) })).status, 400);
      const p = await ana.agente.post('/api/v1/muro').send({ texto: 'Hoy abrí mi fondo de emergencia', oficial: true, categoria: 'ANUNCIO' });
      assert.equal(p.status, 201, JSON.stringify(p.body));
      assert.equal(p.body.autor, 'Ana P.', 'sin nombre completo');
      assert.equal(p.body.oficial, false, 'RF-26-4: un socio no publica como oficial');
      assert.equal(p.body.categoria, 'COMUNIDAD');
      const muro = (await socio.get('/api/v1/muro')).body;
      assert.ok(!JSON.stringify(muro).includes('ana.paz@suma.ec'));
      assert.equal(muro.items.find((x) => x.id === p.body.id).mia, false);
      assert.equal((await socio.put(`/api/v1/muro/${p.body.id}`).send({ texto: 'Cambiada' })).status, 403, 'RF-26-5');
      assert.equal((await admin.delete(`/api/v1/muro/${p.body.id}`)).status, 403);
      const editada = await ana.agente.put(`/api/v1/muro/${p.body.id}`).send({ texto: 'Ya tengo mi fondo' });
      assert.equal(editada.body.texto, 'Ya tengo mi fondo');
      assert.equal(editada.body.editada, true);
      assert.equal((await ana.agente.delete(`/api/v1/muro/${p.body.id}`)).status, 200);
      assert.ok(!(await ana.agente.get('/api/v1/muro')).body.items.some((x) => x.id === p.body.id));
      assert.equal((await ana.agente.delete(`/api/v1/muro/${p.body.id}`)).status, 404);
      assert.equal((await asesor.get('/api/v1/muro')).status, 403);
      assert.equal((await request(app).get('/api/v1/muro')).status, 401);
      assert.equal((await ana.agente.get('/api/v1/muro/abc/comentarios')).status, 404);
    });

    await t.test('HU-047 / RF-26-2: imágenes JPG o PNG revisadas por su contenido y solo propias', async () => {
      const subir = (agente, datos, tipo = 'image/png') => agente.post('/api/v1/muro/imagenes').set('Content-Type', tipo).send(datos);
      assert.equal((await subir(ana.agente, Buffer.from('<svg onload=alert(1)>'))).status, 415);
      assert.equal((await subir(ana.agente, Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]))).status, 413);
      const ok = await subir(ana.agente, PNG);
      assert.equal(ok.status, 201, JSON.stringify(ok.body));
      assert.equal((await beto.agente.post('/api/v1/muro').send({ texto: 'Foto ajena', imagenId: ok.body.id })).status, 404);
      const p = await ana.agente.post('/api/v1/muro').send({ texto: 'Con foto', imagenId: ok.body.id });
      assert.equal(p.body.imagenId, ok.body.id);
      assert.equal((await beto.agente.get('/api/v1/archivos/' + ok.body.id)).headers['content-type'], 'image/png');
      assert.throws(() => tipoDeImagen(Buffer.from([0xff, 0xd8])), /JPG o PNG/);
      assert.equal(firma('  '), 'Socio');
    });

    let oficial;
    await t.test('HU-049 / RF-29: contenido oficial, filtros y hasta 3 fijadas de 1 a 30 días', async () => {
      assert.ok((await gestor.post('/api/v1/muro').send({ texto: 'Sin título', categoria: 'ANUNCIO' })).body.campos.titulo);
      assert.ok((await gestor.post('/api/v1/muro').send({ titulo: 'Aviso', texto: 'Texto', categoria: 'COMUNIDAD' })).body.campos.categoria);
      assert.ok((await gestor.post('/api/v1/muro').send({ titulo: 'Aviso', texto: 'Texto', categoria: 'ANUNCIO', enlace: 'https://malo.ec' })).body.campos.enlace);
      const ids = [];
      for (let i = 1; i <= 4; i++)
        ids.push((await gestor.post('/api/v1/muro').send({ titulo: 'Anuncio ' + i, texto: 'Detalle', categoria: 'ANUNCIO', enlace: '/panel/retos' })).body.id);
      [oficial] = ids;
      const fijar = (agente, id, dias) => agente.put(`/api/v1/muro/${id}/fijar`).send({ dias });
      assert.equal((await fijar(ana.agente, oficial, 3)).status, 403);
      assert.ok((await fijar(gestor, oficial, 31)).body.campos.dias);
      assert.ok((await fijar(gestor, oficial, -1)).body.campos.dias);
      for (const id of ids.slice(0, 3)) assert.equal((await fijar(gestor, id, 7)).body.fijada, true);
      assert.equal((await fijar(gestor, ids[3], 7)).status, 409, 'máximo 3');
      const primera = (await ana.agente.get('/api/v1/muro')).body;
      assert.deepEqual(primera.items.slice(0, 3).map((x) => x.fijada), [true, true, true]);
      assert.equal(primera.items[0].autor, 'Cooperativa Padre Julián Lorente');
      assert.equal((await fijar(gestor, ids[0], 0)).body.fijada, false);
      await db.query('UPDATE "Publicacion" SET "fijadaHasta"=$1 WHERE id=$2', [new Date(Date.now() - 1000).toISOString(), ids[1]]);
      assert.equal((await fijar(gestor, ids[3], 7)).status, 200, 'una fijación vencida libera su lugar');
      const anuncios = (await ana.agente.get('/api/v1/muro?categoria=ANUNCIO')).body;
      assert.ok(anuncios.items.every((x) => x.categoria === 'ANUNCIO'));
      assert.equal(anuncios.total, 6, '4 nuevas y 2 de demostración');
    });

    await t.test('HU-047 / RF-26-6: 10 por página sin repetir', async () => {
      for (let i = 0; i < 8; i++) await beto.agente.post('/api/v1/muro').send({ texto: 'Publicación número ' + i });
      const una = (await ana.agente.get('/api/v1/muro')).body;
      const dos = (await ana.agente.get('/api/v1/muro?pagina=2')).body;
      assert.equal(una.items.length, 10);
      assert.equal(new Set([...una.items, ...dos.items].map((x) => x.id)).size, una.items.length + dos.items.length);
    });

    await t.test('HU-048 / RF-27 y RF-28: comentarios en orden y una reacción por persona', async () => {
      const ruta = `/api/v1/muro/${oficial}/comentarios`;
      assert.equal((await ana.agente.post(ruta).send({ texto: 'x'.repeat(251) })).status, 400);
      const uno = (await ana.agente.post(ruta).send({ texto: 'Qué buena noticia' })).body;
      await beto.agente.post(ruta).send({ texto: 'Me apunto' });
      const lista = (await ana.agente.get(ruta)).body;
      assert.deepEqual(lista.map((c) => [c.autor, c.mio]), [['Ana P.', true], ['Beto C.', false]]);
      assert.equal((await beto.agente.delete('/api/v1/muro/comentarios/' + uno.id)).status, 403);
      assert.equal((await ana.agente.delete('/api/v1/muro/comentarios/' + uno.id)).status, 200);
      assert.equal((await ana.agente.get(ruta)).body.length, 1);
      const reaccion = (agente, meGusta) => agente.put(`/api/v1/muro/${oficial}/reaccion`).send({ meGusta });
      await Promise.all([reaccion(ana.agente, true), reaccion(ana.agente, true)]);
      assert.deepEqual((await reaccion(beto.agente, true)).body, { meGusta: true, reacciones: 2 });
      assert.deepEqual((await reaccion(ana.agente, false)).body, { meGusta: false, reacciones: 1 });
      assert.equal((await ana.agente.get('/api/v1/muro/tendencias')).body[0].id, oficial);
    });

    await t.test('HU-050 / RF-30: 3 reportes distintos ocultan; administración restaura o elimina', async () => {
      const { id } = (await ana.agente.post('/api/v1/muro').send({ texto: 'Mensaje que otros reportan' })).body;
      const reportar = (agente, motivo = 'SPAM') => agente.post(`/api/v1/muro/${id}/reportes`).send({ motivo });
      assert.equal((await reportar(ana.agente)).status, 409, 'no el propio');
      assert.ok((await reportar(beto.agente, 'NADA')).body.campos.motivo);
      assert.equal((await reportar(beto.agente)).status, 201);
      assert.equal((await reportar(beto.agente)).status, 409, 'uno por persona');
      await reportar(caro.agente, 'FALSO');
      assert.equal((await socio.get('/api/v1/muro')).body.items.some((x) => x.id === id), true, 'con 2 sigue visible');
      await reportar(socio, 'OFENSIVO');
      assert.equal((await ana.agente.get('/api/v1/muro')).body.items.some((x) => x.id === id), false);
      assert.equal((await beto.agente.post(`/api/v1/muro/${id}/comentarios`).send({ texto: 'Hola' })).status, 409);
      assert.equal((await avisos(ana.agente, 'Revisamos tu publicación')).length, 1);
      assert.equal((await gestor.get('/api/v1/moderacion')).status, 403);
      const caso = (await admin.get('/api/v1/moderacion')).body.items.find((x) => x.tipo === 'publicacion' && x.id === id);
      assert.deepEqual([caso.estado, caso.reportes, caso.motivos], ['OCULTA', 3, { SPAM: 1, FALSO: 1, OFENSIVO: 1 }]);
      const decidir = (accion) => admin.patch(`/api/v1/moderacion/publicacion/${id}`).send({ accion });
      assert.equal((await decidir('BORRAR')).status, 400);
      assert.equal((await decidir('RESTAURAR')).status, 200);
      assert.equal((await admin.get('/api/v1/moderacion')).body.items.length, 0);
      assert.equal((await ana.agente.get('/api/v1/muro')).body.items.some((x) => x.id === id), true);
      assert.equal((await decidir('ELIMINAR')).status, 200);
      assert.equal((await decidir('RESTAURAR')).status, 404, 'lo eliminado no vuelve');
      const [bitacora] = await db.query('SELECT 1 FROM "Actividad" WHERE accion=$1 AND "objetivoId"=$2', ['Contenido eliminado por moderación', id]);
      assert.ok(bitacora);
    });

    let termo;
    await t.test('HU-044 / RF-32: catálogo con nombre único, costo y stock válidos', async () => {
      assert.equal((await gestor.post('/api/v1/premios').send({ nombre: 'Gorra', costo: 10, stock: 1 })).status, 403);
      const malo = await admin.post('/api/v1/premios').send({ nombre: 'X', costo: 0, stock: 1.5 });
      assert.deepEqual(Object.keys(malo.body.campos).sort(), ['costo', 'nombre', 'stock']);
      const repetido = await admin.post('/api/v1/premios').send({ nombre: 'termo suma', costo: 10, stock: 1 });
      assert.equal(repetido.status, 409);
      assert.ok(repetido.body.campos.nombre);
      const nuevo = await admin.post('/api/v1/premios').send({ nombre: 'Gorra SUMA', descripcion: 'Ajustable', costo: 60, stock: 1 });
      assert.equal(nuevo.status, 201);
      termo = (await admin.get('/api/v1/recompensas')).body.items.find((p) => p.nombre === 'Gorra SUMA');
      await admin.patch(`/api/v1/premios/${termo.id}/estado`).send({ activo: false });
      assert.ok(!(await socio.get('/api/v1/recompensas')).body.items.some((p) => p.id === termo.id), 'inactivo no se ve');
      await admin.patch(`/api/v1/premios/${termo.id}/estado`).send({ activo: true });
      assert.equal((await asesor.get('/api/v1/recompensas')).status, 403);
    });

    await t.test('HU-058 / RF-34 y RF-35: favoritos, meta única y un solo aviso al alcanzarla', async () => {
      const favorito = (valor) => ana.agente.put(`/api/v1/premios/${termo.id}/favorito`).send({ favorito: valor });
      await favorito(true);
      await favorito(true);
      assert.equal((await db.query('SELECT * FROM "PremioFavorito" WHERE "usuarioId"=$1', [ana.id])).length, 1);
      const meta = await ana.agente.put('/api/v1/recompensas/meta').send({ premioId: termo.id });
      assert.equal(meta.body.meta.faltan, 60);
      await api.procesar();
      assert.equal((await avisos(ana.agente, '¡Alcanzaste tu meta!')).length, 0);
      await darPuntos(ana.id, 100);
      await api.procesar();
      await api.procesar();
      assert.equal((await avisos(ana.agente, '¡Alcanzaste tu meta!')).length, 1);
      assert.equal((await ana.agente.get('/api/v1/recompensas')).body.meta.faltan, 0);
    });

    await t.test('HU-045 / RF-33: canje todo o nada, sin gastar dos veces ni pasar del stock', async () => {
      const canjear = (agente, id) => agente.post(`/api/v1/premios/${id}/canje`).send({});
      assert.equal((await canjear(invitado.agente, termo.id)).status, 403, 'sin cuenta verificada');
      assert.match((await canjear(beto.agente, termo.id)).body.detail, /Te faltan 60 puntos/);
      await darPuntos(beto.id, 100);
      const resultados = await Promise.all([canjear(ana.agente, termo.id), canjear(beto.agente, termo.id)]);
      assert.deepEqual(resultados.map((r) => r.status).sort(), [201, 409], 'una sola unidad');
      const [ganador, otro] = resultados[0].status === 201 ? [ana, beto] : [beto, ana];
      assert.equal(await saldo(ganador.agente), 40);
      assert.equal(await saldo(otro.agente), 100, 'el que no canjeó conserva sus puntos');
      assert.ok(!(await ana.agente.get('/api/v1/recompensas')).body.items.some((p) => p.id === termo.id), 'agotado no se ve');
      const barato = (await admin.post('/api/v1/premios').send({ nombre: 'Esfero', costo: 70, stock: 9 })).body;
      const dobles = await Promise.all([canjear(otro.agente, barato.id), canjear(otro.agente, barato.id)]);
      assert.deepEqual(dobles.map((r) => r.status).sort(), [201, 409], 'el saldo no se gasta dos veces');
      assert.equal(await saldo(otro.agente), 30);
      const resumen = (await otro.agente.get('/api/v1/puntos/resumen')).body;
      assert.equal(resumen.acumulado, 100, 'RF-16-1: canjear no baja el nivel');
      const movimiento = (await otro.agente.get('/api/v1/puntos')).body.items[0];
      assert.equal(movimiento.cantidad, -70);
      assert.equal((await otro.agente.get('/api/v1/canjes/mios')).body.items.length, 1);
    });

    await t.test('HU-046 / RF-33-4 y RF-33-5: entrega en orden, con aviso y filtro por fechas', async () => {
      const lista = (await admin.get('/api/v1/canjes')).body;
      assert.equal(lista.total, 2);
      assert.match(lista.items[0].codigo, /^[A-Z2-9]{8}$/);
      assert.equal((await ana.agente.get('/api/v1/canjes')).status, 403);
      const { id } = (await ana.agente.get('/api/v1/canjes/mios')).body.items[0];
      const pasar = (estado) => admin.patch('/api/v1/canjes/' + id).send({ estado });
      assert.equal((await pasar('ENTREGADO')).status, 409, 'no salta pasos');
      assert.equal((await pasar('LISTO')).status, 200);
      assert.equal((await pasar('PENDIENTE')).status, 409, 'no retrocede');
      assert.equal((await pasar('ENTREGADO')).status, 200);
      assert.equal((await pasar('ENTREGADO')).status, 409);
      assert.equal((await avisos(ana.agente, 'Tu premio está listo')).length, 1);
      assert.equal((await avisos(ana.agente, 'Entregamos tu premio')).length, 1);
      assert.equal((await admin.get('/api/v1/canjes?estado=ENTREGADO')).body.total, 1);
      assert.equal((await admin.get('/api/v1/canjes?hasta=2020-01-01')).body.total, 0);
      assert.equal((await admin.get('/api/v1/canjes?desde=2026-02-01&hasta=2026-01-01')).status, 400);
    });

    await t.test('HU-054 / RF-45: indicadores reales, costo por captación, participación y CSV', async () => {
      await darPuntos(caro.id, 40);
      await darPuntos(caro.id, -40);
      const tablero = (await admin.get('/api/v1/indicadores')).body;
      const valor = (id) => tablero.indicadores.find((i) => i.id === id).valor;
      assert.equal(tablero.indicadores.length, 6);
      assert.ok(tablero.indicadores.every((i) => !i.disponibleDesde));
      assert.equal(valor('canjeados'), 130);
      const [{ suma }] = await db.query('SELECT SUM(cantidad)::int AS suma FROM "MovimientoPuntos" WHERE cantidad>0');
      assert.equal(valor('otorgados'), suma, 'lo canjeado o descontado no resta de lo otorgado');
      const taller = (await socio.get('/api/v1/talleres')).body.items.find((x) => x.estado === 'PUBLICADO');
      assert.equal((await socio.post(`/api/v1/talleres/${taller.id}/inscripcion`).send({})).status < 300, true);
      assert.equal((await admin.get('/api/v1/indicadores')).body.indicadores.find((i) => i.id === 'talleres').valor, valor('talleres') + 1);
      // Dos referidos exitosos y 100 puntos por referidos: 100 × 0,05 / exitosos.
      await db.query(`INSERT INTO "Configuracion" (clave,valor) VALUES ('valorPunto','0.05') ON CONFLICT (clave) DO UPDATE SET valor='0.05'`);
      const [{ pts }] = await db.query(`SELECT COALESCE(SUM(cantidad),0)::int AS pts FROM "MovimientoPuntos" WHERE actividad='REFERIDO' AND cantidad>0`);
      const otra = (await admin.get('/api/v1/indicadores')).body;
      assert.equal(otra.costoPorCaptacion, Math.round(((pts * 0.05) / otra.estados.EXITOSO) * 100) / 100);
      assert.ok(otra.participacion.some((p) => p.tipo === 'Reto') && otra.participacion.some((p) => p.nombre === 'Trivia financiera'));
      assert.ok(otra.participacion.every((p) => p.completaron <= p.participantes && p.porcentaje <= 100));
      assert.equal(otra.portada.pendientes.canjes, 1);
      assert.equal(otra.portada.semanas.length, 5);
      assert.ok(otra.portada.semanas[4].activos >= 3);
      assert.ok(otra.portada.semanas[4].nuevos >= 1, 'las cuentas creadas hoy cuentan esta semana');
      const { socios, clientes, sinCuenta } = otra.portada.vinculos;
      assert.equal(socios + clientes + sinCuenta, otra.sociosActivos, 'cada participante cae en un solo grupo');
      const csv = await admin.get('/api/v1/indicadores/exportar');
      assert.match(csv.headers['content-type'], /text\/csv/);
      assert.match(csv.text, /Puntos canjeados/);
      assert.equal((await gestor.get('/api/v1/indicadores/exportar')).status, 403);
      const portada = (await gestor.get('/api/v1/gestion/portada')).body;
      assert.equal(portada.participacion.length, 7);
      assert.ok(portada.participacion[6].total >= 1, 'la inscripción de hoy cuenta hoy');
      assert.ok(portada.recientes.length > 0);
      assert.equal((await socio.get('/api/v1/gestion/portada')).status, 403);
    });
  } finally {
    await db.close();
    await aislada.limpiar();
    await rm(archivos, { recursive: true, force: true });
  }
});
