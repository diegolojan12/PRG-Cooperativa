import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Juego } from '../src/modulos/aprendizaje/dominio/juegos.mjs';
import { JUEGOS_INICIALES } from '../src/modulos/aprendizaje/dominio/contenido-inicial.mjs';
import { ClienteIA, extraerJson } from '../src/infraestructura/ia.mjs';

const clasifica = JUEGOS_INICIALES.find((j) => j.tipo === 'CLASIFICA');
const parejas = JUEGOS_INICIALES.find((j) => j.tipo === 'PAREJAS');
const simulador = JUEGOS_INICIALES.find((j) => j.tipo === 'SIMULADOR');

void test('HU-073 / RF-56: los tres juegos iniciales pasan la validación del dominio', () => {
  for (const j of JUEGOS_INICIALES)
    assert.doesNotThrow(() => Juego.validar(j), j.titulo);
});

void test('HU-073 / RF-56: Clasifica exige que cada canasta tenga al menos una tarjeta', () => {
  const datos = structuredClone(clasifica);
  datos.contenido.tarjetas = datos.contenido.tarjetas.map((t) => ({
    ...t,
    canasta: 0,
  }));
  assert.throws(() => Juego.validar(datos));
});

void test('HU-073 / RF-56: Parejas no acepta conceptos repetidos', () => {
  const datos = structuredClone(parejas);
  datos.contenido.parejas[1].concepto = datos.contenido.parejas[0].concepto;
  assert.throws(() => Juego.validar(datos));
});

void test('HU-073 / RF-56: cada situación del simulador tiene exactamente una opción recomendada', () => {
  const datos = structuredClone(simulador);
  datos.contenido.situaciones[0].opciones.forEach(
    (o) => (o.recomendada = true),
  );
  assert.throws(() => Juego.validar(datos));
});

void test('HU-072 / RF-55: corrección en el servidor y puntos proporcionales', () => {
  const c = clasifica.contenido;
  const correctas = c.tarjetas.map((t) => t.canasta);
  assert.deepEqual(Juego.corregir('CLASIFICA', c, correctas), {
    aciertos: c.tarjetas.length,
    total: c.tarjetas.length,
  });
  assert.throws(() => Juego.corregir('CLASIFICA', c, correctas.slice(1)));

  const total = parejas.contenido.parejas.length;
  assert.equal(
    Juego.corregir('PAREJAS', parejas.contenido, [], total).aciertos,
    total,
  );
  assert.equal(
    Juego.corregir('PAREJAS', parejas.contenido, [], total + 2).aciertos,
    total - 2,
  );
  assert.equal(
    Juego.corregir('PAREJAS', parejas.contenido, [], total * 10).aciertos,
    Math.ceil(total / 2),
  );

  const s = simulador.contenido;
  const buenas = s.situaciones.map((x) =>
    x.opciones.findIndex((o) => o.recomendada),
  );
  assert.equal(
    Juego.corregir('SIMULADOR', s, buenas).aciertos,
    s.situaciones.length,
  );

  // Un tipo que no existe da error: no se corrige con las reglas de otro juego.
  for (const tipo of ['OTRO', undefined, 'toString']) assert.throws(() => Juego.corregir(tipo, s, buenas), /tipo de juego/);

  assert.equal(Juego.puntos(4, 8, 30), 15);
  assert.equal(Juego.puntos(0, 0, 30), 0);
});

void test('HU-070 / HU-073 / RF-57: un borrador de IA solo se publica si el gestor confirma la revisión', () => {
  assert.throws(() => Juego.validarPublicacion({ generadoIA: true }, false));
  assert.doesNotThrow(() =>
    Juego.validarPublicacion({ generadoIA: true }, true),
  );
  assert.doesNotThrow(() => Juego.validarPublicacion({ generadoIA: false }));
});

void test('HU-070 / RF-57: extrae el JSON aunque venga con razonamiento o bloque de código', () => {
  assert.deepEqual(extraerJson('<think>pienso</think>```json\n{"a":1}\n```'), {
    a: 1,
  });
});

void test('HU-070 / RF-57 / RNF-27: si el proveedor falla pasa al siguiente modelo; si el JSON no valida, reintenta una vez', async () => {
  const llamadas = [];
  const respuestas = [
    { ok: false, status: 429 },
    {
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"x":"no"}' } }] }),
    },
    {
      ok: true,
      json: async () => ({ choices: [{ message: { content: 'sin json' } }] }),
    },
    {
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"x":"si"}' } }] }),
    },
  ];
  const ia = new ClienteIA(
    {
      IA_PROVEEDORES: 'openrouter',
      OPENROUTER_API_KEY: 'prueba',
      OPENROUTER_MODELOS: 'a,b,c',
    },
    {
      fetch: async (_url, op) => (
        llamadas.push(JSON.parse(op.body).model),
        respuestas.shift()
      ),
    },
  );
  const r = await ia.generarJson({
    sistema: 's',
    usuario: 'u',
    validar: (d) => {
      if (d.x !== 'si') throw new Error('inválido');
      return d;
    },
  });
  assert.deepEqual(llamadas, ['a', 'b', 'b', 'c']);
  assert.equal(r.modelo, 'c');
});

void test('HU-070 / RF-57: sin proveedores configurados responde 409 para que el gestor siga a mano', async () => {
  const ia = new ClienteIA({ IA_PROVEEDORES: 'openrouter' });
  assert.equal(ia.disponible, false);
  await assert.rejects(
    ia.generarJson({ sistema: '', usuario: '' }),
    (e) => e.status === 409,
  );
});
