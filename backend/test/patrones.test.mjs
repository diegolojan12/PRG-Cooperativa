/** Patrones de diseño (docs/ARQUITECTURA.md, ADR-16): lo que cada uno garantiza. No necesita PostgreSQL. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createServer } from 'node:http';
import { Database } from '../src/database.mjs';
import { AvisosEnVivo } from '../src/infraestructura/avisos-en-vivo.mjs';
import { CooperativaApi } from '../src/infraestructura/cooperativa-api.mjs';

void test('Singleton: todos reciben la misma base y, al cerrarla, la siguiente es nueva', async () => {
  const antes = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgresql://prueba:prueba@127.0.0.1:1/prueba'; // el grupo no se conecta hasta la primera consulta
  try {
    const primera = Database.instancia();
    assert.equal(Database.instancia(), primera);
    const aislada = new Database();
    assert.notEqual(aislada, primera);
    await aislada.close();
    assert.equal(Database.instancia(), primera, 'cerrar otra base no afecta a la compartida');
    await primera.close();
    const segunda = Database.instancia();
    assert.notEqual(segunda, primera);
    await segunda.close();
  } finally {
    if (antes === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = antes;
  }
});

void test('Adapter de la Cooperativa: traduce cada respuesta y ningún fallo se toma como «no es socio»', async (t) => {
  let responder;
  const servidor = createServer((req, res) => {
    req.resume();
    req.on('end', () => responder(res, req));
  });
  await new Promise((listo) => servidor.listen(0, '127.0.0.1', listo));
  t.after(() => {
    servidor.closeAllConnections();
    servidor.close();
  });
  const api = new CooperativaApi({ url: `http://127.0.0.1:${servidor.address().port}`, clave: 'x', esperaMs: 300 });
  const json = (estado, cuerpo) => (res) => res.writeHead(estado, { 'Content-Type': 'application/json' }).end(JSON.stringify(cuerpo));
  const persona = { cedula: '1105550006', fechaNacimiento: '1999-04-01' };
  const sinCuenta = { activa: false, titularConfirmado: false, vinculo: null, abiertaEn: null, clienteDesde: null };

  const respuestas = {
    'socio con cédula confirmada': [
      { estado: 'SOCIO', coincidencia: 'CEDULA', vinculo: 'SOCIO', abiertaEn: '2026-01-02' },
      { activa: true, titularConfirmado: true, vinculo: 'SOCIO', abiertaEn: '2026-01-02', clienteDesde: '2026-01-02' },
    ],
    'encontrado solo por correo: no confirma al titular': [
      { estado: 'SOCIO', coincidencia: 'CORREO', vinculo: 'SOCIO', abiertaEn: '2026-01-02' },
      { activa: true, titularConfirmado: false, vinculo: null, abiertaEn: '2026-01-02', clienteDesde: '2026-01-02' },
    ],
    'tuvo cuenta, hoy inactiva': [
      { estado: 'SIN_CUENTA_ACTIVA', coincidencia: 'CEDULA', vinculo: 'CLIENTE', clienteDesde: '2020-05-01' },
      { activa: false, titularConfirmado: true, vinculo: 'CLIENTE', abiertaEn: null, clienteDesde: '2020-05-01' },
    ],
    'la fecha de nacimiento no coincide': [{ estado: 'DATOS_NO_COINCIDEN' }, sinCuenta],
    'no registrado': [{ estado: 'NO_REGISTRADO' }, null],
    'estado desconocido: nunca aprueba': [{ estado: 'ALGO_NUEVO', coincidencia: 'CEDULA' }, null],
  };
  for (const [caso, [cuerpo, cliente]] of Object.entries(respuestas))
    await t.test(caso, async () => {
      responder = json(200, cuerpo);
      assert.deepEqual(await api.buscar(persona), { disponible: true, cliente });
    });

  const fallos = {
    'clave inválida (401)': json(401, { mensaje: 'Clave no válida' }),
    'error interno (500)': json(500, { mensaje: 'detalle interno' }),
    'respuesta que no es JSON': (res) => res.writeHead(200).end('<html>mantenimiento</html>'),
    'no responde a tiempo': () => {},
    'corta la conexión': (res) => res.destroy(),
    'redirige a otra dirección: no se reenvía la clave': (res) => res.writeHead(302, { Location: '/otra' }).end(),
  };
  for (const [caso, fallo] of Object.entries(fallos))
    await t.test(caso, async (s) => {
      s.mock.method(console, 'error', () => {});
      responder = fallo;
      const r = await api.buscar(persona);
      assert.equal(r.disponible, false);
      assert.ok(!('cliente' in r));
      assert.doesNotMatch(r.causa, /detalle interno|Clave/);
      assert.equal(await api.disponible(), false);
      await assert.rejects(api.pedir('GET', '/catalogo'), { status: 503 });
    });

  await t.test('lote incompleto: esas personas quedan pendientes, sin mezclar respuestas', async () => {
    responder = json(200, { resultados: [{ estado: 'NO_REGISTRADO' }] });
    const r = await api.buscarLote([persona, persona]);
    assert.deepEqual(r.map((x) => x.disponible), [false, false]);
  });

  await t.test('si falla un lote de 200, los demás conservan su respuesta', async () => {
    let peticion = 0;
    responder = (res) => (++peticion === 1 ? json(500, {})(res) : json(200, { resultados: [{ estado: 'NO_REGISTRADO' }] })(res));
    const r = await api.buscarLote(Array(201).fill(persona));
    assert.equal(peticion, 2);
    assert.equal(r.length, 201);
    assert.ok(r.slice(0, 200).every((x) => !x.disponible));
    assert.deepEqual(r[200], { disponible: true, cliente: null });
  });
});

void test('Observer: el fallo de un navegador no deja sin aviso a los demás', async (t) => {
  const registro = t.mock.method(console, 'error', () => {});
  /** Respuesta HTTP mínima: como la de Node, escribir después de terminar emite `error` en lugar de lanzarlo. */
  class Respuesta extends EventEmitter {
    headersSent = false;
    writableEnded = false;
    destroyed = false;
    recibido = [];
    status() { return this; }
    set() { return this; }
    write(texto) {
      if (this.writableEnded) return !this.emit('error', new Error('write after end'));
      this.headersSent = true;
      this.recibido.push(texto);
      return true;
    }
    end() { this.writableEnded = true; }
  }
  let vigentes = ['a', 'b', 'c'];
  // Puerto 1: no hay PostgreSQL. Tras cada intento, el servicio reintenta; aquí solo interesa el latido.
  const avisos = new AvisosEnVivo({ url: 'postgresql://x:x@127.0.0.1:1/x', query: async () => vigentes.map((token) => ({ token })) }, { latidoMs: 20, reintentoMs: 60_000 });
  t.after(() => avisos.detener());
  const [a, b, c] = ['a', 'b', 'c'].map(() => new Respuesta());
  for (const [i, res] of [a, b, c].entries()) assert.equal(await avisos.abrir(i, 'abc'[i], res), true);
  assert.equal(avisos.abiertas, 3);

  a.end(); // ya terminó, pero su cierre aún no llega
  b.emit('error', new Error('se cortó')); // falla: sale de la lista
  assert.equal(avisos.abiertas, 2);
  const antes = c.recibido.length;
  await new Promise((r) => setTimeout(r, 80));
  assert.ok(c.recibido.length > antes, 'el que sigue en línea recibe');
  assert.equal(registro.mock.calls.filter(({ arguments: [m] }) => /falló una conexión/.test(m)).length, 1, 'solo falló b: a «a» ya no se le escribe');

  vigentes = [];
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(c.writableEnded, true, 'una sesión terminada se cierra');
});
