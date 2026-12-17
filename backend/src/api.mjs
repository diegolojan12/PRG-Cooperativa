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
import { crearFuenteInstitucional } from './infraestructura/fuente-institucional.mjs';
import { ClienteIA } from './infraestructura/ia.mjs';
import { crearAvisoPrivacidad } from './modulos/accesos/aviso-privacidad.mjs';
import { ConfirmacionCorreo } from './modulos/accesos/confirmacion-correo.mjs';
import { rutasCuenta } from './modulos/accesos/cuenta.mjs';
import { rutasIngreso } from './modulos/accesos/ingreso.mjs';
import { rutasPerfil } from './modulos/accesos/perfil.mjs';
import { crearRecuperacion } from './modulos/accesos/recuperacion.mjs';
import { rutasRegistro } from './modulos/accesos/registro.mjs';
import { rutasRoles } from './modulos/accesos/roles.mjs';
import { crearSesiones } from './modulos/accesos/sesiones.mjs';
import { crearUnicidad } from './modulos/accesos/unicidad.mjs';
import { rutasUsuarios } from './modulos/accesos/usuarios.mjs';
import { crearAsesoria } from './modulos/administracion/asesoria.mjs';
import { rutasBitacora } from './modulos/administracion/bitacora.mjs';
import { rutasConfiguracion } from './modulos/administracion/configuracion.mjs';
import { rutasIndicadores } from './modulos/administracion/indicadores.mjs';
import { crearReportes } from './modulos/administracion/reportes.mjs';
import { rutasBorradoresIA } from './modulos/aprendizaje/borradores-ia.mjs';
import { crearCapacitaciones } from './modulos/aprendizaje/capacitaciones.mjs';
import { crearJuegos } from './modulos/aprendizaje/juegos.mjs';
import { crearTalleres } from './modulos/aprendizaje/talleres.mjs';
import { crearTrivia } from './modulos/aprendizaje/trivia.mjs';
import { crearValoraciones } from './modulos/aprendizaje/valoraciones.mjs';
import { crearModeracionPrevia } from './modulos/comunidad/moderacion-previa.mjs';
import { crearMuro } from './modulos/comunidad/muro.mjs';
import { AcreditacionPuntos } from './modulos/puntos/acreditacion.mjs';
import { crearLogros } from './modulos/puntos/logros.mjs';
import { rutasPuntos } from './modulos/puntos/puntos.mjs';
import { crearRecompensas } from './modulos/puntos/recompensas.mjs';
import { crearSaldo } from './modulos/puntos/saldo.mjs';
import { crearTareasPuntos } from './modulos/puntos/tareas.mjs';
import { Temporadas } from './modulos/puntos/temporadas.mjs';
import { rutasApertura } from './modulos/referidos/apertura.mjs';
import { crearCampanias } from './modulos/referidos/campanias.mjs';
import { crearInvitaciones } from './modulos/referidos/invitaciones.mjs';
import { rutasReferidos } from './modulos/referidos/referidos.mjs';
import { ValidacionAutomatica } from './modulos/referidos/validacion.mjs';
import { rutasArchivos } from './modulos/sistema/archivos.mjs';
import { rutasInicio } from './modulos/sistema/inicio.mjs';
import { rutasNotificaciones } from './modulos/sistema/notificaciones.mjs';

const PROCESO_MS = 60_000; // revisión de reintentos vencidos; el intervalo real es reintentoValidacionMinutos
const HORA_MS = 3_600_000;

/**
 * @param {Database} [database]  base de datos; por defecto, la de DATABASE_URL
 * @param {{ fuente?: { consultar: Function }, cooperativa?: import('./infraestructura/cooperativa-api.mjs').CooperativaApi, baseClientes?: import('./infraestructura/base-clientes.mjs').BaseClientes, programar?: boolean, avisos?: { latidoMs?: number, reintentoMs?: number } }} [opciones]
 *   fuente: fuente institucional (RNF-24), por defecto la réplica autorizada;
 *   cooperativa: cliente de la API de la Cooperativa; baseClientes lo sustituye solo para consultar socios;
 *   programar: ejecuta los reintentos automáticos cada minuto (falso en pruebas)
 */
export async function createApi(database = undefined, { fuente = undefined, cooperativa = crearCooperativaApi(), baseClientes = cooperativa, programar = process.env.NODE_ENV !== 'test', avisos = {} } = {}) {
  const db = database || new Database();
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
  const { router, route, rate, cerrarRutas } = crearServidor();
  const registro = crearRegistro({ db });
  const { bandeja, ...correo } = crearCorreoTransaccional({ db });
  const sesiones = crearSesiones({ db, ...registro });
  const base = { db, route, rate, demo, ...registro, ...crearCifrado({ db }), ...correo, ...crearParametros({ db }), ...sesiones };

  /* ---------- Servicios que usan varios módulos ---------- */
  // HU-064: todo movimiento queda en la campaña de premios vigente.
  const temporadas = new Temporadas(db, registro.auditar);
  const acreditacion = new AcreditacionPuntos(db, registro.notify, async (client) => (await temporadas.vigente(client)).id);
  const puntos = crearSaldo({ ...base, acreditacion, temporadas });
  const campanias = crearCampanias(base);
  const invitaciones = crearInvitaciones({ ...base, baseClientes, campaniaVigente: campanias.campaniaVigente });
  const validacion = new ValidacionAutomatica({
    db,
    fuente: fuenteInstitucional,
    baseClientes,
    acreditacion,
    notificar: registro.notify,
    auditar: registro.auditar,
    participa: sesiones.participa,
    conLogros: puntos.conLogros,
    campaniaVigente: campanias.campaniaVigente,
    generarCodigo: invitaciones.generarCodigo,
    enviarEnlaceApertura: invitaciones.enviarEnlaceApertura,
  });

  /* ---------- Sistema ---------- */
  rutasInicio({ ...base, saldo: puntos.saldo });
  rutasNotificaciones({ ...base, avisosEnVivo });
  rutasArchivos({ ...base, almacenamiento });

  /* ---------- Accesos ---------- */
  const confirmacionCorreo = new ConfirmacionCorreo(db);
  const accesos = { ...base, confirmacionCorreo, validacion, baseClientes, ...crearUnicidad(base) };
  rutasIngreso(accesos);
  rutasPerfil(accesos);
  rutasCuenta(accesos);
  rutasRegistro({ ...accesos, ...crearAvisoPrivacidad(base), ...invitaciones });
  rutasUsuarios({ ...accesos, ...crearRecuperacion(base) });
  rutasRoles(base);

  /* ---------- Referidos ---------- */
  rutasReferidos({ ...base, validacion, ...invitaciones });
  rutasApertura({ ...base, validacion, cooperativa });

  /* ---------- Puntos y premios ---------- */
  rutasPuntos({ ...base, ...puntos, temporadas });
  const logros = crearLogros({ ...base, ...puntos });
  const recompensas = crearRecompensas({ ...base, saldo: puntos.saldo });
  const tareasPuntos = crearTareasPuntos({ ...base, temporadas });

  /* ---------- Aprendizaje ---------- */
  const aprendizaje = { ...base, acreditar: puntos.acreditar, ...crearValoraciones(base) };
  const trivia = crearTrivia(aprendizaje);
  const { cargarCapacitacion } = crearCapacitaciones(aprendizaje);
  const talleres = crearTalleres(aprendizaje);
  const juegos = crearJuegos(aprendizaje);
  rutasBorradoresIA({ ...base, ia, cargarCapacitacion });

  /* ---------- Comunidad ---------- */
  const muro = crearMuro({ ...base, almacenamiento, ...crearModeracionPrevia(base) });

  /* ---------- Administración ---------- */
  rutasConfiguracion(base);
  rutasBitacora(base);
  rutasIndicadores({ ...base, reportes: crearReportes({ db }) });
  const asesoria = crearAsesoria({ ...base, saldo: puntos.saldo });

  cerrarRutas();

  /* ---------- Contenido de partida: cada módulo inserta el suyo una sola vez ---------- */
  await temporadas.vigente();
  for (const modulo of [logros, trivia, asesoria, juegos, recompensas, muro]) await modulo.sembrar();

  /* ---------- Tareas programadas ---------- */
  /** RF-40: recordatorios y cierres de retos, talleres y campañas de premios. */
  const revisarRecordatorios = async (ahora = new Date()) => ({
    ...(await tareasPuntos.revisar(ahora)),
    recordatoriosTaller: await talleres.recordar(ahora),
  });
  let ultimaRevisionHoraria = 0;
  let temporizador = null;
  let procesando = false;
  const procesar = async (ahora = new Date()) => {
    if (procesando) return null;
    procesando = true;
    try {
      const resultado = await validacion.procesarPendientes(ahora);
      resultado.verificacion = await validacion.verificarSiCorresponde(ahora);
      resultado.campaniasFinalizadas = await campanias.finalizarCampaniasVencidas(ahora);
      resultado.metasAlcanzadas = await recompensas.avisarMetas();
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
    temporizador = setInterval(() => void despues(async () => {
      await procesar();
      const atrasados = correo.correoTransaccional.disponible ? await bandeja.atrasados() : 0;
      if (atrasados) console.error(`Hay ${atrasados} correos sin enviar. Comprueba que el worker esté encendido (npm run worker).`);
    }), PROCESO_MS);
    temporizador.unref?.();
  }
  const detener = () => {
    if (temporizador) clearInterval(temporizador);
    temporizador = null;
    return avisosEnVivo.detener();
  };
  return { router, db, validacion, fuente: fuenteInstitucional, temporadas, procesar, revisarRecordatorios, detener, avisosEnVivo };
}
