import { Queue, Worker, createPostgresBackend, runMigrations } from 'bullmq';

/**
 * Cola de trabajos con BullMQ sobre PostgreSQL. Es el único archivo que sabe dónde vive la cola:
 * para pasar a Redis se cambian `conexion` y `createPostgresBackend`, no los módulos que la usan.
 */
export async function abrirCola(nombre, db) {
  const schema = db.esquema ? db.esquema + '_cola' : 'cola';
  const conexion = { connectionString: db.url, schema, max: 3 };
  const client = await db.pool.connect();
  try {
    await runMigrations(client, schema);
  } finally {
    client.release();
  }
  const cola = new Queue(nombre, { connection: conexion }, createPostgresBackend);
  cola.on('error', (error) => console.error('Cola:', error.message));
  let trabajador = null;
  return {
    /** Repetir un `id` que sigue en la cola no crea otro trabajo. Al terminar, el trabajo se borra. */
    agregar: (id, datos, { intentos }) =>
      cola.add(nombre, datos, {
        jobId: id, attempts: intentos, backoff: { type: 'custom' }, removeOnComplete: true, removeOnFail: true,
      }),
    /** @param esperar (intentosHechos, datos) => ms hasta el siguiente intento */
    async atender(tarea, { concurrencia, esperar, bloqueoMs = 30_000 }) {
      trabajador = new Worker(
        nombre,
        (job) => tarea(job.data, { ultimo: job.attemptsMade + 1 >= job.opts.attempts }),
        {
          connection: conexion, concurrency: concurrencia,
          // Si un worker se apaga a mitad de un trabajo, otro lo retoma al vencer el bloqueo.
          lockDuration: bloqueoMs, stalledInterval: bloqueoMs, maxStalledCount: 5,
          settings: { backoffStrategy: (hechos, _tipo, _error, job) => esperar(hechos, job.data) },
        },
        createPostgresBackend,
      );
      trabajador.on('error', (error) => console.error('Worker:', error.message));
      await trabajador.waitUntilReady();
    },
    async cerrar({ forzar = false } = {}) {
      await trabajador?.close(forzar);
      await cola.close();
    },
  };
}
