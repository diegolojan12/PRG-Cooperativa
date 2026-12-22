import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import request from 'supertest';
import { Database } from '../src/database.mjs';
import { createApi } from '../src/api.mjs';
import { EscalaNiveles, TemporadaPuntos } from '../src/modulos/puntos/dominio/gamificacion.mjs';
import { Evaluacion, Capacitacion } from '../src/modulos/aprendizaje/dominio/aprendizaje.mjs';
import { certificadoPdf } from '../src/infraestructura/certificado-pdf.mjs';
import { CAPACITACION_CREDITO, CAPACITACION_ECONOMIA_CIRCULAR, CAPACITACION_PRESUPUESTO } from '../src/modulos/aprendizaje/dominio/contenido-inicial.mjs';
import { ReplicaInstitucional } from '../src/infraestructura/fuente-institucional.mjs';
import { BaseClientesMemoria } from '../src/infraestructura/base-clientes.mjs';
import { baseAislada } from './aislamiento-pg.mjs';
import { cedulaDePrueba, NACIMIENTO } from './cedulas.mjs';

// Pruebas del Sprint 4 (specs/sprint-4): cada prueba cita la HU o el RF del criterio que verifica.
for (const clave of ['SMTP_SERVICE', 'SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_ACCESS_TOKEN'])
  delete process.env[clave];

let ip = 0;
const desdeOtraIp = (req) => req.set('X-Forwarded-For', '10.9.' + Math.floor(++ip / 250) + '.' + (ip % 250));
const hoy = () => new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10);

void test('Sprint 4: campañas de premios, niveles, retos, aprendizaje y asesor comercial', async (t) => {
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
  const admin = await entrar('admin@suma.ec');
  const gestor = await entrar('gestor@suma.ec');
  const socio = await entrar('socio@suma.ec');
  const asesor = await entrar('asesor@suma.ec');
  const [socioDemo] = await db.query('SELECT id FROM "Usuario" WHERE nombre=$1', ['Daniela Medina']);
  const notificaciones = async (titulo) => (await socio.get('/api/v1/notificaciones')).body.filter((n) => n.titulo.startsWith(titulo));

  try {
    await t.test('HU-060 / RF-15-1 a RF-15-3: ajuste manual con motivo y sin saldo negativo', async () => {
      const ajuste = (body) => admin.post(`/api/v1/usuarios/${socioDemo.id}/ajuste-puntos`).send(body);
      assert.equal((await socio.post(`/api/v1/usuarios/${socioDemo.id}/ajuste-puntos`).send({ cantidad: 10, motivo: 'Prueba de permisos' })).status, 403);
      assert.ok((await ajuste({ cantidad: 50, motivo: 'corto' })).body.campos.motivo, 'RF-15-3: motivo de 10 a 200');
      assert.ok((await ajuste({ cantidad: 50, motivo: 'x'.repeat(201) })).body.campos.motivo);
      assert.equal((await ajuste({ cantidad: -5000, motivo: 'Corrección de un error de carga' })).status, 409, 'RF-15-1: sin negativos');
      const ok = await ajuste({ cantidad: 150, motivo: 'Compensación por error de carga' });
      assert.equal(ok.status, 200);
      assert.equal(ok.body.nuevo, ok.body.anterior + 150);
      const historial = (await socio.get('/api/v1/puntos')).body.items;
      assert.match(historial[0].detalle, /^Ajuste administrativo/, 'RF-15-2');
      const [bitacora] = await db.query('SELECT * FROM "Actividad" WHERE accion=$1', ['Ajuste de puntos']);
      assert.equal(bitacora.objetivoId, socioDemo.id);
      const resta = await ajuste({ cantidad: -20, motivo: 'Corrección de puntos duplicados' });
      assert.equal(resta.status, 200);
      const resumen = (await socio.get('/api/v1/puntos/resumen')).body;
      assert.equal(resumen.acumulado, 150, 'un ajuste negativo no baja el acumulado del nivel');
      assert.equal(resumen.disponible, 130);
    });

    await t.test('HU-030 / RF-16-4: escala de 2 a 10 niveles con umbrales crecientes', async () => {
      const guardar = (niveles) => admin.put('/api/v1/niveles').send({ niveles });
      assert.equal((await gestor.put('/api/v1/niveles').send({ niveles: [] })).status, 403);
      assert.equal((await guardar([{ nombre: 'Único', umbral: 0 }])).status, 400);
      assert.equal((await guardar([{ nombre: 'A', umbral: 0 }, { nombre: 'B', umbral: 0 }])).status, 400, 'umbrales únicos');
      assert.equal((await guardar([{ nombre: 'A', umbral: 10 }, { nombre: 'B', umbral: 20 }])).status, 400, 'el primero en 0');
      assert.equal((await guardar(Array.from({ length: 11 }, (_, i) => ({ nombre: 'N' + i, umbral: i * 10 })))).status, 400);
      const ok = await guardar([{ nombre: 'Semilla', umbral: 0 }, { nombre: 'Brote', umbral: 100 }, { nombre: 'Raíz', umbral: 600 }]);
      assert.equal(ok.status, 200);
      assert.equal(ok.body.length, 3);
    });

    await t.test('HU-031 / RF-16-1 a RF-16-3: nivel, faltantes y ranking sin perfiles privados', async () => {
      const resumen = (await socio.get('/api/v1/puntos/resumen')).body;
      assert.equal(resumen.nivel.actual.nombre, 'Brote', 'RF-16-1: por acumulado histórico (150)');
      assert.equal(resumen.nivel.faltan, 450, 'RF-16-2: 600 − 150');
      assert.deepEqual(EscalaNiveles.nivelDe([{ umbral: 0 }, { umbral: 100 }], 500).faltan, 0);
      assert.equal((await socio.get('/api/v1/ranking')).body.items.length, 0, 'RF-16-3: perfil Privado no aparece');
      await socio.patch('/api/v1/auth/perfil/privacidad').send({ perfilPublico: true });
      const ranking = (await socio.get('/api/v1/ranking')).body.items;
      assert.equal(ranking[0].nombre, 'Daniela', 'solo el nombre de pila');
      assert.ok(ranking[0].yo);
      assert.ok(ranking.length <= 10);
    });

    await t.test('HU-033 / HU-034 / RF-17-1 a RF-17-4: insignias', async () => {
      assert.ok((await admin.post('/api/v1/insignias').send({ nombre: 'Sin meta', tipoLogro: 'TRIVIA', meta: 0 })).body.campos.meta, 'RF-17-1');
      assert.ok((await admin.post('/api/v1/insignias').send({ nombre: 'Sin tipo', meta: 1 })).body.campos.tipoLogro);
      const inactiva = (await admin.post('/api/v1/insignias').send({ nombre: 'Primera partida (inactiva)', tipoLogro: 'TRIVIA', meta: 1 })).body;
      assert.equal((await admin.patch(`/api/v1/insignias/${inactiva.id}`).send({ activa: false })).status, 200);
      const activa = await admin.post('/api/v1/insignias').send({ nombre: 'Primera partida', tipoLogro: 'TRIVIA', meta: 1, icono: 'game' });
      assert.equal(activa.status, 201);
    });

    let partidas = 0;
    const jugar = async (responder = () => 0) => {
      const p = await socio.post('/api/v1/trivia/partidas').send({});
      if (p.status !== 201) return p;
      partidas++;
      for (const [i] of p.body.preguntas.entries()) await socio.post(`/api/v1/trivia/partidas/${p.body.id}/respuestas`).send({ indice: i, opcion: responder(i) });
      return socio.post(`/api/v1/trivia/partidas/${p.body.id}/fin`).send({});
    };

    await t.test('HU-037 / RF-19-1 a RF-19-4: banco de preguntas', async () => {
      const base = { enunciado: '¿Qué conviene hacer con tus ahorros?', opciones: ['Guardarlos', 'Gastarlos'], correcta: 0, tema: 'Ahorro', dificultad: 'Básico' };
      assert.equal((await socio.post('/api/v1/trivia/preguntas').send(base)).status, 403);
      assert.ok((await gestor.post('/api/v1/trivia/preguntas').send({ ...base, opciones: ['Una'] })).body.campos.opciones, 'RF-19-1: mínimo 2');
      assert.ok((await gestor.post('/api/v1/trivia/preguntas').send({ ...base, opciones: ['a', 'b', 'c', 'd', 'e'] })).body.campos.opciones, 'máximo 4');
      assert.ok((await gestor.post('/api/v1/trivia/preguntas').send({ ...base, correcta: 5 })).body.campos.correcta, 'exactamente 1 correcta');
      assert.ok((await gestor.post('/api/v1/trivia/preguntas').send({ ...base, tema: 'Cripto' })).body.campos.tema, 'RF-19-2');
      const creada = await gestor.post('/api/v1/trivia/preguntas').send(base);
      assert.equal(creada.status, 201);
      const avanzadas = (await gestor.get('/api/v1/trivia/preguntas?dificultad=Avanzado')).body.items;
      assert.ok(avanzadas.length && avanzadas.every((p) => p.dificultad === 'Avanzado'), 'RF-19-3');
      assert.equal((await gestor.patch(`/api/v1/trivia/preguntas/${creada.body.id}/estado`).send({ activa: false })).status, 200, 'RF-19-4');
    });

    await t.test('HU-038 / RF-20-1 a RF-20-4: partidas de 10 preguntas, tiempo y límite diario', async () => {
      const p = await socio.post('/api/v1/trivia/partidas').send({});
      assert.equal(p.status, 201);
      partidas++;
      assert.equal(p.body.preguntas.length, 10, 'RF-20-2');
      assert.ok(p.body.preguntas.every((q) => !('correcta' in q)), 'no se envía la respuesta');
      const [inactiva] = await db.query('SELECT id FROM "PreguntaTrivia" WHERE NOT activa');
      assert.ok(!p.body.preguntas.some((q) => q.id === inactiva.id), 'RF-19-4: las inactivas no salen');
      assert.equal((await socio.post(`/api/v1/trivia/partidas/${p.body.id}/respuestas`).send({ indice: 1, opcion: 0 })).status, 409, 'en orden');
      const [q0] = await db.query('SELECT correcta FROM "PreguntaTrivia" WHERE id=$1', [p.body.preguntas[0].id]);
      const r0 = await socio.post(`/api/v1/trivia/partidas/${p.body.id}/respuestas`).send({ indice: 0, opcion: q0.correcta });
      assert.equal(r0.body.correcta, true);
      // RF-20-3: se simula que pasaron 40 s desde que se entregó la pregunta 2.
      const [fila] = await db.query('SELECT respuestas FROM "PartidaTrivia" WHERE id=$1', [p.body.id]);
      const respuestas = JSON.parse(fila.respuestas);
      respuestas[0].en = new Date(Date.now() - 40_000).toISOString();
      await db.query('UPDATE "PartidaTrivia" SET respuestas=$2 WHERE id=$1', [p.body.id, JSON.stringify(respuestas)]);
      const [q1] = await db.query('SELECT correcta FROM "PreguntaTrivia" WHERE id=$1', [p.body.preguntas[1].id]);
      const tarde = await socio.post(`/api/v1/trivia/partidas/${p.body.id}/respuestas`).send({ indice: 1, opcion: q1.correcta });
      assert.equal(tarde.body.aTiempo, false);
      assert.equal(tarde.body.correcta, false, 'fuera de tiempo = incorrecta');
      const fin = await socio.post(`/api/v1/trivia/partidas/${p.body.id}/fin`).send({});
      assert.equal(fin.body.aciertos, 1);
      assert.equal(fin.body.puntos, Math.round((1 / 10) * 50), 'RF-20-4: puntos exactos');
      assert.equal((await notificaciones('Nueva insignia: Primera partida')).length, 1, 'RF-17: se otorga al cumplir la meta');
      assert.equal((await notificaciones('Nueva insignia: Primera partida (inactiva)')).length, 0, 'RF-17-4: inactiva no se otorga');
      assert.equal((await jugar()).status, 200);
      assert.equal((await jugar()).status, 200);
      const cuarta = await socio.post('/api/v1/trivia/partidas').send({});
      assert.equal(cuarta.status, 429, 'RF-20-1: máximo 3 partidas en 24 h');
      const estado = (await socio.get('/api/v1/trivia/estado')).body;
      assert.equal(estado.restantes, 0);
      assert.ok(estado.proxima);
    });

    await t.test('HU-034 / RF-17-4: al inactivar una insignia, quien ya la tiene la conserva', async () => {
      const [primera] = await db.query('SELECT id FROM "Insignia" WHERE nombre=$1', ['Primera partida']);
      assert.equal((await admin.patch(`/api/v1/insignias/${primera.id}`).send({ activa: false })).status, 200);
      const mias = (await socio.get('/api/v1/puntos/resumen')).body.insignias;
      assert.ok(mias.some((i) => i.id === primera.id), 'la insignia inactiva sigue en «Mis puntos»');
      assert.equal((await admin.patch(`/api/v1/insignias/${primera.id}`).send({ activa: true })).status, 200);
    });

    await t.test('HU-035 / HU-036 / RF-18-1 a RF-18-5: retos', async () => {
      const base = { titulo: 'Aprende en diciembre', actividad: 'CAPACITACION', meta: 1, puntos: 40, inicio: hoy(), fin: '2099-12-31' };
      assert.equal((await socio.post('/api/v1/retos').send(base)).status, 403);
      assert.ok((await admin.post('/api/v1/retos').send({ ...base, fin: base.inicio })).body.campos.fin, 'RF-18-1');
      assert.ok((await admin.post('/api/v1/retos').send({ ...base, meta: 1001 })).body.campos.meta, 'RF-18-2');
      const creado = await admin.post('/api/v1/retos').send(base);
      assert.equal(creado.status, 201);
      const retos = (await socio.get('/api/v1/retos')).body.items;
      const trivia = retos.find((r) => r.titulo === 'Semana de la trivia');
      assert.equal(trivia.avance, 100, 'RF-18-3: 3 de 3 partidas');
      assert.ok(trivia.cumplido);
      const movimientos = await db.query(`SELECT * FROM "MovimientoPuntos" WHERE actividad='RETO' AND "usuarioId"=$1`, [socioDemo.id]);
      assert.equal(movimientos.length, 1, 'RF-18-4: un solo crédito');
      assert.equal(movimientos[0].cantidad, 60);
      assert.equal((await admin.patch(`/api/v1/retos/${creado.body.id}/finalizar`).send({})).status, 200);
      assert.ok(!(await socio.get('/api/v1/retos')).body.items.some((r) => r.id === creado.body.id), 'RF-18-5');
    });

    let capacitacion;
    await t.test('HU-039 / RF-21-1 a RF-21-4: capacitaciones por módulos', async () => {
      const base = { titulo: 'Crédito responsable', descripcion: 'Cómo pedir un crédito sin sobreendeudarte.', tema: 'Crédito', puntajeMinimo: 70, aprendizajes: ['Comparar la tasa efectiva'] };
      assert.equal((await socio.post('/api/v1/capacitaciones').send(base)).status, 403);
      assert.ok((await gestor.post('/api/v1/capacitaciones').send({ ...base, portada: 'javascript:alert(1)' })).body.campos.portada);
      capacitacion = (await gestor.post('/api/v1/capacitaciones').send(base)).body;
      const ruta = `/api/v1/capacitaciones/${capacitacion.id}`;
      const publicar = () => gestor.patch(`${ruta}/estado`).send({ estado: 'PUBLICADA' });
      const sinNada = await publicar();
      assert.equal(sinNada.status, 409, 'RF-21-2');
      assert.match(sinNada.body.detail, /módulo/);
      const m1 = (await gestor.post(`${ruta}/modulos`).send({ titulo: 'El costo del crédito', descripcion: 'Tasa nominal y efectiva.' })).body;
      const m2 = (await gestor.post(`${ruta}/modulos`).send({ titulo: 'Antes de firmar' })).body;
      assert.ok((await gestor.post(`${ruta}/materiales`).send({ tipo: 'TEXTO', titulo: 'Sin módulo', contenido: 'Texto de la lección sin módulo asignado.' })).body.campos.moduloId);
      const video = await gestor.post(`${ruta}/materiales`).send({ moduloId: m1.id, tipo: 'VIDEO', titulo: 'Video', url: 'https://www.youtube.com/watch?v=abc' });
      assert.ok(video.body.campos.transcripcion, 'los videos llevan transcripción (WCAG 1.2.2)');
      // RF-21-1: subida de archivos con tipo y tamaño controlados.
      assert.equal((await gestor.post('/api/v1/archivos').set('Content-Type', 'application/zip').send(Buffer.from('PK'))).status, 415);
      const grande = await gestor.post('/api/v1/archivos').set('Content-Type', 'application/pdf').send(Buffer.alloc(50 * 1024 * 1024 + 10));
      assert.equal(grande.status, 413);
      assert.equal(grande.body.detail, 'El archivo supera 50 MB.');
      const pdf = await gestor.post('/api/v1/archivos').set('Content-Type', 'application/pdf').set('X-Nombre-Archivo', encodeURIComponent('guía crédito.pdf')).send(Buffer.from('%PDF-1.4 prueba'));
      assert.equal(pdf.status, 201);
      assert.equal(pdf.body.nombre, 'guía crédito.pdf');
      assert.equal((await gestor.post(`${ruta}/materiales`).send({ moduloId: m1.id, tipo: 'PDF', titulo: 'Guía en PDF', archivoId: pdf.body.id, minutos: 8 })).status, 201);
      assert.equal((await gestor.post(`${ruta}/materiales`).send({ moduloId: m2.id, tipo: 'TEXTO', titulo: 'Lista de control', contenido: 'Revisa la tasa, el plazo y la cuota antes de firmar.' })).status, 201);
      const descarga = await socio.get(`/api/v1/archivos/${pdf.body.id}`);
      assert.equal(descarga.status, 200);
      const modulo = [
        { moduloId: m1.id, tipo: 'UNICA', enunciado: '¿Qué mide la tasa efectiva?', opciones: ['El costo real', 'El plazo'], correctas: [0], tema: 'Costo del crédito', explicacion: 'Incluye la capitalización.' },
        { moduloId: m2.id, tipo: 'MULTIPLE', enunciado: '¿Qué revisar antes de firmar?', opciones: ['Tasa', 'Plazo', 'Color del contrato'], correctas: [0, 1], tema: 'Antes de firmar' },
      ];
      const final = [
        { tipo: 'UNICA', enunciado: '¿Qué mide la tasa efectiva?', opciones: ['El costo real', 'El plazo'], correctas: [0], tema: 'Costo del crédito' },
        { tipo: 'VF', enunciado: 'Pagar tarde no afecta tu historial.', correctas: [1], tema: 'Historial crediticio' },
        { tipo: 'MULTIPLE', enunciado: '¿Qué revisar antes de firmar?', opciones: ['Tasa', 'Plazo', 'Color del contrato'], correctas: [0, 1], tema: 'Antes de firmar' },
        { tipo: 'UNICA', enunciado: '¿Cuánto del ingreso para deudas?', opciones: ['Hasta 30-40 %', '90 %'], correctas: [0], tema: 'Capacidad de pago' },
        { tipo: 'ABIERTA', enunciado: '¿Para qué pedirías un crédito?', tema: 'Reflexión' },
      ];
      assert.ok((await gestor.post(`${ruta}/preguntas`).send({ ...final[0], correctas: [0, 1] })).body.campos.correctas);
      for (const p of [...modulo, ...final]) assert.equal((await gestor.post(`${ruta}/preguntas`).send(p)).status, 201);
      assert.equal((await publicar()).status, 409, 'la abierta no cuenta: faltan preguntas calificables en la final');
      await gestor.post(`${ruta}/preguntas`).send({ tipo: 'UNICA', enunciado: '¿Qué es un garante?', opciones: ['Quien responde por la deuda', 'Un banco'], correctas: [0], tema: 'Garantías' });
      assert.equal((await publicar()).status, 200);
      const catalogo = (await socio.get('/api/v1/capacitaciones')).body;
      assert.equal(catalogo.porPagina, 10, 'RF-21-3');
      const enCatalogo = catalogo.items.find((c) => c.id === capacitacion.id);
      assert.deepEqual([enCatalogo.modulos, enCatalogo.inscrito, enCatalogo.porcentaje], [2, false, 0]);
      const resumen = (await socio.get(ruta)).body;
      assert.equal(resumen.modulos.length, 2);
      assert.ok(resumen.modulos[0].lecciones.every((l) => !('contenido' in l) && !('archivoId' in l)), 'sin inscripción solo el temario');
      assert.equal(resumen.modulos[0].preguntas.length, 0);
      assert.deepEqual(resumen.incluye, { videos: 0, lecturas: 1, descargables: 1, enlaces: 0, evaluaciones: 2 });
      capacitacion = { ...capacitacion, ...(await gestor.get(ruta)).body };
    });

    await t.test('HU-040 / RF-22-1 a RF-22-4: módulos en orden, intentos ilimitados, temas a revisar y certificado', async () => {
      const ruta = `/api/v1/capacitaciones/${capacitacion.id}`;
      const [m1, m2] = capacitacion.modulos;
      const respuestas = (preguntas, bien) => Object.fromEntries(preguntas.map((p) => [p.id, p.tipo === 'ABIERTA' ? 'Para mi negocio' : bien ? p.correctas : [9]]));
      const evaluar = (modulo, bien) => socio.post(`${ruta}/intentos`).send({ moduloId: modulo?.id ?? null, respuestas: respuestas(modulo ? modulo.preguntas : capacitacion.final, bien) });
      assert.equal((await evaluar(m1, true)).status, 409, 'primero la inscripción');
      assert.equal((await socio.post(`${ruta}/inscripcion`).send({})).status, 201);
      assert.equal((await socio.post(`${ruta}/inscripcion`).send({})).status, 200, 'sin duplicados');
      const inscrito = (await socio.get(ruta)).body;
      assert.ok(inscrito.modulos[0].lecciones.some((l) => l.archivoId), 'al inscribirse ve el contenido');
      assert.ok(inscrito.modulos[0].preguntas.every((p) => !('correctas' in p) && !('explicacion' in p)), 'sin respuestas para el socio');
      assert.equal((await evaluar(m1, true)).status, 409, 'antes, las lecciones del módulo');
      assert.equal((await socio.post(`${ruta}/lecciones/${m2.lecciones[0].id}/completar`).send({})).status, 409, 'el módulo 2 aún está bloqueado');
      for (const l of m1.lecciones) assert.equal((await socio.post(`${ruta}/lecciones/${l.id}/completar`).send({})).status, 200);
      // RF-22-4: intentos ilimitados; si no aprueba no ve en qué se equivocó.
      for (let i = 0; i < 4; i++) {
        const mal = (await evaluar(m1, false)).body;
        assert.deepEqual([mal.aprobado, mal.puntaje, mal.detalle, mal.temasRevisar], [false, 0, undefined, []]);
      }
      const bienM1 = (await evaluar(m1, true)).body;
      assert.equal(bienM1.aprobado, true);
      assert.equal(bienM1.detalle[0].explicacion, 'Incluye la capitalización.', 'al aprobar ve las respuestas');
      assert.equal(bienM1.certificado, null);
      assert.equal((await evaluar(null, true)).status, 409, 'la final pide todos los módulos');
      await socio.post(`${ruta}/lecciones/${m2.lecciones[0].id}/completar`).send({});
      assert.equal((await evaluar(m2, true)).body.aprobado, true);
      const mal = (await evaluar(null, false)).body;
      assert.equal(mal.aprobado, false);
      assert.ok(mal.temasRevisar.includes('Costo del crédito'), 'temas a revisar en la prueba final');
      const inicio = Date.now();
      const bien = (await evaluar(null, true)).body;
      assert.equal(bien.aprobado, true, 'RF-22-1');
      assert.equal(bien.puntos, 100);
      assert.equal(bien.progreso.porcentaje, 100);
      assert.match(bien.certificado.codigo, /^SUMA-[A-Z2-9]{5}-[A-Z2-9]{5}$/);
      const pdf = await socio.get(`/api/v1/certificados/${bien.certificado.codigo}/pdf`).buffer(true);
      assert.ok(Date.now() - inicio < 10_000, 'RF-22-2: en máximo 10 s');
      assert.equal(pdf.headers['content-type'], 'application/pdf');
      assert.equal(pdf.body.subarray(0, 5).toString(), '%PDF-');
      const verificado = (await request(app).get(`/api/v1/certificados/verificar/${bien.certificado.codigo}`)).body;
      assert.deepEqual([verificado.valido, verificado.nombre, verificado.capacitacion], [true, 'Daniela', 'Crédito responsable']);
      assert.equal((await request(app).get('/api/v1/certificados/verificar/SUMA-XXXXX-XXXXX')).body.valido, false);
      const otraVez = (await evaluar(null, true)).body;
      assert.equal(otraVez.puntos, 0, 'RF-22-3: puntos solo la primera vez');
      assert.equal(otraVez.certificado.codigo, bien.certificado.codigo);
      assert.equal(certificadoPdf({ nombre: 'Ñandú Pérez', capacitacion: 'Ahorro', fecha: '1 de enero', codigo: 'SUMA-AAAAA-BBBBB', puntaje: 90, verificarEn: 'https://x.ec/verificar-certificado?c=SUMA-AAAAA-BBBBB' }).subarray(0, 5).toString(), '%PDF-');
      assert.deepEqual(Evaluacion.calificar([{ id: 1, tipo: 'MULTIPLE', correctas: [0, 2], tema: 'T' }], { 1: [2, 0] }, 70).aprobado, true);
    });

    await t.test('HU-041 a HU-043 / RF-23 a RF-25 / RF-40-1: talleres, inscripción, recordatorio y asistencia', async () => {
      const futuro = (horas) => new Date(Date.now() + horas * 3_600_000).toISOString();
      const base = { titulo: 'Economía circular en casa', descripcion: 'Taller práctico', fecha: futuro(72), duracionMin: 90, lugar: 'Agencia Matriz', cupos: 2 };
      assert.ok((await gestor.post('/api/v1/talleres').send({ ...base, fecha: futuro(-1) })).body.campos.fecha, 'RF-23-1: fecha futura');
      assert.ok((await gestor.post('/api/v1/talleres').send({ ...base, cupos: 0 })).body.campos.cupos);
      const taller = (await gestor.post('/api/v1/talleres').send(base)).body;
      const inscribir = () => socio.post(`/api/v1/talleres/${taller.id}/inscripcion`).send({});
      assert.equal((await inscribir()).status, 201, 'RF-24-1');
      assert.equal((await inscribir()).status, 409, 'RF-24-2: sin duplicados');
      const lista = (await socio.get('/api/v1/talleres')).body.items.find((x) => x.id === taller.id);
      assert.equal(lista.libres, 1);
      assert.equal(lista.miEstado, 'INSCRITO');
      // Virtual: pide enlace y solo lo ve quien está inscrito.
      const enLinea = { ...base, titulo: 'Taller en línea', modalidad: 'VIRTUAL', lugar: '', agenda: ['Bienvenida', 'Práctica'], facilitador: 'Equipo de Educación Financiera' };
      assert.ok((await gestor.post('/api/v1/talleres').send(enLinea)).body.campos.enlace);
      const virtual = (await gestor.post('/api/v1/talleres').send({ ...enLinea, enlace: 'https://us02web.zoom.us/j/81234567890' })).body;
      const antes = (await socio.get(`/api/v1/talleres/${virtual.id}`)).body;
      assert.deepEqual([antes.modalidad, antes.lugar, antes.enlace, antes.agenda.length], ['VIRTUAL', 'En línea', null, 2]);
      await socio.post(`/api/v1/talleres/${virtual.id}/inscripcion`).send({});
      assert.equal((await socio.get(`/api/v1/talleres/${virtual.id}`)).body.enlace, 'https://us02web.zoom.us/j/81234567890');
      await socio.delete(`/api/v1/talleres/${virtual.id}/inscripcion`);
      assert.equal((await gestor.put(`/api/v1/talleres/${taller.id}`).send({ ...base, cupos: 0 })).status, 400, 'RF-23-3');
      assert.equal((await socio.delete(`/api/v1/talleres/${taller.id}/inscripcion`)).status, 200, 'RF-24-3: más de 24 h antes');
      assert.equal((await inscribir()).status, 201);
      // RF-40-1: recordatorio único entre 24 y 25 h antes.
      await db.query('UPDATE "Taller" SET fecha=$2 WHERE id=$1', [taller.id, futuro(24.5)]);
      await api.revisarRecordatorios();
      await api.revisarRecordatorios();
      assert.equal((await notificaciones('Mañana es tu taller')).length, 1);
      await db.query('UPDATE "Taller" SET fecha=$2 WHERE id=$1', [taller.id, futuro(23)]);
      assert.equal((await socio.delete(`/api/v1/talleres/${taller.id}/inscripcion`)).status, 409, 'menos de 24 h: no se anula');
      assert.equal((await gestor.put(`/api/v1/talleres/${taller.id}/asistencia`).send({ asistencia: [{ usuarioId: socioDemo.id, asistio: true }] })).status, 409, 'RF-25-3: aún no empieza');
      await db.query('UPDATE "Taller" SET fecha=$2 WHERE id=$1', [taller.id, futuro(-1)]);
      assert.equal((await gestor.put(`/api/v1/talleres/${taller.id}/asistencia`).send({ asistencia: [{ usuarioId: socioDemo.id, asistio: 'quizá' }] })).status, 400, 'RF-25-1');
      for (let i = 0; i < 2; i++)
        assert.equal((await gestor.put(`/api/v1/talleres/${taller.id}/asistencia`).send({ asistencia: [{ usuarioId: socioDemo.id, asistio: true }] })).status, 200);
      const creditos = await db.query(`SELECT * FROM "MovimientoPuntos" WHERE actividad='TALLER' AND "usuarioId"=$1`, [socioDemo.id]);
      assert.equal(creditos.length, 1, 'RF-25-2: una sola vez');
      assert.equal(creditos[0].cantidad, 80);
      // RF-23-4: cancelar libera las inscripciones y avisa.
      const otro = (await gestor.post('/api/v1/talleres').send({ ...base, titulo: 'Taller que se cancela' })).body;
      await socio.post(`/api/v1/talleres/${otro.id}/inscripcion`).send({});
      assert.equal((await gestor.patch(`/api/v1/talleres/${otro.id}/cancelar`).send({})).status, 200);
      assert.equal((await notificaciones('Taller cancelado')).length, 1);
      const [ins] = await db.query('SELECT estado FROM "InscripcionTaller" WHERE "tallerId"=$1', [otro.id]);
      assert.equal(ins.estado, 'ANULADA');
    });

    await t.test('HU-061 / RF-44-1 / RF-44-2: encuestas de satisfacción', async () => {
      const enviar = (body) => socio.post('/api/v1/valoraciones').send({ actividad: 'CAPACITACION', actividadId: capacitacion.id, comentario: 'Muy útil', ...body });
      assert.ok((await enviar({ respuestas: [5, 6, 4] })).body.campos.respuestas, 'RF-44-2: de 1 a 5');
      assert.equal((await socio.post('/api/v1/valoraciones').send({ actividad: 'CAPACITACION', actividadId: 999999, respuestas: [5, 5, 5] })).status, 403, 'solo si participó');
      assert.equal((await enviar({ respuestas: [5, 4, 5] })).status, 201);
      assert.equal((await enviar({ respuestas: [5, 4, 5] })).status, 409, 'RF-44-1: una sola vez');
      const resumen = (await gestor.get('/api/v1/valoraciones/resumen')).body.items.find((x) => x.actividadId === capacitacion.id);
      assert.deepEqual(resumen.promedios, [5, 4, 5]);
    });

    await t.test('HU-064: campaña de premios, aviso de vencimiento y reinicio del saldo', async () => {
      const config = (await admin.get('/api/v1/configuracion')).body;
      assert.ok((await admin.put('/api/v1/configuracion').send({ ...config, temporadaMeses: 13 })).body.campos.temporadaMeses);
      assert.equal((await admin.put('/api/v1/configuracion').send({ ...config, temporadaMeses: 6 })).status, 200);
      const antes = (await socio.get('/api/v1/puntos/resumen')).body;
      assert.ok(antes.disponible > 0);
      // CA-04: faltan 5 días para el cierre.
      const fin = new Date(Date.parse(hoy() + 'T00:00:00Z') + 5 * 86_400_000).toISOString().slice(0, 10);
      await db.query(`UPDATE "TemporadaPuntos" SET fin=$1 WHERE estado='ABIERTA'`, [fin]);
      await api.revisarRecordatorios();
      await api.revisarRecordatorios();
      assert.equal((await notificaciones('Tus puntos vencen')).length, 1);
      // CA-02: la campaña llegó a su fin.
      await db.query(`UPDATE "TemporadaPuntos" SET inicio='2020-01-01', fin=$1 WHERE estado='ABIERTA'`, [hoy()]);
      const despues = (await socio.get('/api/v1/puntos/resumen')).body;
      assert.equal(despues.disponible, 0, 'el saldo canjeable vuelve a 0');
      assert.equal(despues.acumulado, antes.acumulado, 'CA-03: el nivel usa el histórico');
      assert.equal(despues.nivel.actual.nombre, antes.nivel.actual.nombre);
      assert.equal(TemporadaPuntos.sumarMeses(despues.temporada.inicio, 6), despues.temporada.fin, 'la nueva dura lo configurado');
      const temporadas = (await admin.get('/api/v1/temporadas')).body;
      assert.equal(temporadas.filter((x) => x.estado === 'ABIERTA').length, 1);
      assert.ok(temporadas.some((x) => x.estado === 'CERRADA'));
      assert.equal((await db.query('SELECT 1 FROM "Actividad" WHERE accion=$1', ['Temporada cerrada'])).length, 1);
    });

    await t.test('HU-032 / RF-48-1 y RF-48-2: datos del inicio del socio', async () => {
      const inicio = await socio.get('/api/v1/inicio');
      assert.equal(inicio.status, 200);
      for (const campo of ['saldo', 'nivel', 'faltan', 'sinLeer', 'verificada']) assert.ok(campo in inicio.body, campo);
      assert.equal(inicio.body.verificada, true);
    });

    await t.test('HU-065 / HU-066: productos para ti, contacto y bandeja del asesor', async () => {
      const productos = (await socio.get('/api/v1/productos')).body;
      assert.ok(productos.productos.some((p) => p.clave === 'credito-consumo'));
      const pedir = (body) => socio.post('/api/v1/productos/solicitudes').send({ producto: 'credito-consumo', canal: 'WHATSAPP', horario: 'TARDE', ...body });
      assert.ok((await pedir({})).body.campos.consentimiento, 'CA-02: consentimiento obligatorio');
      assert.ok((await pedir({ consentimiento: true, canal: 'PALOMA' })).body.campos.canal);
      const creada = await pedir({ consentimiento: true, mensaje: 'Quiero ampliar mi negocio' });
      assert.equal(creada.status, 201);
      assert.equal((await pedir({ consentimiento: true })).status, 409, 'CA-03: una abierta por producto');
      assert.equal((await socio.get('/api/v1/oportunidades')).status, 403, 'CA-07');
      assert.equal((await asesor.get('/api/v1/productos')).status, 403);
      const bandeja = (await asesor.get('/api/v1/oportunidades?estado=NUEVA')).body;
      const item = bandeja.items.find((x) => x.id === creada.body.id);
      assert.equal(item.canal, 'WHATSAPP');
      assert.equal(item.correo, 'socio@suma.ec', 'el asesor ve el contacto');
      assert.ok((await asesor.patch(`/api/v1/oportunidades/${item.id}`).send({ estado: 'CERRADA' })).body.campos.nota, 'cerrar exige nota');
      const contactada = await asesor.patch(`/api/v1/oportunidades/${item.id}`).send({ estado: 'CONTACTADA', nota: 'Llamada realizada' });
      assert.equal(contactada.status, 200);
      assert.equal(contactada.body.notas.length, 1);
      assert.equal((await notificaciones('Tu solicitud: Contactada')).length, 1, 'CA-06');
      assert.equal((await admin.get('/api/v1/oportunidades')).body.conteos.CONTACTADA, 1, 'el administrador ve los totales');
    });

    await t.test('HU-067: marcas aliadas públicas', async () => {
      const marcas = (await request(app).get('/api/v1/convenios')).body;
      assert.ok(marcas.length >= 10);
      assert.ok(marcas[0].vigente, 'los convenios vigentes van primero');
      assert.equal(marcas.find((m) => m.nombre === 'KFC').vigente, false, 'CA-02: ejemplo');
      await db.query('UPDATE "Convenio" SET activo=FALSE WHERE marca=$1', ['KFC']);
      assert.ok(!(await request(app).get('/api/v1/convenios')).body.some((m) => m.nombre === 'KFC'), 'CA-03');
    });
  } finally {
    await db.close();
    await aislada.limpiar();
    await rm(archivos, { recursive: true, force: true });
  }
});

void test('Sprint 4: los logros por referidos y ajustes llegan sin que el socio entre', async () => {
  Object.assign(process.env, { SEED_DEMO: 'true', NODE_ENV: 'test', ENABLE_DEV_RESET_LINK: 'true' });
  const aislada = await baseAislada();
  const db = new Database(aislada.url, { esquema: aislada.esquema });
  const clientes = new BaseClientesMemoria({});
  const api = await createApi(db, { fuente: new ReplicaInstitucional(db), baseClientes: clientes, programar: false });
  const app = express();
  app.set('trust proxy', true);
  app.use('/api/v1', api.router);
  try {
    const admin = request.agent(app);
    const paso = await desdeOtraIp(admin.post('/api/v1/auth/login')).send({ correo: 'admin@suma.ec', clave: 'Suma2026!' });
    await admin.post('/api/v1/auth/2fa').send({ desafioId: paso.body.desafioId, codigo: paso.body.devCodigo });
    const socio = request.agent(app);
    await desdeOtraIp(socio.post('/api/v1/auth/login')).send({ correo: 'socio@suma.ec', clave: 'Suma2026!' });
    const [yo] = await db.query('SELECT id FROM "Usuario" WHERE nombre=$1', ['Daniela Medina']);
    await db.query('DELETE FROM "InsigniaUsuario" WHERE "usuarioId"=$1', [yo.id]);
    await db.query('DELETE FROM "MovimientoPuntos" WHERE "usuarioId"=$1', [yo.id]);
    const niveles = await admin.put('/api/v1/niveles').send({
      niveles: [{ nombre: 'Semilla', umbral: 0 }, { nombre: 'Brote', umbral: 10 }, { nombre: 'Raíz', umbral: 5000 }],
    });
    assert.equal(niveles.status, 200);
    const reto = await admin.post('/api/v1/retos').send({ titulo: 'Trae a alguien', actividad: 'REFERIDO', meta: 1, puntos: 10, inicio: hoy(), fin: '2099-12-31' });
    assert.equal(reto.status, 201);

    const codigo = (await socio.post('/api/v1/referidos/mi-codigo').send({})).body.codigo;
    const alta = await desdeOtraIp(request(app).post('/api/v1/auth/register')).send({
      nombre: 'Amiga Invitada', correo: 'amiga@ejemplo.ec', celular: '0977112233', cedula: cedulaDePrueba('0977112233'), fechaNacimiento: NACIMIENTO, provincia: 'Loja',
      clave: 'Valida2026!', confirmacionClave: 'Valida2026!', aceptaTerminos: true, versionAviso: '0.1', codigoReferido: codigo,
    });
    assert.equal(alta.status, 201, JSON.stringify(alta.body));
    await request(app).post('/api/v1/auth/confirmar-correo').send({ token: alta.body.token, codigo: alta.body.devCodigo });
    await api.procesar();
    const enLista = async () => (await admin.get('/api/v1/usuarios?buscar=amiga invitada')).body.items[0].rolNombre;
    assert.equal(await enLista(), 'Comunidad SUMA', 'sin cuenta reconocida no figura como socio');
    const [ref] = await db.query('SELECT r.id, r."usuarioId" FROM "Referido" r JOIN "Usuario" u ON u.id=r."usuarioId" WHERE u.nombre=$1', ['Amiga Invitada']);
    clientes.abrir('amiga@ejemplo.ec');
    await api.validacion.reevaluarReferido(ref.id);
    assert.equal(await enLista(), 'Socio / Cliente', 'al reconocerse su cuenta');

    const insignias = (id) => db.query(`SELECT i."tipoLogro" FROM "InsigniaUsuario" x JOIN "Insignia" i ON i.id=x."insigniaId" WHERE x."usuarioId"=$1 AND i."tipoLogro"='REFERIDO'`, [id]);
    const cumplidos = (id) => db.query('SELECT 1 FROM "RetoCumplido" WHERE "usuarioId"=$1', [id]);
    const avisos = async () => (await socio.get('/api/v1/notificaciones')).body.filter((n) => n.titulo.startsWith('¡Subiste')).length;
    assert.ok((await insignias(yo.id)).length, '03 CA-02: insignia al validarse el referido');
    assert.equal((await cumplidos(yo.id)).length, 1, '04 CA-04: reto acreditado al validarse el referido');
    assert.equal(await avisos(), 1, '01 CA-05: aviso de subida de nivel por referido');
    assert.equal((await insignias(ref.usuarioId)).length, 0, 'la persona invitada no gana insignia de referidos');
    assert.equal((await cumplidos(ref.usuarioId)).length, 0, 'ni cumple el reto de referidos');

    const ajuste = await admin.post(`/api/v1/usuarios/${yo.id}/ajuste-puntos`).send({ cantidad: 5000, motivo: 'Compensación por error de carga' });
    assert.equal(ajuste.status, 200);
    assert.equal(await avisos(), 2, '01 CA-05: aviso de subida de nivel por ajuste manual');
  } finally {
    await db.close();
    await aislada.limpiar();
  }
});

void test('HU-039: el contenido de partida de las capacitaciones cumple las mismas reglas que el gestor', () => {
  for (const c of [CAPACITACION_PRESUPUESTO, CAPACITACION_ECONOMIA_CIRCULAR, CAPACITACION_CREDITO]) {
    const minutos = c.modulos.flatMap((m) => m.lecciones).reduce((total, l) => total + l.minutos, 0);
    assert.ok(minutos <= c.duracionMin, c.titulo + ': las lecciones caben en la duración');
    for (const m of c.modulos) {
      assert.ok(m.lecciones.length && m.preguntas.length, c.titulo + ': cada módulo tiene lecciones y evaluación');
      for (const l of m.lecciones) Capacitacion.validarMaterial({ ...l, url: l.url ?? undefined });
      for (const p of m.preguntas) Capacitacion.validarPregunta(p);
    }
    assert.ok(c.final.filter((p) => p.tipo !== 'ABIERTA').length >= 8, c.titulo + ': prueba final con al menos 8 preguntas calificables');
    for (const p of c.final) Capacitacion.validarPregunta(p);
  }
});
