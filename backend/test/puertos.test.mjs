/** Los casos de uso de Puntos funcionan sin PostgreSQL: aquí sus puertos se cumplen con listas en memoria (ADR-14). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearAcreditacion } from '../src/modulos/puntos/aplicacion/acreditacion.mjs';
import { crearSaldo } from '../src/modulos/puntos/aplicacion/saldo.mjs';
import { crearTemporadas } from '../src/modulos/puntos/aplicacion/temporadas.mjs';

const TX = {}; // en memoria no hay transacción real; los casos de uso solo la pasan
const sinUso = async () => {
  throw new Error('Esta prueba no usa este método del puerto.');
};

/** @returns {import('../src/modulos/puntos/aplicacion/puertos.mjs').RepositorioTemporadas} */
function temporadasEnMemoria() {
  /** @type {import('../src/modulos/puntos/aplicacion/puertos.mjs').Temporada[]} */
  const filas = [];
  return {
    abierta: async () => filas.find((t) => t.estado === 'ABIERTA'),
    async abrir(datos) {
      if (!filas.some((t) => t.estado === 'ABIERTA')) filas.push({ ...datos, id: filas.length + 1, estado: 'ABIERTA', cerradaEn: null });
    },
    async cerrar(id, fecha) {
      const fila = filas.find((t) => t.id === id && t.estado === 'ABIERTA');
      if (fila) Object.assign(fila, { estado: 'CERRADA', cerradaEn: fecha });
      return fila;
    },
    listar: async () => filas.map((t) => ({ ...t, otorgados: 0 })),
  };
}

/** @returns {import('../src/modulos/puntos/aplicacion/puertos.mjs').Movimientos} */
function movimientosEnMemoria() {
  /** @type {Map<string, import('../src/modulos/puntos/aplicacion/puertos.mjs').NuevoMovimiento>} */
  const filas = new Map();
  const suma = (lista) => lista.reduce((total, m) => total + m.cantidad, 0);
  const de = (usuarioId) => [...filas.values()].filter((m) => m.usuarioId === usuarioId);
  return {
    async agregar(movimiento) {
      if (filas.has(movimiento.clave)) return false;
      filas.set(movimiento.clave, movimiento);
      return true;
    },
    saldo: async (usuarioId, temporadaId) => ({
      disponible: suma(de(usuarioId).filter((m) => m.temporadaId === temporadaId)),
      acumulado: suma(de(usuarioId).filter((m) => m.cantidad > 0)),
      total: de(usuarioId).length,
    }),
    contar: async (usuarioId, actividad, { desde, hasta } = {}) =>
      de(usuarioId).filter((m) => m.actividad === actividad && m.cuentaLogro !== false && (!desde || m.fecha >= desde) && (!hasta || m.fecha <= hasta)).length,
    asignarTemporada: async () => {},
    historial: sinUso, ranking: sinUso, conSaldo: sinUso, avanceDeReto: sinUso, total: sinUso, resumen: sinUso,
  };
}

function armar() {
  const avisos = [];
  const movimientos = movimientosEnMemoria();
  const temporadas = crearTemporadas({
    temporadas: temporadasEnMemoria(), movimientos,
    parametros: async () => ({ temporadaMeses: '3' }),
    auditar: async (accion) => void avisos.push(accion),
  });
  const notificar = async (_usuarioId, titulo) => [{ id: avisos.push(titulo) }];
  const acreditacion = crearAcreditacion({
    movimientos, notificar, parametros: async ([clave]) => ({ [clave]: '20' }),
    temporadaDe: async (tx) => (await temporadas.vigente(tx)).id,
  });
  const ganadas = new Set();
  const logros = /** @type {any} solo lo que usa el saldo */ ({
    niveles: async () => [{ id: 1, nombre: 'Semilla', umbral: 0 }, { id: 2, nombre: 'Brote', umbral: 30 }],
    insigniasPendientes: async (usuarioId) => (ganadas.has(usuarioId) ? [] : [{ id: 1, nombre: 'Primer referido', descripcion: '', tipoLogro: 'REFERIDO', meta: 1 }]),
    otorgarInsignia: async (_id, usuarioId) => !!ganadas.add(usuarioId),
    retosPorCumplir: async () => [],
  });
  return { avisos, temporadas, ganadas, puntos: crearSaldo({ movimientos, logros, notificar, acreditacion, temporadas }) };
}

void test('acredita una sola vez el mismo hecho y avisa al subir de nivel', async () => {
  const { puntos, avisos } = armar();
  await puntos.acreditar('TRIVIA', 7, 1, TX);
  await puntos.acreditar('TRIVIA', 7, 1, TX); // reintento
  assert.equal((await puntos.saldo(1, TX)).disponible, 20);
  assert.equal(avisos.filter((a) => a === 'Puntos acreditados').length, 1);
  await puntos.acreditar('TRIVIA', 8, 1, TX);
  assert.equal((await puntos.saldo(1, TX)).nivel.actual.nombre, 'Brote');
  assert.equal(avisos.filter((a) => a === '¡Subiste a Brote!').length, 1);
});

void test('un referido exitoso premia a las dos personas, pero solo le cuenta como referido a quien invitó', async () => {
  const { puntos, ganadas } = armar();
  await puntos.acreditarReferido({
    referidoId: 3, fecha: new Date().toISOString(),
    socio: { id: 1, puntos: 50, detalle: 'Referido exitoso' }, invitado: { id: 2, puntos: undefined, detalle: 'Bienvenida' },
  }, TX);
  assert.equal((await puntos.saldo(1, TX)).disponible, 50);
  assert.equal((await puntos.saldo(2, TX)).disponible, 20); // sin puntos propios vale el parámetro
  assert.deepEqual([...ganadas], [1]);
});

void test('al terminar la campaña de premios se cierra y se abre la siguiente', async () => {
  const { temporadas, avisos } = armar();
  const primera = await temporadas.vigente(TX, new Date('2026-01-10T15:00:00Z'));
  assert.deepEqual([primera.inicio, primera.fin], ['2026-01-10', '2026-04-10']);
  const segunda = await temporadas.vigente(TX, new Date('2026-04-10T15:00:00Z'));
  assert.deepEqual([segunda.id, segunda.inicio], [2, '2026-04-10']);
  assert.deepEqual(avisos, ['Temporada cerrada', 'Temporada abierta']);
});
