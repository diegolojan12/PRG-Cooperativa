/**
 * Punto de armado de la API: crea cada módulo y le entrega lo que necesita de los demás.
 * Aquí no hay rutas ni consultas; están en src/modulos/<módulo> (docs/ARQUITECTURA.md, «Estructura del código»).
 */
import { crearCifrado } from './comun/cifrado.mjs';
import { crearCorreoTransaccional } from './comun/correo.mjs';
import { despues } from './comun/despues.mjs';
import { crearParametros } from './comun/parametros.mjs';
import { crearRegistro } from './comun/registro.mjs';
import { crearServidor } from './comun/servidor.mjs';
import { Database } from './database.mjs';
import { crearAlmacenamiento } from './infraestructura/almacenamiento.mjs';
import { AvisosEnVivo } from './infraestructura/avisos-en-vivo.mjs';
import { crearCooperativaApi } from './infraestructura/cooperativa-api.mjs';
import { traducirErrorBd } from './infraestructura/errores-bd.mjs';
import { crearFuenteInstitucional } from './infraestructura/fuente-institucional.mjs';
import { ClienteIA } from './infraestructura/ia.mjs';
import { crearModuloAccesos } from './modulos/accesos/modulo.mjs';
import { crearModuloAprendizaje } from './modulos/aprendizaje/modulo.mjs';
import { crearModuloAdministracion } from './modulos/administracion/modulo.mjs';
import { crearModuloComunidad } from './modulos/comunidad/modulo.mjs';
import { crearModuloPuntos } from './modulos/puntos/modulo.mjs';
import { crearModuloReferidos } from './modulos/referidos/modulo.mjs';
import { crearModuloSistema } from './modulos/sistema/modulo.mjs';

const PROCESO_MS = 60_000; // revisión de reintentos vencidos; el intervalo real es reintentoValidacionMinutos
const HORA_MS = 3_600_000;

/**
 * @param {Database} [database]  base de datos; por defecto, la única del proceso (DATABASE_URL)
 * @param {{ fuente?: { consultar: Function }, cooperativa?: import('./infraestructura/cooperativa-api.mjs').CooperativaApi, baseClientes?: import('./infraestructura/base-clientes.mjs').BaseClientes, programar?: boolean, avisos?: { latidoMs?: number, reintentoMs?: number } }} [opciones]
 *   fuente: fuente institucional (RNF-24), por defecto la réplica autorizada;
 *   cooperativa: cliente de la API de la Cooperativa; baseClientes lo sustituye solo para consultar socios;
 *   programar: ejecuta los reintentos automáticos cada minuto (falso en pruebas)
 */
export async function createApi(database = undefined, { fuente = undefined, cooperativa = crearCooperativaApi(), baseClientes = cooperativa, programar = process.env.NODE_ENV !== 'test', avisos = {} } = {}) {
  const db = database || Database.instancia();
  await db.init();
  const demo = process.env.SEED_DEMO === 'true' && process.env.NODE_ENV !== 'production';

  /* ---------- Sistemas externos ---------- */
  const fuenteInstitucional = fuente ?? crearFuenteInstitucional(db);
  const avisosEnVivo = new AvisosEnVivo(db, avisos);
  const almacenamiento = crearAlmacenamiento();
  const ia = new ClienteIA(process.env, {
    registrar: (x) => !x.ok && console.warn('IA:', x.proveedor, x.modelo, x.error),
  });

  /* ---------- Parte común y sesión: la reciben todos los módulos ---------- */
  const { router, route, rate, cerrarRutas } = crearServidor({ traducirError: traducirErrorBd });
  const registro = crearRegistro({ db });
  const { bandeja, ...correo } = crearCorreoTransaccional({ db });
  const accesos = crearModuloAccesos({ db, ...registro });
  const { personas } = accesos;
  const base = { db, personas, route, rate, demo, ...registro, ...crearCifrado({ db }), ...correo, ...crearParametros({ db }), ...accesos.guardias };

  /* ---------- Servicios que usan varios módulos ---------- */
  const sistema = crearModuloSistema({ ...base, almacenamiento, bandeja, avisosEnVivo });
  const { imagenPropia, guardarArchivo, entregaCorreos } = sistema;
  const puntos = crearModuloPuntos({ ...base, imagenPropia });
  const referidos = crearModuloReferidos({
    ...base, acreditarReferido: puntos.acreditarReferido, fuente: fuenteInstitucional, baseClientes, cooperativa,
  });
  const { validacion } = referidos;
  const comunidad = crearModuloComunidad({ ...base, imagenPropia, guardarArchivo });
  const aprendizaje = crearModuloAprendizaje({ ...base, acreditar: puntos.acreditar, ia });

  /* ---------- Cifras que cada módulo entrega para la portada y el tablero ---------- */
  const fuentes = {
    personas,
    puntos: puntos.reportes,
    referidos: referidos.reportes,
    aprendizaje: aprendizaje.reportes,
    comunidad: comunidad.reportes,
  };

  /* ---------- Sistema ---------- */
  sistema.publicarRutas({ puntos, referidos: fuentes.referidos });

  /* ---------- Accesos ---------- */
  accesos.publicarRutas({ ...base, validacion, baseClientes, invitaciones: referidos.invitaciones });

  /* ---------- Referidos ---------- */
  referidos.publicarRutas();

  /* ---------- Puntos y premios ---------- */
  puntos.publicarRutas();

  /* ---------- Aprendizaje ---------- */
  aprendizaje.publicarRutas();

  /* ---------- Comunidad ---------- */
  comunidad.publicarRutas();

  /* ---------- Administración ---------- */
  const administracion = crearModuloAdministracion({ ...base, fuentes, saldo: puntos.saldo });
  administracion.publicarRutas();

  cerrarRutas();

  /* ---------- Contenido de partida: cada módulo inserta el suyo una sola vez ---------- */
  for (const modulo of [puntos, aprendizaje, administracion, comunidad]) await modulo.sembrar();

  /* ---------- Tareas programadas ---------- */
  /** RF-40: recordatorios y cierres de retos, talleres y campañas de premios. */
  const revisarRecordatorios = async (ahora = new Date()) => ({
    ...(await puntos.revisar(ahora)),
    recordatoriosTaller: await aprendizaje.recordarTalleres(ahora),
  });
  let ultimaRevisionHoraria = 0;
  let temporizador = null;
  let procesando = false;
  const procesar = async (ahora = new Date()) => {
    if (procesando) return null;
    procesando = true;
    try {
      const resultado = await referidos.revisar(ahora);
      resultado.metasAlcanzadas = await puntos.avisarMetas();
      resultado.avisosCorreo = correo.correoTransaccional.disponible ? await entregaCorreos.avisarFallos() : 0;
      // Como máximo una vez por hora.
      if (+ahora - ultimaRevisionHoraria >= HORA_MS || +ahora < ultimaRevisionHoraria) {
        ultimaRevisionHoraria = +ahora;
        resultado.recordatorios = await revisarRecordatorios(ahora);
      }
      return resultado;
    } finally {
      procesando = false;
    }
  };
  // RNF-09: al iniciar se reanudan los reintentos persistidos y luego se revisan cada minuto.
  if (programar) {
    void despues(() => procesar());
    temporizador = setInterval(() => void despues(() => procesar()), PROCESO_MS);
    temporizador.unref?.();
  }
  const detener = () => {
    if (temporizador) clearInterval(temporizador);
    temporizador = null;
    return avisosEnVivo.detener();
  };
  return { router, db, validacion, fuente: fuenteInstitucional, temporadas: puntos.temporadas, procesar, revisarRecordatorios, detener, avisosEnVivo, entregaCorreos };
}
