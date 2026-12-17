import { abrirCola } from './cola.mjs';

const INTENTOS = 4; // RNF-14: el primero y tres reintentos
const REINTENTO_MS = 300_000; // cada 5 minutos
/** Un código vence en 5 o 10 minutos: se reintenta dentro del primer minuto, mientras aún sirve. */
const CODIGO_MS = 600_000;
const REINTENTOS_CODIGO_MS = [5_000, 15_000, 30_000];
export const esperaReintento = (hechos, { codigo }) => (codigo ? REINTENTOS_CODIGO_MS[hechos - 1] : REINTENTO_MS);

const VIGENTE = {
  DOS_FACTOR: 'SELECT 1 FROM "DosFactor" WHERE id=$1 AND expira>$2 AND intentos<5',
  CONFIRMACION: 'SELECT 1 FROM "ConfirmacionCorreo" WHERE huella=$1 AND vence>$2 AND intentos<5',
  CAMBIO_CORREO: 'SELECT 1 FROM "CambioCorreo" WHERE huella=$1 AND vence>$2 AND intentos<5',
  RECUPERACION: 'SELECT 1 FROM "Recuperacion" WHERE token=$1 AND expira>$2',
};

/**
 * Worker de correos: pasa la bandeja de salida a la cola y entrega cada correo al proveedor.
 * La cola solo lleva el identificador; el destinatario y el texto nunca salen de la bandeja.
 * @returns función que lo detiene
 */
export async function iniciarWorkerCorreo({
  db, correo, esperar = esperaReintento, revisarMs = 1_000, concurrencia = 5, bloqueoMs, avisar = (m) => console.error(m),
}) {
  const cola = await abrirCola('correo', db);
  const terminar = (id, estado, mensajeId = null) =>
    db.queryRaw(
      `UPDATE "CorreoPendiente" SET estado=$2,"mensajeId"=$3,intentos=intentos+CASE WHEN $2='ENVIADO' THEN 1 ELSE 0 END,causa=NULL,destinatario=NULL,cuerpo=NULL,"terminadoEn"=now() WHERE id=$1`,
      [id, estado, mensajeId],
    );

  async function enviar({ id }, { ultimo }) {
    const [fila] = await db.queryRaw('SELECT * FROM "CorreoPendiente" WHERE id=$1', [id]);
    // Entrega repetida de la cola: si ya terminó, no se envía otra vez.
    if (!fila || !['PENDIENTE', 'ENCOLADO'].includes(fila.estado)) return;
    const ahora = new Date();
    const vencido = fila.vence && fila.vence <= ahora;
    if (vencido || (fila.vigenciaTipo && !(await db.queryRaw(VIGENTE[fila.vigenciaTipo], [fila.vigenciaClave, ahora.toISOString()])).length))
      return void (await terminar(id, 'VENCIDO'));
    let resultado;
    try {
      resultado = await correo.sendMail({
        to: db.datos.descifrar('correo', fila.destinatario),
        subject: fila.asunto,
        text: db.datos.descifrar('cuerpo', fila.cuerpo),
        // Identificador estable: si se repite el envío tras un apagón, es el mismo mensaje.
        messageId: `<${id}@suma.ec>`,
      });
    } catch (error) {
      // Solo el código del fallo: el mensaje del proveedor puede traer el correo o credenciales.
      const causa = String(error.responseCode ?? error.code ?? 'DESCONOCIDA').slice(0, 40);
      await db.queryRaw(
        `UPDATE "CorreoPendiente" SET intentos=intentos+1,causa=$2,estado=CASE WHEN $3 THEN 'FALLIDO' ELSE estado END,
                "terminadoEn"=CASE WHEN $3 THEN now() END WHERE id=$1`,
        [id, causa, ultimo],
      );
      if (ultimo) avisar(`Correo ${id} no entregado tras ${INTENTOS} intentos (${causa}). Corrige la causa y usa npm run correo:reprocesar.`);
      throw new Error(causa, { cause: error });
    }
    await terminar(id, 'ENVIADO', resultado?.messageId ?? null);
  }

  /** Publica los pendientes. Si cae entre publicar y marcar, se repite con el mismo id y la cola lo ignora. */
  const publicar = () =>
    db.transaction(async (client) => {
      const filas = await db.queryRaw(
        `SELECT id, vence IS NOT NULL AND vence - "creadoEn" <= $1 * interval '1 millisecond' AS codigo
           FROM "CorreoPendiente" WHERE estado='PENDIENTE' ORDER BY "creadoEn" LIMIT 100 FOR UPDATE SKIP LOCKED`,
        [CODIGO_MS], client,
      );
      for (const { id, codigo } of filas) await cola.agregar(id, { id, codigo }, { intentos: INTENTOS });
      if (filas.length)
        await db.queryRaw(`UPDATE "CorreoPendiente" SET estado='ENCOLADO' WHERE id = ANY($1)`, [filas.map((f) => f.id)], client);
    });
  /** Minimización de datos: los fallidos que ya vencieron pierden su contenido y a los 30 días se borra el registro. */
  const depurar = async () => {
    await db.queryRaw(`UPDATE "CorreoPendiente" SET destinatario=NULL,cuerpo=NULL WHERE estado='FALLIDO' AND vence<now() AND cuerpo IS NOT NULL`);
    await db.queryRaw(`DELETE FROM "CorreoPendiente" WHERE "terminadoEn" < now() - interval '30 days'`);
  };

  // Al arrancar, lo encolado se vuelve a publicar: no se pierde aunque la cola se haya vaciado o cambiado de lugar.
  await db.queryRaw(`UPDATE "CorreoPendiente" SET estado='PENDIENTE' WHERE estado='ENCOLADO'`);
  await cola.atender(enviar, { concurrencia, esperar, bloqueoMs });
  let activo = true, temporizador, vuelta = Promise.resolve(), depurado = 0;
  const girar = async () => {
    try {
      await publicar();
      if (Date.now() - depurado > 3_600_000) {
        await depurar();
        depurado = Date.now();
      }
    } catch (error) {
      avisar('Bandeja de correo: ' + error.message);
    }
    if (activo) temporizador = setTimeout(() => (vuelta = girar()), revisarMs);
  };
  vuelta = girar();
  return async (opciones) => {
    activo = false;
    clearTimeout(temporizador);
    await vuelta;
    await cola.cerrar(opciones);
  };
}
