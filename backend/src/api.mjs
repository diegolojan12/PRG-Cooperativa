import express from 'express';
import { randomBytes } from 'node:crypto';
import { AceptacionTerminos, AvisoPrivacidad, CodigoVerificacion, CuentaCooperativa, Modulo, Rol, Sesion, Usuario, errorDeDominio } from './dominio/acceso.mjs';
import { CodigoReferido, ESTADOS_ABIERTOS, ESTADOS_REFERIDO, Referido } from './dominio/referidos.mjs';
import { PROVINCIAS, provincia } from './dominio/provincias.mjs';
import { ConfirmacionCorreo } from './dominio/confirmacion-correo.mjs';
import { PerfilPublico } from './dominio/perfil.mjs';
import { AcreditacionPuntos, ETIQUETAS_ACTIVIDAD, Notificacion, ParametroGlobal, RegistroAuditoria, SaldoPuntos, PUNTOS_POR_ACCION } from './dominio/administracion.mjs';
import { Campania } from './dominio/campanias.mjs';
import { ValidacionAutomatica, hoyEcuador } from './dominio/validacion.mjs';
import { FiltroContenido, LIMITE_TEXTO, MENSAJE_BLOQUEO } from './dominio/moderacion.mjs';
import { crearCorreo } from './infraestructura/correo.mjs';
import { AvisosEnVivo } from './infraestructura/avisos-en-vivo.mjs';
import { BandejaCorreo } from './infraestructura/bandeja-correo.mjs';
import { crearFuenteInstitucional } from './infraestructura/fuente-institucional.mjs';
import { crearCooperativaApi } from './infraestructura/cooperativa-api.mjs';
import { cedulaEnmascarada, cedulaValida } from './dominio/cedula.mjs';
import QRCode from 'qrcode';
import { Database, hashPassword, verifyPassword, STATES } from './database.mjs';
import { crearSprint5 } from './sprint5.mjs';
import { crearRecompensas } from './recompensas.mjs';
import { crearComunidad } from './comunidad.mjs';
import { crearReportes } from './reportes.mjs';
import { crearSprint4, Temporadas } from './sprint4.mjs';
import { TemporadaPuntos } from './dominio/gamificacion.mjs';

/* ---------- Constantes documentadas ---------- */
const BLOQUEO_MS = 15 * 60_000; // RF-04-2
const MAX_INTENTOS = 5; // RF-04-2
const CODIGO_2FA_MS = 5 * 60_000; // RNF-06
const RECUPERACION_MS = 30 * 60_000; // RF-07-1
const ACTIVACION_MS = 24 * 3600_000; // cuentas creadas por el administrador
const ASOCIACION_DIAS = 30; // RF-11-5
const POR_PAGINA_SOCIO = 10;
const POR_PAGINA_REFERIDOS = 20; // RF-11-3
const POR_PAGINA_BITACORA = 50; // RF-42-2
const POR_PAGINA_PUNTOS = 20; // RF-12-3
const POR_PAGINA_CAMPANIAS = 20;
/**
 * La cuenta de ahorro se abre en persona, en una agencia de la Cooperativa. Si se configura, el correo
 * al referido incluye la página oficial con requisitos y agencias (p. ej. https://www.lorente.fin.ec/ahorro-socio/).
 */
const URL_INFO_APERTURA = process.env.SUMA_URL_APERTURA_CUENTA || null;
const PROCESO_MS = 60_000; // revisión de reintentos vencidos; el intervalo real es reintentoValidacionMinutos
const TEXTO_MAX_CONFIG = 500; // RF-14-1
const PALABRAS_BLOQUEADAS_MAX = 2000; // parámetro de moderación (lista separada por comas)
// Feriados nacionales de fecha fija en Ecuador (MM-DD). Los móviles (Carnaval,
// Viernes Santo) y los traslados se agregarán cuando exista el calendario oficial.
const FERIADOS = ['01-01', '05-01', '05-24', '08-10', '10-09', '11-02', '11-03', '12-25'];

const digest = CodigoVerificacion.huella;
const now = () => new Date().toISOString();
const fail = (message, status = 400, campos) => {
  throw errorDeDominio(message, status, campos);
};
/** RNF-12: rechaza etiquetas o código incrustado en campos de texto. */
const text = (value, max = 200, campo) => {
  const result = typeof value === 'string' ? value.trim() : '';
  if (result.length > max)
    fail('El texto supera el límite permitido.', 400, campo ? { [campo]: 'Usa hasta ' + max + ' caracteres.' } : undefined);
  if (/<\s*\/?\s*[a-z!]/i.test(result) || /\b(script|javascript):/i.test(result))
    fail(
      'No se permiten etiquetas HTML ni código. Escribe solo texto.',
      400,
      campo ? { [campo]: 'Quita los símbolos < > y escribe solo texto.' } : undefined,
    );
  return result;
};
const email = (value, campo = 'correo') => {
  const result = text(value, 254, campo).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result))
    fail('Ingresa un correo electrónico válido, por ejemplo nombre@correo.com.', 400, {
      [campo]: 'Escribe el correo completo, por ejemplo nombre@correo.com.',
    });
  return result;
};
const password = (value) => {
  if (
    typeof value !== 'string' ||
    value.length < 8 ||
    value.length > 128 ||
    !/[A-Z]/.test(value) ||
    !/\d/.test(value)
  )
    fail('La contraseña debe tener entre 8 y 128 caracteres, una mayúscula y un número.', 400, {
      clave: 'Usa al menos 8 caracteres, una mayúscula y un número.',
    });
  return value;
};
const nombreValido = (value) => {
  const nombre = text(value, 100, 'nombre');
  if (nombre.length < 3 || nombre.split(/\s+/).length < 2)
    fail('Ingresa nombres y apellidos.', 400, {
      nombre: 'Escribe al menos un nombre y un apellido, por ejemplo Carlos Torres.',
    });
  return nombre;
};
const celularValido = (value) => {
  const celular = text(value, 10, 'celular');
  if (!/^09\d{8}$/.test(celular))
    fail('Ingresa un celular de 10 dígitos que empiece por 09.', 400, {
      celular: 'Usa 10 dígitos que empiecen por 09, por ejemplo 0991234567.',
    });
  return celular;
};
const cedulaDe = (value) => {
  const cedula = typeof value === 'string' ? value.trim() : '';
  if (!cedulaValida(cedula))
    fail('La cédula no es válida.', 400, { cedula: 'Revisa los 10 dígitos de tu cédula, sin guion.' });
  return cedula;
};
const person = (body) => ({
  nombre: nombreValido(body.nombre),
  correo: email(body.correo),
  celular: celularValido(body.celular),
});
const publicUser = (user) => new Usuario(user);
/** Fechas guardadas como texto ISO o como Date (columnas TIMESTAMP de PostgreSQL). */
const toDate = (value) => {
  if (value instanceof Date) return value;
  const raw = String(value ?? '');
  return new Date(/^\d{4}-\d{2}-\d{2} \d/.test(raw) ? raw.replace(' ', 'T') + 'Z' : raw);
};
/** Días hábiles completos desde una fecha (sin fines de semana ni feriados fijos). */
export function diasHabiles(desde, hasta = new Date()) {
  const inicio = toDate(desde);
  if (Number.isNaN(inicio.getTime())) return 0;
  const dia = new Date(Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth(), inicio.getUTCDate()));
  let total = 0;
  dia.setUTCDate(dia.getUTCDate() + 1);
  while (dia <= hasta) {
    const semana = dia.getUTCDay();
    const mmdd = dia.toISOString().slice(5, 10);
    if (semana !== 0 && semana !== 6 && !FERIADOS.includes(mmdd)) total++;
    dia.setUTCDate(dia.getUTCDate() + 1);
  }
  return total;
}
const pagina = (value) => Math.max(1, Math.min(10_000, Number.parseInt(value, 10) || 1));
const fecha = (value, campo) => {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    fail('Usa fechas con el formato AAAA-MM-DD.', 400, { [campo]: 'Ejemplo: 2026-11-10.' });
  const parsed = new Date(value + 'T00:00:00Z');
  if (Number.isNaN(+parsed) || parsed.toISOString().slice(0, 10) !== value)
    fail('La fecha no existe.', 400, { [campo]: 'Elige una fecha válida.' });
  return value;
};
// Los filtros por día corresponden a la hora continental de Ecuador (UTC−5).
const inicioDelDia = (value) => new Date(value + 'T00:00:00-05:00').toISOString();
const finDelDia = (value) => new Date(value + 'T23:59:59.999-05:00').toISOString();
const csv = (value) => '"' + String(value ?? '')
  .replace(/^(\s*[=+@-]|[\t\r\n])/, "'$&")
  .replaceAll('"', '""') + '"';
const mask = (correo) => correo.replace(/^(.).*(@.*)$/, '$1***$2');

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
  const cifrar = (campo, valor) => db.datos.cifrar(campo, valor);
  const correoIndice = (correo) => db.datos.correoIndice(correo);
  const cuentaIndice = (numero) => numero ? db.datos.huella('cuenta:' + numero) ?? null : null;
  const cedulaIndice = (cedula) => db.datos.huella('cedula:' + cedula) ?? null;
  const celularIndice = (celular) => db.datos.huella('celular:' + celular) ?? null;
  const claveCorreo = (correo) => correoIndice(correo) ?? correo;
  const avisosEnVivo = new AvisosEnVivo(db, avisos);
  const router = express.Router();
  router.use(express.json({ limit: '32kb' }));
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const allowed = new URL(process.env.FRONTEND_URL || 'http://localhost:4200').origin;
      if (req.headers.origin && req.headers.origin !== allowed)
        return res.status(403).json({ message: 'Origen no permitido.' });
      if (req.headers['sec-fetch-site'] === 'cross-site')
        return res.status(403).json({ message: 'Solicitud no permitida.' });
    }
    next();
  });
  const route = (method, path, fn, ...middleware) =>
    router[method](path, ...middleware, async (req, res, next) => {
      try {
        if (req.body === undefined) req.body = {};
        if (!req.body || Array.isArray(req.body) || typeof req.body !== 'object')
          fail('Envía los campos en un objeto JSON.');
        await fn(req, res);
      } catch (error) {
        next(error);
      }
    });

  /* ---------- Bitácora (RF-42-1: usuario, acción, IP y fecha) ---------- */
  const log = (req, usuario, accion, detalle, client, extra = {}) => {
    const r = new RegistroAuditoria({ usuario, accion, detalle, ip: req.ip, ...extra, fecha: now() });
    return db.query(
      'INSERT INTO "Actividad" ("usuarioId",actor,accion,detalle,ip,"objetivoId",datos,fecha) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [r.usuarioId, r.actor, r.accion, r.detalle, r.ip, r.objetivoId, r.datos, r.fecha],
      client,
    );
  };
  /** RF-39-2: con `clave`, una sola notificación por evento y destinatario. */
  const notify = (id, titulo, mensaje, client, clave = null) => {
    const n = new Notificacion(id, titulo, mensaje, now());
    return db.query(
      'INSERT INTO "Notificacion" ("usuarioId",titulo,mensaje,fecha,clave) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (clave) DO NOTHING',
      [n.usuarioId, n.titulo, n.mensaje, n.fecha, clave],
      client,
    );
  };
  /** RF-42-1: acciones del sistema (origen Sistema, sin IP). */
  const auditar = (accion, detalle, client, extra = {}) => {
    const r = new RegistroAuditoria({ usuario: null, accion, detalle, ip: null, ...extra, fecha: now() });
    return db.query(
      'INSERT INTO "Actividad" ("usuarioId",actor,accion,detalle,ip,"objetivoId",datos,fecha) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [r.usuarioId, r.actor, r.accion, r.detalle, r.ip, r.objetivoId, r.datos, r.fecha],
      client,
    );
  };

  const confirmacionCorreo = new ConfirmacionCorreo(db);
  // HU-064: todo movimiento queda en la campaña de premios vigente.
  const temporadas = new Temporadas(db, auditar);
  const acreditacion = new AcreditacionPuntos(db, notify, async (client) => (await temporadas.vigente(client)).id);
  let ultimaRevisionHoraria = 0;
  const fuenteInstitucional = fuente ?? crearFuenteInstitucional(db);
  const validacion = new ValidacionAutomatica({
    db,
    fuente: fuenteInstitucional,
    baseClientes,
    enviarEnlaceApertura: (datos, client) => enviarEnlaceApertura(datos, client),
    notificar: notify,
    auditar,
    acreditacion,
    // sprint4 se crea más abajo, antes de que se atienda cualquier validación.
    conLogros: (usuarios, client, trabajo) => sprint4.conLogros(usuarios, client, trabajo),
    generarCodigo: (usuario, client) => generarCodigo(usuario, client),
    participa: (rol, client) => participa(rol, client),
  });
  /** Ejecuta la validación después de confirmar la transacción que la originó; una falla no tumba la petición. */
  const despues = async (tarea) => {
    try {
      return await tarea();
    } catch (error) {
      console.error('Validación automática:', error.message);
      return null;
    }
  };
  let temporizador = null;
  let procesando = false;
  const procesar = async (ahora = new Date()) => {
    if (procesando) return null;
    procesando = true;
    try {
      const resultado = await validacion.procesarPendientes(ahora);
      resultado.verificacion = await validacion.verificarSiCorresponde(ahora);
      resultado.campaniasFinalizadas = await finalizarCampaniasVencidas(ahora);
      resultado.metasAlcanzadas = await recompensas.avisarMetas();
      // RF-40: recordatorios y cierre de campañas de premios, como máximo una vez por hora.
      if (+ahora - ultimaRevisionHoraria >= 3_600_000 || +ahora < ultimaRevisionHoraria) {
        ultimaRevisionHoraria = +ahora;
        resultado.sprint4 = await sprint4.procesarHorario(ahora);
      }
      return resultado;
    } finally {
      procesando = false;
    }
  };

  /* ---------- Correo (RNF-14): se guarda con la operación; el worker lo envía y reintenta ---------- */
  const correoTransaccional = crearCorreo();
  const bandeja = new BandejaCorreo(db);
  /** Sin SMTP configurado (desarrollo) no se guarda nada: el código se muestra en la respuesta. */
  const guardarCorreo = async (mensaje, opciones, client) => {
    if (correoTransaccional.disponible) await bandeja.guardar(mensaje, opciones, client);
  };
  /** Beneficios que se anuncian en el correo: la campaña vigente de la provincia o los puntos base. */
  async function beneficiosReferido(provinciaSocio, client) {
    const campania = await validacion.campaniaVigente(provinciaSocio, new Date(), client);
    if (campania)
      return { puntos: campania.puntosReferido, campania: campania.titulo };
    const [fila] = await db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['puntosReferido'], client);
    return { puntos: Number(fila?.valor) || 0, campania: null };
  }
  /** Correo que invita a abrir la cuenta de ahorro en una agencia, con los beneficios de SUMA. */
  async function enviarEnlaceApertura({ persona, socio }, client) {
    if (!persona?.correo) return;
    const beneficios = await beneficiosReferido(socio?.provincia, client);
    const nombre = new Referido({ nombre: persona.nombre || 'Hola' }).nombreDePila;
    const invitador = socio?.nombre ? new Referido({ nombre: socio.nombre }).nombreDePila : null;
    await guardarCorreo({
      to: persona.correo,
      subject: 'Abre tu cuenta de ahorro en la Cooperativa y activa tus beneficios',
      text: [
        'Hola ' + nombre + ',',
        '',
        (invitador ? invitador + ' te invitó a SUMA. ' : 'Ya tienes tu perfil en SUMA. ') +
          'El último paso es abrir tu cuenta de ahorro en la Cooperativa Padre Julián Lorente.',
        'La cuenta se abre en persona: acércate a cualquier agencia con tu cédula y da este mismo correo (' + persona.correo + ') o el celular que registraste en SUMA.',
        ...(URL_INFO_APERTURA ? ['Requisitos y agencias: ' + URL_INFO_APERTURA] : []),
        '',
        'Beneficios al abrir tu cuenta:',
        beneficios.puntos > 0
          ? '- Recibes ' + beneficios.puntos + ' puntos de bienvenida en SUMA' + (beneficios.campania ? ' (campaña ' + beneficios.campania + ').' : '.')
          : '- Acumulas puntos en SUMA por tu participación.',
        invitador ? '- ' + invitador + ' también gana puntos por invitarte.' : '- Puedes invitar a tus conocidos y ganar puntos.',
        '- Canjeas tus puntos por beneficios de la Cooperativa.',
        '',
        'Consultamos a la Cooperativa varias veces al día: así reconocemos tu cuenta sola y tu invitación queda como exitosa, sin trámites extra.',
      ].join('\n'),
    }, {}, client);
  }
  /** Un referido no puede ser cliente de la Cooperativa. Si la base no responde, se deja continuar. */
  async function exigirNoCliente(persona, campo, mensajeCampo) {
    const consulta = await baseClientes.buscar(persona).catch(() => ({ disponible: false }));
    if (consulta.disponible && consulta.cliente)
      fail('Esta persona ya tiene una cuenta en la Cooperativa. Solo se puede referir a personas nuevas.', 409, {
        [campo]: mensajeCampo,
      });
  }

  /* ---------- Sesión ---------- */
  const readToken = (req) =>
    (req.headers.cookie || '')
      .split(';')
      .map((x) => x.trim())
      .find((x) => x.startsWith('suma_session='))
      ?.slice(13);
  /* ---------- Roles, módulos y permisos (HU-001, HU-002): todo sale de la base ---------- */
  const modulo = (fila) => new Modulo({ ...fila, id: fila.clave });
  const listarModulos = async (client) =>
    (await db.query('SELECT * FROM "Modulo" ORDER BY orden', [], client)).map(modulo);
  async function cargarRol(clave, client, catalogo) {
    const [fila] = await db.query('SELECT * FROM "Rol" WHERE clave=$1', [clave], client);
    if (!fila) return null;
    const rol = new Rol(fila);
    // El rol de alcance global puede recibir cualquier módulo, incluso los que se agreguen después.
    if (rol.alcanceGlobal)
      rol.disponibles = (catalogo ?? (await listarModulos(client))).map((m) => m.id);
    return rol;
  }
  /** Participa en el programa de referidos (RF-06): rol con experiencia Comunidad y sin alcance global. */
  const esParticipante = (rol) => Boolean(rol && rol.interfaz === 'COMUNIDAD' && !rol.alcanceGlobal);
  const participa = async (clave, client) => esParticipante(await cargarRol(clave, client));
  const ROLES_PARTICIPANTES = `SELECT clave FROM "Rol" WHERE interfaz='COMUNIDAD' AND NOT "alcanceGlobal"`;
  const permisosDe = async (clave, client) =>
    JSON.parse((await db.query('SELECT modulos FROM "RolPermiso" WHERE rol=$1', [clave], client))[0]?.modulos || '[]');
  /** Adjunta al usuario su rol, si es administrador y los módulos que hoy tiene permitidos. */
  async function conPermisos(user, client) {
    user.rolInfo = await cargarRol(user.rol, client);
    user.esAdmin = Boolean(user.rolInfo?.alcanceGlobal);
    user.modulos = await permisosDe(user.rol, client);
    return user;
  }
  // Quien aún no tiene su cuenta de ahorro reconocida es "Referido"; al reconocerla pasa a su rol.
  const nombreVisible = (rolInfo, publico) =>
    esParticipante(rolInfo) && !publico.cuentaVerificada ? 'Referido' : (rolInfo?.nombre ?? publico.rol);
  /** Respuesta de sesión: perfil + módulos permitidos + menú (HU-002: el menú sale del rol). */
  async function perfil(user) {
    const catalogo = await listarModulos();
    const publico = publicUser(user);
    return {
      ...publico,
      // La cédula completa nunca sale del servidor.
      cedula: cedulaEnmascarada(user.cedula),
      modulos: user.modulos,
      menu: catalogo.filter((m) => user.modulos.includes(m.id)).map(({ ambito: _ambito, ...m }) => m),
      esAdmin: user.esAdmin,
      interfaz: user.rolInfo?.interfaz ?? 'COMUNIDAD',
      rolNombre: nombreVisible(user.rolInfo, publico),
    };
  }
  async function current(req, module, renovar = true) {
    const raw = readToken(req);
    if (!raw) fail('Inicia sesión para continuar.', 401);
    const [user] = await db.query(
      'SELECT u.* FROM "Sesion" s JOIN "Usuario" u ON u.id=s."usuarioId" WHERE s.token=$1 AND s.expira>$2',
      [digest(raw), now()],
    );
    if (!user || !user.activo || !user.correoVerificado) fail('Tu sesión terminó. Vuelve a ingresar.', 401);
    await conPermisos(user);
    if (module && !user.modulos.includes(module))
      fail('No tienes permiso para acceder a este módulo.', 403);
    if (renovar) {
      const expira = Sesion.vencimiento();
      await db.query('UPDATE "Sesion" SET expira=$2 WHERE token=$1 AND expira<$2 AND expira>$3', [
        digest(raw), expira, now(),
      ]);
    }
    return user;
  }
  /** Acciones de administración: exigen el módulo Y un rol de alcance global. */
  async function admin(req, module) {
    const user = await current(req, module);
    if (!user.esAdmin) fail('Esta acción requiere una cuenta de administrador.', 403);
    return user;
  }
  async function openSession(req, res, user) {
    const token = CodigoVerificacion.token();
    await db.transaction(async (client) => {
      const [actual] = await db.query(
        'SELECT * FROM "Usuario" WHERE id=$1' + ' FOR UPDATE', [user.id], client,
      );
      if (!actual?.activo || !actual.correoVerificado || actual.passwordHash !== user.passwordHash || actual.rol !== user.rol)
        fail('Tus credenciales cambiaron. Vuelve a iniciar sesión.', 401);
      await conPermisos(user, client);
      await db.query('DELETE FROM "Sesion" WHERE expira<$1', [now()], client);
      await db.query('INSERT INTO "Sesion" (token,"usuarioId",expira) VALUES ($1,$2,$3)', [
        digest(token), user.id, Sesion.vencimiento(),
      ], client);
      await log(req, user, 'Inicio de sesión', 'Acceso a la plataforma', client);
    });
    res.cookie('suma_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });
    return perfil(user);
  }
  const devExpose = () =>
    process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEV_RESET_LINK === 'true';

  /* Límite por IP como defensa adicional (el bloqueo documentado es por cuenta). */
  const buckets = new Map();
  function rate(req, key, limit = 8) {
    const id = `${req.ip}:${key}`,
      stamp = Date.now();
    let bucket = buckets.get(id);
    if (!bucket || stamp - bucket.start > 15 * 60 * 1000) {
      bucket = { start: stamp, count: 0 };
      buckets.set(id, bucket);
    }
    if (++bucket.count > limit) fail('Demasiados intentos. Vuelve a intentarlo en 15 minutos.', 429);
    if (buckets.size > 5000)
      for (const [id, b] of buckets) if (stamp - b.start > 15 * 60 * 1000) buckets.delete(id);
  }

  route('get', '/health', async (_, res) => {
    await db.query('SELECT 1 AS ok');
    res.json({ status: 'ok', app: 'SUMA', database: 'PostgreSQL' });
  });

  /* ---------- Autenticación (RF-04, RNF-06) ---------- */
  route('post', '/auth/login', async (req, res) => {
    rate(req, 'login', 30);
    const correo = email(req.body.correo),
      clave = req.body.clave;
    if (typeof clave !== 'string' || clave.length > 128)
      fail('Correo o contraseña incorrectos.', 401);
    const [user] = await db.query('SELECT * FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1', [claveCorreo(correo)]);
    if (user?.bloqueadoHasta && user.bloqueadoHasta > now())
      return res.status(423).json({
        message: 'Tu cuenta está bloqueada 15 minutos por 5 intentos fallidos consecutivos.',
        bloqueadoHasta: user.bloqueadoHasta,
      });
    if (!user || !user.activo || !verifyPassword(clave, user.passwordHash)) {
      if (user) {
        const ahora = now();
        const hasta = new Date(Date.now() + BLOQUEO_MS).toISOString();
        const [actualizado] = await db.query(
          `UPDATE "Usuario" SET "intentosFallidos"=CASE WHEN "intentosFallidos"+1 >= $2 THEN 0 ELSE "intentosFallidos"+1 END,
          "bloqueadoHasta"=CASE WHEN "intentosFallidos"+1 >= $2 THEN $3 ELSE NULL END
          WHERE id=$1 AND ("bloqueadoHasta" IS NULL OR "bloqueadoHasta"<=$4) AND "passwordHash"=$5
          RETURNING "bloqueadoHasta"`,
          [user.id, MAX_INTENTOS, hasta, ahora, user.passwordHash],
        );
        const bloquear = actualizado?.bloqueadoHasta;
        if (bloquear) {
          await log(req, user, 'Cuenta bloqueada', `${MAX_INTENTOS} intentos fallidos consecutivos`);
          return res.status(423).json({
            message: 'Tu cuenta está bloqueada 15 minutos por 5 intentos fallidos consecutivos.',
            bloqueadoHasta: hasta,
          });
        }
      }
      fail('Correo o contraseña incorrectos.', 401);
    }
    const requiereSegundoFactor = Boolean(user.correoVerificado && (await cargarRol(user.rol))?.requiereSegundoFactor);
    if (requiereSegundoFactor) exigirCorreoDisponible();
    const desafioId = requiereSegundoFactor ? randomBytes(16).toString('hex') : null;
    const codigo = requiereSegundoFactor ? CodigoVerificacion.segundoFactor() : null;
    await db.transaction(async (client) => {
      const [actual] = await db.query(
        'UPDATE "Usuario" SET "intentosFallidos"=0, "bloqueadoHasta"=NULL WHERE id=$1 AND "passwordHash"=$2 AND rol=$3 AND activo=$4 AND ("bloqueadoHasta" IS NULL OR "bloqueadoHasta"<=$5) RETURNING id',
        [user.id, user.passwordHash, user.rol, true, now()], client,
      );
      if (!actual) fail('No se pudo iniciar sesión. Intenta de nuevo más tarde.', 401);
      if (requiereSegundoFactor) {
        const vence = new Date(Date.now() + CODIGO_2FA_MS).toISOString();
        await db.query('DELETE FROM "DosFactor" WHERE "usuarioId"=$1 OR expira<$2', [user.id, now()], client);
        await db.query(
          'INSERT INTO "DosFactor" (id,"usuarioId",codigo,expira) VALUES ($1,$2,$3,$4)',
          [digest(desafioId), user.id, digest(codigo), vence],
          client,
        );
        await guardarCorreo({
          to: user.correo,
          subject: 'Tu código de acceso a SUMA',
          text: `Tu código de verificación es ${codigo}. Vence en 5 minutos y solo funciona una vez.`,
        }, { vence, vigencia: ['DOS_FACTOR', digest(desafioId)] }, client);
      }
    });
    if (!user.correoVerificado) {
      const token = await confirmacionCorreo.reanudar(user.id);
      if (token) return res.json({ requiereConfirmacion: true, token, destino: mask(user.correo) });
      fail('Vuelve a intentar iniciar sesión.', 409);
    }
    if (requiereSegundoFactor) {
      return res.json({
        requiere2fa: true,
        desafioId,
        destino: mask(user.correo),
        ...(devExpose() ? { devCodigo: codigo } : {}),
      });
    }
    res.json(await openSession(req, res, user));
  });
  route('post', '/auth/2fa', async (req, res) => {
    rate(req, '2fa', 20);
    const desafioId = text(req.body.desafioId, 64),
      codigo = text(req.body.codigo, 6);
    const [challenge] = await db.query('SELECT * FROM "DosFactor" WHERE id=$1 AND expira>$2', [
      digest(desafioId),
      now(),
    ]);
    if (!challenge) fail('El código venció. Vuelve a iniciar sesión para recibir uno nuevo.', 401);
    if (!/^\d{6}$/.test(codigo) || !new CodigoVerificacion(challenge.codigo, challenge.expira).esValido(codigo)) {
      await db.query('UPDATE "DosFactor" SET intentos=intentos+1 WHERE id=$1 AND intentos<$2', [challenge.id, MAX_INTENTOS]);
      fail('El código no es correcto. Revisa los 6 dígitos que enviamos a tu correo.', 401, {
        codigo: 'Escribe los 6 dígitos del correo, por ejemplo 482913.',
      });
    }
    const [user] = await db.transaction(async (client) => {
      // Bloquea primero al usuario, igual que login, cambio de rol y recuperación.
      const [usuario] = await db.query(
        'SELECT * FROM "Usuario" WHERE id=$1' + ' FOR UPDATE', [challenge.usuarioId], client,
      );
      if (!usuario?.activo || !(await cargarRol(usuario.rol, client))?.requiereSegundoFactor)
        fail('Vuelve a iniciar sesión.', 401);
      const [consumido] = await db.query(
        'DELETE FROM "DosFactor" WHERE id=$1 AND expira>$2 AND intentos<$3 RETURNING id',
        [challenge.id, now(), MAX_INTENTOS], client,
      );
      if (!consumido) fail('El código venció o ya se utilizó. Vuelve a iniciar sesión.', 401);
      return [usuario];
    });
    res.json(await openSession(req, res, user));
  });
  route('post', '/auth/logout', async (req, res) => {
    const user = await current(req);
    await db.query('DELETE FROM "Sesion" WHERE token=$1', [digest(readToken(req))]);
    await log(req, user, 'Cierre de sesión', 'Sesión cerrada por el usuario');
    res.clearCookie('suma_session', { path: '/' }).json({ ok: true });
  });
  route('get', '/auth/me', async (req, res) => {
    res.json(await perfil(await current(req)));
  });

  /* ---------- Configuración del perfil (Sprint 2): HU-055 (UR-06, RF-03) y HU-056 (UR-51, RF-46) ---------- */
  const perfilActualizado = async (id) => {
    const [fila] = await db.query('SELECT * FROM "Usuario" WHERE id=$1', [id]);
    return perfil(await conPermisos(fila));
  };
  const exigirClave = (usuario, clave) => {
    if (typeof clave !== 'string' || !verifyPassword(clave, usuario.passwordHash))
      fail('La contraseña no es correcta.', 400, { clave: 'Escribe tu contraseña actual.' });
  };
  /** HU-055 / RF-03-2: el usuario actualiza su nombre, celular o provincia; el celular no puede ser de otra cuenta. */
  route('patch', '/auth/perfil', async (req, res) => {
    const usuario = await current(req);
    const cambios = {};
    if (req.body.nombre !== undefined) cambios.nombre = nombreValido(req.body.nombre);
    if (req.body.celular !== undefined) cambios.celular = celularValido(req.body.celular);
    if (req.body.provincia !== undefined) cambios.provincia = provincia(req.body.provincia);
    if (!Object.keys(cambios).length) fail('No hay cambios para guardar.');
    await db.transaction(async (client) => {
      const campos = [], valores = [usuario.id];
      const poner = (columna, valor) => {
        valores.push(valor);
        campos.push(`"${columna}"=$${valores.length}`);
      };
      if (cambios.celular !== undefined) {
        const indice = celularIndice(cambios.celular);
        await db.query('SELECT pg_advisory_xact_lock(15274004, hashtext($1))', [indice ?? cambios.celular], client);
        const [duplicado] = await db.query(
          'SELECT id FROM "Usuario" WHERE COALESCE("celularIndice",celular)=$1 AND id<>$2',
          [indice ?? cambios.celular, usuario.id], client,
        );
        if (duplicado) fail('Ese celular ya está registrado.', 409, { celular: 'Escribe otro número.' });
        poner('celular', cifrar('celular', cambios.celular));
        poner('celularIndice', indice);
      }
      if (cambios.nombre !== undefined) poner('nombre', cambios.nombre);
      if (cambios.provincia !== undefined) poner('provincia', cambios.provincia);
      await db.query(`UPDATE "Usuario" SET ${campos.join(',')} WHERE id=$1`, valores, client);
      await log(req, usuario, 'Perfil actualizado', 'Datos cambiados: ' + Object.keys(cambios).join(', '), client, {
        objetivoId: usuario.id,
      });
    });
    res.json(await perfilActualizado(usuario.id));
  });
  /** HU-055 / RF-03-2: cambio de correo, confirmado con un código enviado al correo nuevo. */
  route('post', '/auth/perfil/correo', async (req, res) => {
    rate(req, 'cambio-correo', 10);
    const usuario = await current(req);
    exigirClave(usuario, req.body.clave);
    const correo = email(req.body.correo);
    if (correo === usuario.correo)
      fail('Ese ya es tu correo.', 400, { correo: 'Escribe un correo distinto al actual.' });
    exigirCorreoDisponible();
    const codigo = await db.transaction(async (client) => {
      const [duplicado] = await db.query(
        'SELECT id FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1', [claveCorreo(correo)], client,
      );
      if (duplicado) fail('Ese correo ya está registrado.', 409, { correo: 'Usa otro correo.' });
      const emitido = await confirmacionCorreo.iniciarCambio(usuario.id, cifrar('correo', correo), correoIndice(correo), client);
      await guardarCorreo({
        to: correo,
        subject: 'Confirma tu nuevo correo en SUMA',
        text: 'Tu código para cambiar el correo es ' + emitido.codigo + '. Vence en 10 minutos y es de un solo uso.',
      }, { vence: emitido.vence, vigencia: ['CAMBIO_CORREO', emitido.huella] }, client);
      return emitido;
    });
    res.json({ ok: true, destino: mask(correo), ...(devExpose() ? { devCodigo: codigo.codigo } : {}) });
  });
  route('post', '/auth/perfil/correo/confirmar', async (req, res) => {
    rate(req, 'confirmar-cambio-correo', 30);
    const usuario = await current(req);
    const cambio = await db.transaction(async (client) => {
      const nuevo = await confirmacionCorreo.confirmarCambio(usuario.id, req.body.codigo, client);
      if (!nuevo) return null;
      const [duplicado] = await db.queryRaw(
        'SELECT id FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1 AND id<>$2',
        [nuevo.correoIndice ?? nuevo.correo, usuario.id], client,
      );
      if (duplicado) fail('Ese correo ya está registrado.', 409, { correo: 'Usa otro correo.' });
      await db.query('UPDATE "Usuario" SET correo=$2,"correoIndice"=$3 WHERE id=$1',
        [usuario.id, nuevo.correo, nuevo.correoIndice], client);
      await log(req, usuario, 'Correo actualizado', 'Correo del perfil cambiado y confirmado', client, { objetivoId: usuario.id });
      await notify(usuario.id, 'Correo actualizado', 'Desde ahora inicias sesión con tu correo nuevo.', client);
      await guardarCorreo({
        to: usuario.correo,
        subject: 'Tu correo de SUMA cambió',
        text: 'El correo de tu cuenta SUMA se cambió. Si no fuiste tú, contacta a soporte de inmediato.',
      }, {}, client);
      return nuevo;
    });
    if (!cambio)
      fail('El código no es correcto, venció o agotó sus intentos. Solicita otro.', 400, {
        codigo: 'Verifica los seis dígitos o solicita un código nuevo.',
      });
    res.json(await perfilActualizado(usuario.id));
  });
  /** HU-055 / RF-03-2: cambio de contraseña; cierra las demás sesiones abiertas. */
  route('post', '/auth/perfil/clave', async (req, res) => {
    rate(req, 'cambio-clave', 10);
    const usuario = await current(req);
    exigirClave(usuario, req.body.actual);
    const nueva = password(req.body.nueva);
    if (nueva !== req.body.confirmacion)
      fail('Las contraseñas no coinciden.', 400, { confirmacion: 'Repite exactamente la contraseña nueva.' });
    if (verifyPassword(nueva, usuario.passwordHash))
      fail('La contraseña nueva es igual a la actual.', 400, { clave: 'Escribe una contraseña distinta a la actual.' });
    await db.transaction(async (client) => {
      await db.query('UPDATE "Usuario" SET "passwordHash"=$2 WHERE id=$1', [usuario.id, hashPassword(nueva)], client);
      await db.query('DELETE FROM "Sesion" WHERE "usuarioId"=$1 AND token<>$2', [usuario.id, digest(readToken(req))], client);
      await log(req, usuario, 'Contraseña cambiada', 'Desde el perfil; se cerraron las demás sesiones', client, { objetivoId: usuario.id });
      await guardarCorreo({
        to: usuario.correo,
        subject: 'Tu contraseña de SUMA cambió',
        text: 'La contraseña de tu cuenta SUMA se cambió. Si no fuiste tú, recupera tu acceso y contacta a soporte.',
      }, {}, client);
    });
    res.json({ ok: true });
  });
  /** HU-056 / RF-46-1: el usuario elige si su perfil es Público o Privado (Privado por defecto). */
  route('patch', '/auth/perfil/privacidad', async (req, res) => {
    const usuario = await current(req);
    if (typeof req.body.perfilPublico !== 'boolean')
      fail('Elige si tu perfil es Público o Privado.', 400, { perfilPublico: 'Elige Público o Privado.' });
    await db.query('UPDATE "Usuario" SET "perfilPublico"=$2 WHERE id=$1', [usuario.id, req.body.perfilPublico]);
    await log(req, usuario, 'Privacidad del perfil', 'Perfil ' + (req.body.perfilPublico ? 'Público' : 'Privado'), undefined, {
      objetivoId: usuario.id,
    });
    res.json(await perfilActualizado(usuario.id));
  });
  /** HU-056 / RF-46-2 y RF-46-3: lo único que otro usuario puede ver de un perfil Público. */
  route('get', '/perfiles/:id', async (req, res) => {
    await current(req);
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isSafeInteger(id) || id < 1) fail('Perfil no encontrado.', 404);
    const [fila] = await db.query('SELECT id,nombre,activo,"perfilPublico" FROM "Usuario" WHERE id=$1', [id]);
    res.json(PerfilPublico.desde(fila));
  });
  /** HU-055 / RF-03-3: baja lógica; conserva el historial de referidos y puntos y la bitácora. */
  route('post', '/auth/perfil/baja', async (req, res) => {
    rate(req, 'baja-cuenta', 5);
    const usuario = await current(req);
    if (usuario.esAdmin)
      fail('Una cuenta de administrador no se da de baja desde el perfil. Pide a otro administrador que la desactive.', 409);
    exigirClave(usuario, req.body.clave);
    const motivo = text(req.body.motivo, 200, 'motivo');
    await db.transaction(async (client) => {
      await db.query('UPDATE "Usuario" SET activo=FALSE,"bajaEn"=$2,"bajaMotivo"=$3 WHERE id=$1',
        [usuario.id, now(), motivo || null], client);
      await db.query('DELETE FROM "Sesion" WHERE "usuarioId"=$1', [usuario.id], client);
      await db.query('DELETE FROM "CambioCorreo" WHERE "usuarioId"=$1', [usuario.id], client);
      await log(req, usuario, 'Baja de cuenta', motivo ? 'Motivo: ' + motivo : 'Sin motivo', client, { objetivoId: usuario.id });
    });
    // RF-11-4: un referido cuya persona se da de baja queda Rechazado con causa.
    await despues(() => validacion.alCambiarUsuario(usuario.id));
    res.clearCookie('suma_session', { path: '/' }).json({ ok: true });
  });
  async function validarCuentaDisponible(numero, client) {
    const clave = cuentaIndice(numero) ?? numero;
    await db.query('SELECT pg_advisory_xact_lock(15274002, hashtext($1))', [clave], client);
    const [duplicada] = await db.query(
      'SELECT id FROM "Usuario" WHERE COALESCE("cuentaIndice",cuenta)=$1 AND "cuentaEstado" IN ($2,$3,$4)',
      [clave, 'PENDIENTE', 'APROBADA', 'APROBADO'], client,
    );
    if (duplicada) fail('La cuenta ya está vinculada a otro perfil.', 409, {
      cuenta: 'Ingresa otra cuenta o consulta con soporte.',
    });
  }

  route('get', '/auth/cuenta', async (req, res) => {
    const usuario = await current(req);
    if (!esParticipante(usuario.rolInfo)) fail('La vinculación es para socios y clientes.', 403);
    const cuenta = usuario.cuenta
      ? new CuentaCooperativa(usuario.cuenta, usuario.tipoCuenta, usuario.cuentaEstado)
      : null;
    if (!cuenta) return res.json(null);
    // RNF-16: distingue rechazo confirmado, requisito pendiente y falla técnica con reintento.
    const [ultima] = await db.query(
      'SELECT estado,"tipoCausa",causa,intentos,"ultimoIntento","siguienteReintento" FROM "ValidacionCuenta" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT 1',
      [usuario.id],
    );
    res.json({
      numero: req.query.mostrar === '1' ? cuenta.numeroCuenta : cuenta.numeroEnmascarado(),
      tipo: cuenta.tipoCuenta, estado: publicUser(usuario).cuentaEstado,
      causa: ultima?.causa ?? usuario.cuentaCausa ?? null,
      tipoCausa: ultima?.tipoCausa ?? null,
      ultimoIntento: ultima?.ultimoIntento ?? null,
      siguienteReintento: ultima?.siguienteReintento ?? null,
    });
  });
  // La cuenta se abre en persona: se consulta a la Cooperativa si la cédula ya tiene una cuenta activa.
  route('post', '/auth/cuenta/reconocer', async (req, res) => {
    rate(req, 'reconocer', 60);
    const usuario = await current(req);
    if (!esParticipante(usuario.rolInfo)) fail('La verificación de cuenta es para socios y clientes.', 403);
    let respuesta = null;
    if (!publicUser(usuario).cuentaVerificada && usuario.cedula) {
      respuesta = await baseClientes.buscar(usuario).catch(() => ({ disponible: false }));
      if (respuesta.disponible) await aplicarConsulta(usuario.id, respuesta);
    }
    const [actual] = await db.query('SELECT "cuentaEstado" FROM "Usuario" WHERE id=$1', [usuario.id]);
    const cuentaVerificada = CuentaCooperativa.estaAprobada(actual?.cuentaEstado);
    res.json({
      reconocida: cuentaVerificada && !publicUser(usuario).cuentaVerificada,
      cuentaVerificada,
      // No distingue «no existe» de «los datos no coinciden»: diría quién es socio de la Cooperativa.
      motivo: cuentaVerificada ? null : !usuario.cedula ? 'FALTA_CEDULA' : respuesta?.disponible ? 'SIN_CUENTA' : 'SIN_RESPUESTA',
      proximaVerificacion: validacion.turnos.proximo().toISOString(),
    });
  });
  /** Aplica una respuesta de la Cooperativa a la persona y a su invitación. */
  async function aplicarConsulta(usuarioId, consulta) {
    const ahora = new Date();
    await validacion.reconocer(usuarioId, ahora, consulta);
    const abiertos = await db.query(
      'SELECT id FROM "Referido" WHERE "usuarioId"=$1 AND "eliminadoEn" IS NULL AND estado = ANY($2)', [usuarioId, ESTADOS_ABIERTOS],
    );
    for (const { id } of abiertos) await validacion.reevaluarReferido(id, ahora, consulta);
  }
  /** Una cédula pertenece a un solo perfil de SUMA. */
  async function exigirCedulaLibre(cedula, usuarioId, client) {
    const clave = cedulaIndice(cedula) ?? cedula;
    await db.query('SELECT pg_advisory_xact_lock(15274005, hashtext($1))', [clave], client);
    const [otra] = await db.query(
      'SELECT id FROM "Usuario" WHERE COALESCE("cedulaIndice",cedula)=$1 AND id<>$2', [clave, usuarioId ?? 0], client,
    );
    if (otra) fail('Esa cédula ya está registrada en SUMA.', 409, { cedula: 'Revisa el número, recupera tu cuenta o escribe a soporte.' });
  }
  /** Registra o corrige la cédula. Con la cuenta ya verificada no se cambia. */
  route('put', '/auth/cedula', async (req, res) => {
    rate(req, 'cedula', 10);
    const usuario = await current(req);
    if (!esParticipante(usuario.rolInfo)) fail('La cédula se pide solo a socios y referidos.', 403);
    const cedula = cedulaDe(req.body.cedula);
    await db.transaction(async (client) => {
      await exigirCedulaLibre(cedula, usuario.id, client);
      const [cambiada] = await db.query(
        `UPDATE "Usuario" SET cedula=$2,"cedulaIndice"=$3
         WHERE id=$1 AND (cedula IS NULL OR COALESCE("cuentaEstado",'') NOT IN ('APROBADO','APROBADA')) RETURNING id`,
        [usuario.id, cifrar('cedula', cedula), cedulaIndice(cedula)], client,
      );
      if (!cambiada) fail('Tu cuenta ya está verificada: la cédula no se puede cambiar. Escribe a soporte.', 409);
      await log(req, usuario, 'Cédula registrada', usuario.cedula ? 'Cédula corregida' : 'Cédula añadida al perfil', client, { objetivoId: usuario.id });
    });
    await despues(() => validacion.alCambiarUsuario(usuario.id));
    res.json(await perfilActualizado(usuario.id));
  });
  /**
   * Vincula una cuenta de la Cooperativa al usuario y la valida al momento contra la fuente institucional.
   */
  async function vincularCuenta(usuario, cuenta, req) {
    await db.transaction(async (client) => {
      const [actual] = await db.query(
        'SELECT "cuentaEstado",rol,activo FROM "Usuario" WHERE id=$1 FOR UPDATE', [usuario.id], client,
      );
      if (!actual?.activo || !(await participa(actual.rol, client))) fail('No tienes permiso para vincular una cuenta.', 403);
      if (actual.cuentaEstado && !['RECHAZADA','RECHAZADO'].includes(actual.cuentaEstado))
        fail('Ya tienes una cuenta vinculada o en validación.', 409);
      await validarCuentaDisponible(cuenta.numeroCuenta, client);
      await db.query(
        'UPDATE "Usuario" SET cuenta=$2,"tipoCuenta"=$3,"cuentaIndice"=$4,"cuentaEstado"=$5,"cuentaSolicitadaEn"=$6,"cuentaRevisadaEn"=NULL,"cuentaCausa"=NULL WHERE id=$1',
        [usuario.id, cifrar('cuenta', cuenta.numeroCuenta), cuenta.tipoCuenta, cuentaIndice(cuenta.numeroCuenta), cuenta.estado, now()], client,
      );
      // RF-05-6: un nuevo intento conserva el historial de validaciones anteriores.
      const id = await validacion.solicitar(usuario.id, cuenta.tipoCuenta, client);
      const extra = { objetivoId: usuario.id, datos: { validacionId: id } };
      await log(req, usuario, 'Vinculación solicitada', 'Validación automática iniciada', client, extra);
      return id;
    });
    // RF-05 / RF-50: la validación automática responde en la misma petición cuando la fuente está disponible.
    const [solicitud] = await db.query('SELECT id FROM "ValidacionCuenta" WHERE "usuarioId"=$1 AND estado=$2', [usuario.id, 'PENDIENTE']);
    return solicitud ? await despues(() => validacion.validarCuenta(solicitud.id)) : null;
  }
  route('post', '/auth/cuenta', async (req, res) => {
    const usuario = await current(req);
    if (!esParticipante(usuario.rolInfo)) fail('La vinculación es para socios y clientes.', 403);
    const cuenta = new CuentaCooperativa(req.body.cuenta, req.body.tipoCuenta);
    const resultado = await vincularCuenta(usuario, cuenta, req);
    const estado = resultado?.estado ?? 'PENDIENTE';
    res.status(201).json({
      cuentaEstado: estado,
      cuentaVerificada: estado === 'APROBADO',
      causa: resultado?.causa ?? null,
      tipoCausa: resultado?.tipoCausa ?? null,
    });
  });
  const enviarConfirmacion = (correo, prueba, client) => guardarCorreo({
    to: correo,
    subject: 'Confirma tu correo en SUMA',
    text: 'Tu código de confirmación es ' + prueba.codigo + '. Vence en 10 minutos y es de un solo uso.',
  }, { vence: prueba.vence, vigencia: ['CONFIRMACION', prueba.huella] }, client);
  const exigirCorreoDisponible = () => {
    if (!correoTransaccional.disponible && !devExpose()) fail('El servicio de correo no está disponible en este momento.', 503);
  };

  /* ---------- Aviso de privacidad y términos (RF-47, RF-47-4) ---------- */
  /** Versión vigente: la publicada desde el panel o, antes de la primera publicación, la de la configuración. */
  async function avisoVigente(client) {
    const [fila] = await db.query(
      'SELECT version,terminos,privacidad FROM "AvisoPrivacidad" WHERE vigente', [], client,
    );
    return fila ? new AvisoPrivacidad(fila.version, fila.terminos, fila.privacidad) : AvisoPrivacidad.vigente();
  }
  /** La primera aceptación deja fijada como vigente la versión de la configuración. */
  const fijarAvisoInicial = (aviso, client) => db.query(
    'INSERT INTO "AvisoPrivacidad" (version,terminos,privacidad,vigente,"publicadoEn") VALUES ($1,$2,$3,TRUE,$4) ON CONFLICT DO NOTHING',
    [aviso.version, aviso.terminos, aviso.privacidad, now()], client,
  );
  const compararVersion = (a, b) => {
    const x = a.split('.').map(Number), y = b.split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++)
      if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
    return 0;
  };
  route('get', '/auth/aviso-privacidad', async (_, res) => {
    res.json(await avisoVigente());
  });
  route('get', '/auth/provincias', async (_, res) => {
    res.json(PROVINCIAS);
  });

  /* ---------- Formulario virtual de apertura (demostración): SUMA solo lo reenvía a la Cooperativa ---------- */
  route('get', '/apertura/opciones', async (_, res) => {
    res.json(await cooperativa.catalogo());
  });
  route('post', '/apertura/solicitudes', async (req, res) => {
    rate(req, 'apertura', 10);
    // Desde el panel de SUMA los datos que identifican a la persona son los de su propio perfil.
    if (req.body.desdeSuma === true) {
      const usuario = await current(req);
      if (!esParticipante(usuario.rolInfo)) fail('La apertura desde SUMA es para socios y referidos.', 403);
      if (publicUser(usuario).cuentaVerificada) fail('Tu cuenta de la Cooperativa ya está verificada.', 409);
      if (!usuario.cedula) fail('Primero registra tu cédula en Mi cuenta.', 409, { cedula: 'Regístrala en Mi cuenta.' });
      if (String(req.body.cedula ?? '').trim() !== usuario.cedula)
        fail('Usa la cédula de tu perfil de SUMA.', 400, { cedula: 'Debe ser la misma que registraste en SUMA.' });
      if (String(req.body.correo ?? '').trim().toLowerCase() !== usuario.correo)
        fail('Usa el correo de tu cuenta de SUMA.', 400, { correo: 'Debe ser el mismo correo con el que ingresas a SUMA.' });
    }
    const { desdeSuma: _desdeSuma, ...datos } = req.body;
    res.status(201).json(await cooperativa.solicitarCuenta(datos));
  });
  route('get', '/apertura/solicitudes/:id', async (req, res) => {
    res.json(await cooperativa.consultarSolicitud(req.params.id));
  });

  /* ---------- Verificación con la Cooperativa: estado y ejecución a pedido (administración) ---------- */
  let verificacionManual = null;
  route('get', '/cooperativa/verificaciones', async (req, res) => {
    await admin(req, 'usuarios');
    res.json({
      conectada: await cooperativa.disponible(),
      horas: validacion.turnos.horas,
      proxima: validacion.turnos.proximo().toISOString(),
      ultimas: await db.query(
        'SELECT id,origen,fecha,completa,consultadas,"nuevosSocios" FROM "VerificacionCooperativa" ORDER BY id DESC LIMIT 5',
      ),
    });
  });
  route('post', '/cooperativa/verificaciones', async (req, res) => {
    rate(req, 'verificar-cooperativa', 30);
    const usuario = await admin(req, 'usuarios');
    // Dos pedidos a la vez comparten la misma ejecución.
    verificacionManual ??= validacion.verificarConCooperativa('MANUAL').finally(() => (verificacionManual = null));
    const resultado = await verificacionManual;
    await log(req, usuario, 'Verificación con la Cooperativa', resultado.completa ? 'Completa' : 'Sin respuesta completa', undefined, {
      datos: { consultadas: resultado.consultadas, nuevosSocios: resultado.nuevosSocios },
    });
    res.json(resultado);
  });
  route('post', '/auth/confirmar-correo', async (req, res) => {
    rate(req, 'confirmar-correo', 30);
    const usuarioId = await confirmacionCorreo.confirmar(req.body.token, req.body.codigo);
    if (!usuarioId)
      fail('El código no es correcto, venció o agotó sus intentos. Solicita otro.', 400, {
        codigo: 'Verifica los seis dígitos o solicita un código nuevo.',
      });
    // RF-11-4 / RF-50: con el correo confirmado se valida la cuenta y se reevalúa su referido.
    await despues(() => validacion.alCambiarUsuario(usuarioId));
    res.json({ ok: true });
  });
  route('post', '/auth/reenviar-confirmacion', async (req, res) => {
    rate(req, 'reenviar-confirmacion', 15);
    exigirCorreoDisponible();
    const prueba = await confirmacionCorreo.reenviar(req.body.token, enviarConfirmacion);
    res.json({ ok: true, ...(devExpose() ? { devCodigo: prueba.codigo } : {}) });
  });

  route('post', '/auth/register', async (req, res) => {
    rate(req, 'register', 12);
    const [setting] = await db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', [
      'registroAbierto',
    ]);
    if (setting?.valor !== 'true') fail('El registro está cerrado. Contacta a la cooperativa.', 403);
    const p = person(req.body),
      cedula = cedulaDe(req.body.cedula),
      provinciaUsuario = provincia(req.body.provincia),
      clave = password(req.body.clave);
    if (clave !== req.body.confirmacionClave)
      fail('Las contraseñas no coinciden.', 400, { confirmacionClave: 'Repite exactamente la contraseña.' });
    const aviso = await avisoVigente();
    const aceptacion = new AceptacionTerminos(aviso, req.body.aceptaTerminos, req.body.versionAviso, now());
    exigirCorreoDisponible();
    const codigo = req.body.codigoReferido
      ? new CodigoReferido(text(req.body.codigoReferido, 8, 'codigoReferido').toUpperCase())
      : null;
    // Quien llega con un código es referido: no tiene cuenta en la Cooperativa, así que no se le pide.
    const cuenta = req.body.cuenta && !codigo
      ? new CuentaCooperativa(req.body.cuenta, req.body.tipoCuenta)
      : null;
    if (codigo)
      await exigirNoCliente({ ...p, cedula }, 'codigoReferido',
        'Ya tienes una cuenta en la Cooperativa. Quita el código para registrarte como socio.');
    const prueba = await db.transaction(async (client) => {
      let socio;
      if (codigo) {
        [socio] = await db.query(
          'SELECT id,correo,"cuentaEstado" FROM "Usuario" WHERE "codigoReferido"=$1 AND activo=$2 AND rol IN (' + ROLES_PARTICIPANTES + ') FOR UPDATE',
          [codigo.codigo, true], client,
        );
        if (!CuentaCooperativa.estaAprobada(socio?.cuentaEstado) || socio.correo === p.correo)
          fail('El código no pertenece a un socio con una cuenta aprobada.', 400, {
            codigoReferido: 'Revisa el código o continúa sin él.',
          });
      }
      if (cuenta) await validarCuentaDisponible(cuenta.numeroCuenta, client);
      let validacionId = null;
      const indice = celularIndice(p.celular);
      await db.query('SELECT pg_advisory_xact_lock(15274004, hashtext($1))', [indice ?? p.celular], client);
      const [duplicado] = await db.query(
        'SELECT id FROM "Usuario" WHERE COALESCE("celularIndice",celular)=$1', [indice ?? p.celular], client,
      );
      if (duplicado) fail('Ese celular ya está registrado.', 409, { celular: 'Escribe otro número o recupera tu cuenta.' });
      await exigirCedulaLibre(cedula, null, client);
      // RF-47-4: si el administrador publicó otra versión mientras la persona se registraba, debe aceptarla.
      await db.query('LOCK TABLE "AvisoPrivacidad" IN SHARE ROW EXCLUSIVE MODE', [], client);
      const vigente = await avisoVigente(client);
      if (vigente.version !== aviso.version || vigente.terminos !== aviso.terminos || vigente.privacidad !== aviso.privacidad)
        fail('Se publicó una nueva versión de los términos. Ábrela y acéptala para continuar.', 409, {
          aceptaTerminos: 'Vuelve a abrir los textos vigentes y marca la casilla.',
        });
      await fijarAvisoInicial(aviso, client);
      const [user] = await db.query(
        'INSERT INTO "Usuario" (nombre,correo,celular,"passwordHash",cuenta,"tipoCuenta","cuentaEstado","correoIndice","cuentaIndice","cuentaSolicitadaEn","celularIndice","correoVerificado",provincia,cedula,"cedulaIndice") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING *',
        [
          p.nombre,
          cifrar('correo', p.correo),
          cifrar('celular', p.celular),
          hashPassword(clave),
          cifrar('cuenta', cuenta?.numeroCuenta ?? null),
          cuenta?.tipoCuenta ?? null,
          cuenta?.estado ?? null,
          correoIndice(p.correo),
          cuentaIndice(cuenta?.numeroCuenta),
          cuenta ? now() : null,
          indice,
          false,
          provinciaUsuario,
          cifrar('cedula', cedula),
          cedulaIndice(cedula),
        ],
        client,
      );
      await db.query('INSERT INTO "AceptacionTerminos" ("usuarioId",version,fecha) VALUES ($1,$2,$3)',
        [user.id, aceptacion.version, aceptacion.fecha], client);
      if (cuenta) validacionId = await validacion.solicitar(user.id, cuenta.tipoCuenta, client);
      if (socio) {
        const [previo] = await db.query(
          'SELECT id,"socioId",estado FROM "Referido" WHERE COALESCE("correoIndice",correo)=$1 AND "eliminadoEn" IS NULL FOR UPDATE',
          [claveCorreo(p.correo)], client,
        );
        if (previo && (previo.socioId !== socio.id || previo.estado !== ESTADOS_REFERIDO.INICIAL))
          fail('Ya existe un referido activo con ese correo.', 409, { codigoReferido: 'Contacta a soporte para revisar la asociación.' });
        const [ref] = previo
          ? await db.query('UPDATE "Referido" SET "usuarioId"=$2,nombre=$3,celular=$4,provincia=$5 WHERE id=$1 RETURNING id', [
              previo.id, user.id, p.nombre, cifrar('celular', p.celular), provinciaUsuario,
            ], client)
          : await db.query(
              'INSERT INTO "Referido" (nombre,correo,celular,"socioId","creadoEn","usuarioId","correoIndice",provincia) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
              [p.nombre, cifrar('correo', p.correo), cifrar('celular', p.celular), socio.id, now(), user.id, correoIndice(p.correo), provinciaUsuario], client,
            );
        await log(req, user, 'Referido asociado por código', 'Registro mediante invitación', client, { objetivoId: ref.id, datos: { socioId: socio.id } });
        await notify(socio.id, 'Nuevo referido asociado', new Referido({ nombre: p.nombre }).nombreDePila + ' se registró con tu código.', client);
      }
      await log(req, user, 'Registro', 'Nuevo socio registrado', client, { objetivoId: user.id });
      await notify(
        user.id,
        'Bienvenido a SUMA',
        cuenta
          ? 'Validaremos tu cuenta de la Cooperativa automáticamente cuando confirmes tu correo.'
          : 'Para invitar necesitas una cuenta de ahorro. Se abre en persona, en cualquier agencia de la Cooperativa: da el mismo correo o celular que usas aquí y la reconoceremos por tu cédula.',
        client,
      );
      const emitida = await confirmacionCorreo.iniciar(user.id, client);
      await enviarConfirmacion(p.correo, emitida, client);
      return { ...emitida, usuarioId: user.id, validacionId, referido: !!socio };
    });
    // Registra la causa inicial (correo sin confirmar) y el estado del referido asociado.
    // El referido recibe el enlace de apertura al pasar a En revisión de cuenta.
    await despues(() => validacion.alCambiarUsuario(prueba.usuarioId));
    // Sin código y sin cuenta: también recibe el enlace, salvo que ya sea cliente.
    if (!cuenta && !prueba.referido)
      await despues(async () => {
        const consulta = await baseClientes.buscar({ ...p, cedula });
        if (consulta.disponible && !consulta.cliente) await enviarEnlaceApertura({ persona: { nombre: p.nombre, correo: p.correo } });
      });
    res.status(201).json({
      ok: true, requiereConfirmacion: true, token: prueba.token, destino: mask(p.correo),
      ...(devExpose() ? { devCodigo: prueba.codigo } : {}),
    });
  });
  const resetUrl = (token) =>
    `${process.env.FRONTEND_URL || 'http://localhost:4200'}/recuperar-contrasena?token=${token}`;
  /** Crea el enlace de un solo uso y guarda, en la misma transacción, el correo que lo entrega. */
  async function createResetLink(userId, ms, client, mensaje) {
    const token = CodigoVerificacion.token();
    const vence = new Date(Date.now() + ms).toISOString();
    await db.query('SELECT id FROM "Usuario" WHERE id=$1' + ' FOR UPDATE', [userId], client);
    await db.query('DELETE FROM "Recuperacion" WHERE "usuarioId"=$1', [userId], client);
    await db.query('INSERT INTO "Recuperacion" (token,"usuarioId",expira) VALUES ($1,$2,$3)', [
      digest(token), userId, vence,
    ], client);
    await guardarCorreo(mensaje(resetUrl(token)), { vence, vigencia: ['RECUPERACION', digest(token)] }, client);
    return resetUrl(token);
  }
  route('post', '/auth/forgot', async (req, res) => {
    rate(req, 'forgot', 5);
    const correo = email(req.body.correo);
    const [user] = await db.query('SELECT * FROM "Usuario" WHERE COALESCE("correoIndice",correo)=$1', [claveCorreo(correo)]);
    const result = {
      message: 'Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.',
    };
    if (user?.activo && (correoTransaccional.disponible || devExpose())) {
      const url = await db.transaction((client) => createResetLink(user.id, RECUPERACION_MS, client, (enlace) => ({
        to: correo,
        subject: 'Recupera tu acceso a SUMA',
        text: `Crea una nueva contraseña: ${enlace}\nEl enlace vence en 30 minutos. Si no lo solicitaste, ignora este mensaje.`,
      })));
      if (devExpose()) result.devResetUrl = url;
      await log(req, user, 'Recuperación solicitada', 'Se generó un enlace temporal');
    }
    res.json(result);
  });
  route('post', '/auth/reset', async (req, res) => {
    rate(req, 'reset', 10);
    const clave = password(req.body.clave),
      token = text(req.body.token, 64);
    await db.transaction(async (client) => {
      const [pendiente] = await db.query('SELECT "usuarioId" FROM "Recuperacion" WHERE token=$1 AND expira>$2', [digest(token), now()], client);
      if (!pendiente) fail('El enlace venció o ya se utilizó. Solicita uno nuevo.');
      await db.query('SELECT id FROM "Usuario" WHERE id=$1' + ' FOR UPDATE', [pendiente.usuarioId], client);
      const [reset] = await db.query(
        'DELETE FROM "Recuperacion" WHERE token=$1 AND expira>$2 RETURNING "usuarioId"',
        [digest(token), now()],
        client,
      );
      if (!reset) fail('El enlace venció o ya se utilizó. Solicita uno nuevo.');
      await db.query(
        'UPDATE "Usuario" SET "passwordHash"=$2, "intentosFallidos"=0, "bloqueadoHasta"=NULL WHERE id=$1',
        [reset.usuarioId, hashPassword(clave)],
        client,
      );
      await db.query('DELETE FROM "Sesion" WHERE "usuarioId"=$1', [reset.usuarioId], client);
      await db.query('DELETE FROM "DosFactor" WHERE "usuarioId"=$1', [reset.usuarioId], client);
      const [user] = await db.query('SELECT * FROM "Usuario" WHERE id=$1', [reset.usuarioId], client);
      await log(req, user, 'Contraseña actualizada', 'Se cerraron todas las sesiones anteriores', client);
    });
    res.json({ message: 'Contraseña actualizada. Ya puedes iniciar sesión.' });
  });

  /* ---------- Resumen del socio y tablero del administrador ---------- */
  const setting = async (clave) =>
    (await db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', [clave]))[0]?.valor;
  route('get', '/overview', async (req, res) => {
    const user = await current(req, 'panel');
    const own = !user.esAdmin;
    const referrals = await db.query(
      `SELECT estado,"creadoEn" FROM "Referido" WHERE "eliminadoEn" IS NULL ${own ? 'AND "socioId"=$1' : ''}`,
      own ? [user.id] : [],
    );
    const states = Object.fromEntries(
      STATES.map((state) => [state, referrals.filter((x) => x.estado === state).length]),
    );
    const [puntos] = await db.query(
      'SELECT COALESCE(SUM(cantidad),0) AS total FROM "MovimientoPuntos"' + (own ? ' WHERE "usuarioId"=$1' : ''),
      own ? [user.id] : [],
    );
    res.json({
      referidos: referrals.length,
      mes: referrals.filter((x) => String(x.creadoEn).startsWith(now().slice(0, 7))).length,
      estados: states,
      puntos: Number(puntos.total),
      bienvenida: await setting('mensajeBienvenida'),
      demo: process.env.SEED_DEMO === 'true' && process.env.NODE_ENV !== 'production',
    });
  });
  const reportes = crearReportes({ db, now });
  async function indicadores() {
    const refs = await db.query('SELECT estado FROM "Referido" WHERE "eliminadoEn" IS NULL');
    const aprobados = refs.filter((x) => x.estado === ESTADOS_REFERIDO.EXITOSO).length;
    const inicioMes = `${now().slice(0, 7)}-01T00:00:00.000Z`;
    // RF-45-1 y Acta: usuario activo = realizó al menos 1 actividad en el mes. Entrar o
    // salir de la plataforma no cuenta como actividad.
    const [activos] = await db.query(
      'SELECT COUNT(DISTINCT a."usuarioId") AS total FROM "Actividad" a WHERE a.accion NOT IN ($1,$2) AND a.fecha>=$3 AND a."usuarioId" IN (SELECT id FROM "Usuario" WHERE rol IN (' + ROLES_PARTICIPANTES + '))',
      ['Inicio de sesión', 'Cierre de sesión', inicioMes],
    );
    const [socios] = await db.query(
      'SELECT COUNT(*) AS registrados, COUNT(*) FILTER (WHERE activo=$1 AND rol IN (' + ROLES_PARTICIPANTES + ')) AS total FROM "Usuario"',
      [true],
    );
    // Sin revisión humana: se vigilan las validaciones en reintento técnico (RF-50-2).
    const [tecnicas] = await db.query(
      `SELECT (SELECT COUNT(*) FROM "ValidacionCuenta" WHERE estado='PENDIENTE' AND "tipoCausa"='TECNICA')
        + (SELECT COUNT(*) FROM "Referido" WHERE "eliminadoEn" IS NULL AND estado IN ('INICIAL','EN_REVISION') AND "tipoCausa"='TECNICA') AS total`,
    );
    const puntos = await reportes.puntos();
    return {
      generadoEn: now(),
      usuariosRegistrados: Number(socios.registrados),
      sociosActivos: Number(socios.total),
      incidenciasTecnicas: Number(tecnicas.total),
      estados: Object.fromEntries(
        STATES.map((s) => [s, refs.filter((x) => x.estado === s).length]),
      ),
      indicadores: [
        { id: 'referidos', etiqueta: 'Referidos registrados', valor: refs.length, unidad: '' },
        {
          id: 'aprobados',
          etiqueta: '% de referidos exitosos',
          valor: refs.length ? Math.round((aprobados / refs.length) * 1000) / 10 : 0,
          unidad: '%',
        },
        {
          id: 'activos',
          etiqueta: 'Usuarios activos en el mes',
          valor: Number(activos.total),
          unidad: '',
        },
        {
          id: 'otorgados',
          etiqueta: 'Puntos otorgados',
          valor: puntos.otorgados,
          unidad: 'pts',
        },
        { id: 'canjeados', etiqueta: 'Puntos canjeados', valor: puntos.canjeados, unidad: 'pts' },
        { id: 'talleres', etiqueta: 'Inscripciones a talleres', valor: puntos.inscripciones, unidad: '' },
      ],
      costoPorCaptacion: await reportes.costoPorCaptacion(puntos.porReferidos, aprobados),
      participacion: await reportes.participacion(),
      portada: await reportes.portada(ROLES_PARTICIPANTES),
    };
  }
  route('get', '/indicadores', async (req, res) => {
    await admin(req, 'panel');
    res.json(await indicadores());
  });
  /** RF-45-4: los mismos datos del tablero, en CSV. */
  route('get', '/indicadores/exportar', async (req, res) => {
    const user = await admin(req, 'panel');
    const t = await indicadores();
    const filas = [
      ['Indicador', 'Valor', 'Unidad'],
      ...t.indicadores.map((i) => [i.etiqueta, i.valor, i.unidad]),
      ['Costo por captación', t.costoPorCaptacion.toFixed(2), 'USD'],
      [],
      ['Tipo', 'Nombre', 'Participantes', 'Completaron', '% que completó'],
      ...t.participacion.map((p) => [p.tipo, p.nombre, p.participantes, p.completaron, p.porcentaje]),
    ];
    await log(req, user, 'Exportación de indicadores', 'CSV');
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="indicadores-suma-' + now().slice(0, 10) + '.csv"');
    res.send('\ufeff' + filas.map((f) => f.map(csv).join(',')).join('\r\n'));
  });
  route('get', '/gestion/portada', async (req, res) => {
    const user = await current(req, 'publicaciones');
    if (user.rolInfo?.interfaz !== 'ADMINISTRACION') fail('Esta sección es para el equipo que administra el contenido.', 403);
    res.json(await reportes.portadaGestor());
  });

  /* ---------- Referidos (RF-11-3 a RF-11-6) ---------- */
  function referralFilters(req, user, soloPendientes = false) {
    const where = ['r."eliminadoEn" IS NULL'],
      values = [];
    const add = (sql, value) => {
      values.push(value);
      where.push(sql.replace('?', `$${values.length}`));
    };
    if (!user.esAdmin) add('r."socioId"=?', user.id);
    const q = req.query;
    if (soloPendientes) add('r.estado = ANY(?)', ESTADOS_ABIERTOS);
    else if (q.estado) {
      if (!STATES.includes(q.estado)) fail('Estado no válido.');
      add('r.estado=?', q.estado);
    }
    const desde = fecha(q.desde, 'desde'),
      hasta = fecha(q.hasta, 'hasta');
    if (desde && hasta && desde > hasta) fail('La fecha inicial debe ser anterior o igual a la final.', 400, { hasta: 'Selecciona una fecha igual o posterior al inicio.' });
    if (desde) add('r."creadoEn">=?', inicioDelDia(desde));
    if (hasta) add('r."creadoEn"<=?', finDelDia(hasta));
    if (user.esAdmin) {
      if (q.campania) add('r.campania=?', text(q.campania, 100, 'campania'));
      if (q.provincia) add('r.provincia=?', text(q.provincia, 100, 'provincia'));
    }
    const buscar = text(q.buscar, 100, 'buscar').toLowerCase();
    if (buscar) {
      if (user.esAdmin) {
        values.push('%' + buscar + '%');
        const n = '$' + values.length;
        values.push(claveCorreo(buscar));
        const correo = '$' + values.length;
        where.push('(LOWER(r.nombre) LIKE ' + n + ' OR COALESCE(r."correoIndice",r.correo)=' + correo + ' OR LOWER(u.nombre) LIKE ' + n + ')');
      } else {
        // RF-39-1: el socio solo busca por el nombre de pila de sus referidos.
        add("LOWER(SPLIT_PART(TRIM(r.nombre), ' ', 1)) LIKE ?", '%' + buscar + '%');
      }
    }
    return { sql: where.join(' AND '), values };
  }
  /** RF-11-3: estado, etapas del seguimiento, causa y último intento. */
  const shapeReferral = (r) => new Referido(r).consultaAdmin();
  route('get', '/referidos', async (req, res) => {
    const user = await current(req, 'referidos');
    const { sql, values } = referralFilters(req, user);
    const porPagina = user.esAdmin ? POR_PAGINA_REFERIDOS : POR_PAGINA_SOCIO;
    const actual = pagina(req.query.pagina);
    const from = 'FROM "Referido" r JOIN "Usuario" u ON u.id=r."socioId"';
    const [{ total }] = await db.query(`SELECT COUNT(*) AS total ${from} WHERE ${sql}`, values);
    const rows = await db.query(
      `SELECT r.*,u.nombre AS socio ${from} WHERE ${sql} ORDER BY r.id DESC LIMIT ${porPagina} OFFSET ${(actual - 1) * porPagina}`,
      values,
    );
    const scope = user.esAdmin ? '' : 'AND "socioId"=$1';
    const counts = await db.query(
      `SELECT estado, COUNT(*) AS total FROM "Referido" WHERE "eliminadoEn" IS NULL ${scope} GROUP BY estado`,
      user.esAdmin ? [] : [user.id],
    );
    let filtros;
    if (user.esAdmin) {
      const opciones = await db.query('SELECT DISTINCT campania, provincia FROM "Referido" WHERE "eliminadoEn" IS NULL');
      const valores = (campo) => [...new Set(opciones.map((r) => r[campo]).filter(Boolean))].sort();
      filtros = { campanias: valores('campania'), provincias: valores('provincia') };
    }
    res.json({
      items: rows.map((r) => user.esAdmin ? shapeReferral(r) : new Referido(r).consultaSocio()),
      total: Number(total),
      pagina: actual,
      porPagina,
      filtros,
      porEstado: Object.fromEntries(
        STATES.map((s) => [s, Number(counts.find((c) => c.estado === s)?.total || 0)]),
      ),
    });
  });
  route('get', '/referidos/exportar', async (req, res) => {
    const user = await admin(req, 'referidos');
    const { sql, values } = referralFilters(req, { esAdmin: true }, true);
    const rows = await db.query(
      'SELECT r.nombre,r.correo,r.celular,u.nombre AS socio,r."creadoEn" FROM "Referido" r JOIN "Usuario" u ON u.id=r."socioId" WHERE ' + sql + ' ORDER BY r.id DESC',
      values,
    );
    const lineas = [
      ['Nombre', 'Correo', 'Celular', 'Socio referidor', 'Fecha de registro'],
      ...rows.map((r) => [r.nombre, r.correo, r.celular, r.socio, r.creadoEn]),
    ];
    // HU-024: la descarga de datos personales queda en la bitácora; el contacto no decide el estado.
    await log(req, user, 'Exportación de referidos pendientes', rows.length + ' registros para contacto comercial', undefined, {
      datos: { registros: rows.length },
    });
    res.attachment('SUMA-referidos.csv').type('text/csv').send('\uFEFF' + lineas.map((fila) => fila.map(csv).join(',')).join('\r\n'));
  });
  async function generarCodigo(usuario, client) {
    if (usuario.codigoReferido) return usuario.codigoReferido;
    await db.query('SELECT pg_advisory_xact_lock(15274005)', [], client);
    for (let intento = 0; intento < 5; intento++) {
      const codigo = CodigoReferido.generar().codigo;
      const [actual] = await db.query(
        'UPDATE "Usuario" SET "codigoReferido"=$2 WHERE id=$1 AND NOT EXISTS (SELECT 1 FROM "Usuario" WHERE "codigoReferido"=$2) RETURNING "codigoReferido"',
        [usuario.id, codigo], client,
      );
      if (actual) return actual.codigoReferido;
    }
    fail('No se pudo generar el enlace. Inténtalo de nuevo.', 503);
  }

  route('post', '/referidos/mi-codigo', async (req, res) => {
    const user = await current(req, 'referidos');
    const codigo = await db.transaction(async (client) => {
      const [actual] = await db.query(
        'SELECT id,rol,activo,"cuentaEstado","codigoReferido" FROM "Usuario" WHERE id=$1 FOR UPDATE',
        [user.id], client,
      );
      if (!actual?.activo || !(await participa(actual.rol, client)) || !CuentaCooperativa.estaAprobada(actual.cuentaEstado))
        fail('Necesitas una cuenta de la Cooperativa aprobada para generar tu enlace.', 403);
      return generarCodigo(actual, client);
    });
    const enlace = new CodigoReferido(codigo).enlace(process.env.FRONTEND_URL || 'http://localhost:4200');
    res.json({ codigo, enlace, qr: await QRCode.toDataURL(enlace, { width: 256 }) });
  });
  route('post', '/referidos', async (req, res) => {
    const user = await current(req, 'referidos'),
      p = person(req.body),
      provinciaReferido = provincia(req.body.provincia, { opcional: true });
    // El socio invita con su enlace o QR y la persona se registra sola; cargar datos a mano es solo de administración.
    if (!user.esAdmin)
      fail('Invita con tu enlace o tu código QR: la persona se registra por sí misma en SUMA.', 403);
    // Administración puede registrar el referido a nombre de un socio con cuenta aprobada.
    let socioId = user.id;
    if (req.body.socioId != null) {
      const [dueno] = await db.query('SELECT id,activo,"cuentaEstado" FROM "Usuario" WHERE id=$1', [Number(req.body.socioId) || 0]);
      if (!dueno?.activo || !CuentaCooperativa.estaAprobada(dueno.cuentaEstado))
        fail('El socio referidor debe tener una cuenta aprobada.', 409, { socioId: 'Selecciona un socio con cuenta verificada.' });
      socioId = dueno.id;
    }
    if (p.correo === user.correo) fail('Usa los datos de otra persona. No puedes referirte a ti mismo.', 400, {
      correo: 'Escribe el correo de la persona que quieres referir.',
    });
    if (req.body.consentimiento !== true)
      fail('Confirma que tienes autorización para compartir estos datos.', 400, {
        consentimiento: 'Marca la casilla para confirmar que la persona te autorizó.',
      });
    // Nueva lógica: solo se refiere a quien NO es cliente de la Cooperativa (consulta por correo: el socio no conoce su cédula).
    await exigirNoCliente({ correo: p.correo }, 'correo', 'Este correo ya es de un cliente de la Cooperativa. Refiere a otra persona.');
    const row = await db.transaction(async (client) => {
      const [ref] = await db.query(
        'INSERT INTO "Referido" (nombre,correo,celular,"socioId","creadoEn",notas,"correoIndice",provincia) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
        [p.nombre, cifrar('correo', p.correo), cifrar('celular', p.celular), socioId, now(), text(req.body.notas, 500, 'notas'), correoIndice(p.correo), provinciaReferido],
        client,
      );
      await log(req, user, 'Referido registrado', `Referido #${ref.id}: ${p.nombre}`, client, {
        objetivoId: ref.id,
      });
      await notify(socioId, 'Referido registrado', new Referido(ref).nombreDePila + ' se añadió a tus referidos.', client);
      return ref;
    });
    // Si la persona ya tiene cuenta en SUMA, recibe el enlace de apertura y pasa a En revisión.
    await despues(() => validacion.reevaluarReferido(row.id));
    const [actual] = await db.query('SELECT * FROM "Referido" WHERE id=$1', [row.id]);
    res.status(201).json(user.esAdmin ? shapeReferral(actual) : new Referido(actual).consultaSocio());
  });
  async function findReferral(id, user, client) {
    const numero = Number(id);
    if (!Number.isSafeInteger(numero) || numero < 1) fail('No se encontró el referido.', 404);
    const [ref] = await db.query(
      'SELECT * FROM "Referido" WHERE id=$1 AND "eliminadoEn" IS NULL' + ' FOR UPDATE',
      [numero],
      client,
    );
    if (!ref || (!user.esAdmin && ref.socioId !== user.id))
      fail('No se encontró el referido.', 404);
    return ref;
  }
  route('patch', '/referidos/:id', async (req, res) => {
    const user = await current(req, 'referidos');
    if (!user.esAdmin) fail('Solo administración corrige los datos de un referido.', 403);
    await db.transaction(async (client) => {
      const ref = await findReferral(req.params.id, user, client);
      if (ref.estado !== ESTADOS_REFERIDO.INICIAL)
        fail('Solo se editan referidos en estado Inicial. El estado lo decide la validación automática.', 403);
      if (ref.usuarioId) fail('Los datos de esta persona están vinculados a su cuenta.', 409);
      const p = person(req.body);
      await exigirNoCliente({ correo: p.correo }, 'correo', 'Este correo ya es de un cliente de la Cooperativa. Refiere a otra persona.');
      const provinciaReferido = provincia(req.body.provincia, { opcional: true }) ?? ref.provincia ?? null;
      await db.query(
        'UPDATE "Referido" SET nombre=$2,correo=$3,celular=$4,notas=$5,"correoIndice"=$6,provincia=$7 WHERE id=$1',
        [ref.id, p.nombre, cifrar('correo', p.correo), cifrar('celular', p.celular), text(req.body.notas, 500, 'notas'), correoIndice(p.correo), provinciaReferido],
        client,
      );
      await log(req, user, 'Referido actualizado', `Referido #${ref.id}: ${p.nombre}`, client, {
        objetivoId: ref.id,
      });
    });
    // RF-11: corregir la asociación inicia una nueva validación automática.
    await despues(() => validacion.reevaluarReferido(Number(req.params.id)));
    res.json({ ok: true });
  });
  // RF-11-4 / RNF-12: nadie dictamina a mano, ni siquiera administración; el sistema decide.
  route('patch', '/referidos/:id/dictamen', async (req) => {
    await current(req, 'referidos');
    fail('El estado del referido lo decide la validación automática. Administración solo consulta.', 403);
  });
  // RF-11-6: baja lógica que conserva el historial.
  route('patch', '/referidos/:id/baja', async (req, res) => {
    const user = await current(req, 'referidos');
    // El socio no borra referidos: si la persona no abre su cuenta en el plazo, queda Rechazada sola.
    if (!user.esAdmin) fail('Solo administración da de baja un referido.', 403);
    const motivo = text(req.body.motivo, 300, 'motivo');
    if (motivo.length < 5)
      fail('Indica el motivo de la baja.', 400, {
        motivo: 'Escribe al menos 5 caracteres, por ejemplo: Datos duplicados.',
      });
    await db.transaction(async (client) => {
      const ref = await findReferral(req.params.id, user, client);
      if (!user.esAdmin && !Referido.abierto(ref.estado))
        fail('Solo puedes dar de baja referidos que siguen en curso.', 403);
      await db.query(
        'UPDATE "Referido" SET "eliminadoEn"=$2,"eliminadoPor"=$3,"motivoBaja"=$4 WHERE id=$1',
        [ref.id, now(), user.id, motivo],
        client,
      );
      await log(req, user, 'Referido dado de baja', `Referido #${ref.id}: ${ref.nombre}`, client, {
        objetivoId: ref.id,
        datos: { motivo },
      });
    });
    res.json({ ok: true });
  });
  // RF-11-5: asociación manual de un usuario registrado sin código (máx. 30 días).
  const limiteAsociacion = () => new Date(Date.now() - ASOCIACION_DIAS * 86400000);
  route('get', '/referidos/asociables', async (req, res) => {
    await admin(req, 'referidos');
    const users = await db.query(
      'SELECT u.* FROM "Usuario" u WHERE u.rol IN (' + ROLES_PARTICIPANTES + ') AND u.activo=$1 AND u."creadoEn">=$2 AND NOT EXISTS (SELECT 1 FROM "Referido" r WHERE r."usuarioId"=u.id OR (COALESCE(r."correoIndice",r.correo)=COALESCE(u."correoIndice",u.correo) AND r."eliminadoEn" IS NULL)) ORDER BY u.id DESC',
      [true, limiteAsociacion()],
    );
    const socios = await db.query(
      'SELECT id,nombre,correo FROM "Usuario" WHERE rol IN (' + ROLES_PARTICIPANTES + ') AND activo=$1 AND "cuentaEstado" IN ($2,$3) ORDER BY nombre',
      [true, 'APROBADA', 'APROBADO'],
    );
    res.json({
      usuarios: users.filter((u) => toDate(u.creadoEn) >= limiteAsociacion()).map(publicUser),
      socios,
    });
  });
  route('post', '/referidos/asociar', async (req, res) => {
    const user = await admin(req, 'referidos');
    const usuarioId = Number(req.body.usuarioId),
      socioId = Number(req.body.socioId);
    if (![usuarioId, socioId].every((id) => Number.isSafeInteger(id) && id > 0) || usuarioId === socioId)
      fail('Elige un usuario y un socio referidor distintos.', 400, {
        socioId: 'El socio referidor debe ser otra persona.',
      });
    const row = await db.transaction(async (client) => {
      const [target] = await db.query(
        'SELECT * FROM "Usuario" WHERE id=$1 AND rol IN (' + ROLES_PARTICIPANTES + ') AND activo=$2 FOR UPDATE',
        [usuarioId, true], client,
      );
      const [socio] = await db.query(
        'SELECT * FROM "Usuario" WHERE id=$1 AND rol IN (' + ROLES_PARTICIPANTES + ') AND activo=$2',
        [socioId, true],
        client,
      );
      if (!target || !socio) fail('No se encontró el usuario o el socio.', 404);
      if (!CuentaCooperativa.estaAprobada(socio.cuentaEstado))
        fail('El socio referidor debe tener una cuenta aprobada.', 409, { socioId: 'Selecciona un socio con cuenta verificada.' });
      if (toDate(target.creadoEn) < limiteAsociacion())
        fail('Solo se puede asociar dentro de los 30 días siguientes al registro.', 409);
      const [existente] = await db.query(
        'SELECT id FROM "Referido" WHERE "usuarioId"=$1 OR (COALESCE("correoIndice",correo)=$2 AND "eliminadoEn" IS NULL)',
        [target.id, claveCorreo(target.correo)], client,
      );
      if (existente) fail('Este usuario ya tiene un referido asociado.', 409);
      await exigirNoCliente(target, 'usuarioId', 'Esta persona ya es cliente de la Cooperativa; no se puede referir.');
      const [ref] = await db.query(
        'INSERT INTO "Referido" (nombre,correo,celular,"socioId","creadoEn",notas,"usuarioId","correoIndice",provincia) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
        [
          target.nombre,
          cifrar('correo', target.correo),
          cifrar('celular', target.celular || ''),
          socio.id,
          now(),
          'Asociación manual por administración',
          target.id,
          correoIndice(target.correo),
          target.provincia ?? null,
        ],
        client,
      );
      await log(req, user, 'Asociación manual', `${target.nombre} → ${socio.nombre}`, client, {
        objetivoId: ref.id,
        datos: { usuarioId: target.id, socioId: socio.id },
      });
      await notify(socio.id, 'Nuevo referido asociado', new Referido(ref).nombreDePila + ' se asoció a tus referidos.', client);
      return ref;
    });
    // Asociar no equivale a aprobar: se aplican las mismas reglas automáticas.
    await despues(() => validacion.reevaluarReferido(row.id));
    const [actual] = await db.query('SELECT * FROM "Referido" WHERE id=$1', [row.id]);
    res.status(201).json(shapeReferral(actual));
  });

  // Se registra después de /referidos/asociables para no capturar esa ruta.
  /** HU-011: el socio abre los datos que él mismo cargó de un referido Pendiente sin cuenta, para corregirlos. */
  /**
   * La persona referida consulta en qué etapa va su invitación (Inicial → En revisión → Exitoso).
   * Responde null si la cuenta no llegó por una invitación.
   */
  route('get', '/mi-invitacion', async (req, res) => {
    const user = await current(req);
    const [ref] = await db.query(
      `SELECT r.*, s.nombre AS "nombreSocio" FROM "Referido" r JOIN "Usuario" s ON s.id=r."socioId"
        WHERE r."usuarioId"=$1 AND r."eliminadoEn" IS NULL ORDER BY r."creadoEn" DESC LIMIT 1`,
      [user.id],
    );
    if (ref) return res.json(new Referido(ref).consultaInvitado(ref.nombreSocio));
    // Quien se registró sin invitación y aún no tiene cuenta de ahorro ve el mismo camino, sin socio.
    if (!esParticipante(user.rolInfo) || publicUser(user).cuentaVerificada) return res.json(null);
    const etapa = (clave, titulo, estado, fecha = null) => ({ clave, titulo, estado, fecha });
    res.json({
      socio: null,
      estado: 'EN_REVISION',
      causa: null,
      progreso: [
        etapa('INICIAL', 'Registro en SUMA', 'HECHA', user.creadoEn ?? null),
        etapa('EN_REVISION', 'Apertura de cuenta', 'EN_CURSO'),
        etapa('EXITOSO', 'Cuenta verificada', 'PENDIENTE'),
      ],
    });
  });

  route('get', '/referidos/:id', async (req, res) => {
    const user = await current(req, 'referidos');
    if (!user.esAdmin) fail('Solo administración consulta los datos completos de un referido.', 403);
    const ref = await db.transaction((client) => findReferral(req.params.id, user, client));
    res.json({
      id: ref.id, nombre: ref.nombre, correo: ref.correo, celular: ref.celular,
      notas: ref.notas ?? '', provincia: ref.provincia ?? null, estado: ref.estado,
    });
  });

  /**
   * HU-019 / RF-11-5: quien ya tenía cuenta abre un enlace de invitación e inicia sesión.
   * Se asocia al socio con las mismas reglas de la asociación manual (cuenta de 30 días o menos y
   * sin referidor previo). Asociar no equivale a aprobar: el estado lo decide la validación automática.
   */
  route('post', '/referidos/aceptar-invitacion', async (req, res) => {
    rate(req, 'aceptar-invitacion', 10);
    const user = await current(req);
    const codigo = new CodigoReferido(text(req.body.codigoReferido, 8, 'codigoReferido').toUpperCase());
    if (!esParticipante(user.rolInfo))
      fail('Las invitaciones son para socios y clientes.', 403, { codigoReferido: 'Tu tipo de cuenta no participa en referidos.' });
    const ref = await db.transaction(async (client) => {
      const [persona] = await db.query('SELECT * FROM "Usuario" WHERE id=$1 FOR UPDATE', [user.id], client);
      const [socio] = await db.query(
        'SELECT id,nombre,correo,"cuentaEstado" FROM "Usuario" WHERE "codigoReferido"=$1 AND activo=$2 AND rol IN (' + ROLES_PARTICIPANTES + ')',
        [codigo.codigo, true], client,
      );
      if (!socio || !CuentaCooperativa.estaAprobada(socio.cuentaEstado))
        fail('El código no pertenece a un socio con una cuenta aprobada.', 400, { codigoReferido: 'Revisa el enlace que recibiste.' });
      if (socio.id === persona.id) fail('No puedes usar tu propio enlace de invitación.', 409, { codigoReferido: 'Comparte tu enlace con otra persona.' });
      const [existente] = await db.query(
        'SELECT id,"socioId" FROM "Referido" WHERE "usuarioId"=$1 OR (COALESCE("correoIndice",correo)=$2 AND "eliminadoEn" IS NULL)',
        [persona.id, claveCorreo(persona.correo)], client,
      );
      if (existente)
        fail(existente.socioId === socio.id ? 'Ya eres referido de este socio.' : 'Tu cuenta ya está asociada a otro socio referidor.', 409, {
          codigoReferido: 'Solo se puede tener un socio referidor.',
        });
      await exigirNoCliente(persona, 'codigoReferido', 'Tu correo ya tiene una cuenta en la Cooperativa; las invitaciones son para personas nuevas.');
      if (toDate(persona.creadoEn) < limiteAsociacion())
        fail('Las invitaciones solo se asocian a cuentas creadas en los últimos ' + ASOCIACION_DIAS + ' días.', 409, {
          codigoReferido: 'Tu cuenta tiene más de ' + ASOCIACION_DIAS + ' días; las invitaciones son para personas nuevas.',
        });
      const [nuevo] = await db.query(
        'INSERT INTO "Referido" (nombre,correo,celular,"socioId","creadoEn",notas,"usuarioId","correoIndice",provincia) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
        [
          persona.nombre, cifrar('correo', persona.correo), cifrar('celular', persona.celular || ''), socio.id, now(),
          'Asociado por enlace al iniciar sesión', persona.id, correoIndice(persona.correo), persona.provincia ?? null,
        ],
        client,
      );
      await log(req, user, 'Referido asociado por enlace', 'Cuenta existente asociada al iniciar sesión con invitación', client, {
        objetivoId: nuevo.id, datos: { socioId: socio.id },
      });
      await notify(socio.id, 'Nuevo referido asociado', new Referido(nuevo).nombreDePila + ' aceptó tu invitación.', client);
      return { id: nuevo.id, socio: new Referido(socio).nombreDePila };
    });
    await despues(() => validacion.reevaluarReferido(ref.id));
    const [actual] = await db.query('SELECT estado,causa FROM "Referido" WHERE id=$1', [ref.id]);
    res.status(201).json({ asociado: true, socio: ref.socio, estado: actual.estado, causa: actual.causa });
  });

  /* ---------- Usuarios y roles (RF-08) ---------- */
  route('get', '/usuarios', async (req, res) => {
    await admin(req, 'usuarios');
    const buscar = text(req.query.buscar, 100, 'buscar').toLowerCase();
    const values = buscar ? ['%' + buscar + '%', claveCorreo(buscar)] : [];
    const where = buscar ? 'WHERE LOWER(nombre) LIKE $1 OR COALESCE("correoIndice",correo)=$2' : '';
    const porPagina = POR_PAGINA_REFERIDOS,
      actual = pagina(req.query.pagina);
    const [{ total }] = await db.query(`SELECT COUNT(*) AS total FROM "Usuario" ${where}`, values);
    const rows = await db.query(
      `SELECT * FROM "Usuario" ${where} ORDER BY id LIMIT ${porPagina} OFFSET ${(actual - 1) * porPagina}`,
      values,
    );
    // La lista muestra lo mismo que ve la persona: sin cuenta reconocida no figura como socio.
    const roles = new Map();
    for (const clave of new Set(rows.map((r) => r.rol))) roles.set(clave, await cargarRol(clave));
    const items = rows.map(publicUser).map((u) => ({ ...u, rolNombre: nombreVisible(roles.get(u.rol), u) }));
    res.json({ items, total: Number(total), pagina: actual, porPagina });
  });
  // RF-08-2: solo el administrador crea cuentas de Gestor de contenidos o Administrador.
  /**
   * RF-05-3 / HU-016: seguimiento de validaciones Pendientes, de la más antigua a la más reciente,
   * 20 por página, con causa, último intento y siguiente reintento. Sin acciones de aprobación.
   */
  route('get', '/usuarios/cuentas-pendientes', async (req, res) => {
    await admin(req, 'usuarios');
    const actual = pagina(req.query.pagina);
    const where = 'WHERE v.estado=$1 AND u.activo=$2';
    const args = ['PENDIENTE', true];
    const [{ total }] = await db.query(
      'SELECT COUNT(*) AS total FROM "ValidacionCuenta" v JOIN "Usuario" u ON u.id=v."usuarioId" ' + where, args,
    );
    const filas = await db.query(
      'SELECT u.id,u.nombre,u.cuenta,v."tipoCuenta",v."creadoEn",v."tipoCausa",v.causa,v.intentos,v."ultimoIntento",v."siguienteReintento" ' +
      'FROM "ValidacionCuenta" v JOIN "Usuario" u ON u.id=v."usuarioId" ' + where +
      ' ORDER BY v."creadoEn",v.id LIMIT 20 OFFSET ' + (actual - 1) * 20, args,
    );
    const [carga] = await db.query('SELECT referencia,"fechaCorte","cargadoEn",registros FROM "CargaInstitucional" ORDER BY id DESC LIMIT 1');
    res.json({
      total: Number(total), pagina: actual, porPagina: 20,
      fuente: carga ?? null,
      items: filas.map((fila) => ({
        id: fila.id, nombre: fila.nombre, tipo: fila.tipoCuenta,
        numero: new CuentaCooperativa(fila.cuenta, fila.tipoCuenta).numeroEnmascarado(),
        fecha: fila.creadoEn, tipoCausa: fila.tipoCausa, causa: fila.causa, intentos: fila.intentos,
        ultimoIntento: fila.ultimoIntento, siguienteReintento: fila.siguienteReintento,
      })),
    });
  });
  // RF-05-4 / RNF-12: el resultado lo guarda solo el servicio automático; la administración no decide.
  route('patch', '/usuarios/:id/cuenta', async (req) => {
    await current(req, 'usuarios');
    fail('El resultado de la cuenta vinculada lo decide la validación automática. Administración solo consulta.', 403);
  });
  route('post', '/usuarios', async (req, res) => {
    const user = await admin(req, 'usuarios');
    exigirCorreoDisponible();
    const nombre = text(req.body.nombre, 100, 'nombre'),
      correo = email(req.body.correo),
      rol = text(req.body.rol, 30, 'rol');
    // RF-01-1: la misma regla del registro (3 a 100 caracteres, nombre y apellido).
    if (nombre.length < 3 || nombre.split(/\s+/).length < 2)
      fail('Ingresa nombres y apellidos.', 400, {
        nombre: 'Escribe al menos un nombre y un apellido.',
      });
    const nuevoRol = await cargarRol(rol);
    if (!nuevoRol) fail('Rol no válido.', 400, { rol: 'Elige uno de los roles existentes.' });
    const { created, url } = await db.transaction(async (client) => {
      const [nuevo] = await db.query(
        'INSERT INTO "Usuario" (nombre,correo,rol,"correoIndice") VALUES ($1,$2,$3,$4) RETURNING *',
        [nombre, cifrar('correo', correo), nuevoRol.clave, correoIndice(correo)],
        client,
      );
      await log(req, user, 'Cuenta creada', `${nombre}: ${rol}`, client, {
        objetivoId: nuevo.id,
        datos: { rolNuevo: rol },
      });
      const enlace = await createResetLink(nuevo.id, ACTIVACION_MS, client, (destino) => ({
        to: correo,
        subject: 'Activa tu cuenta en SUMA',
        text: `Se creó tu cuenta de ${nuevoRol.nombre.toLowerCase()}. Define tu contraseña: ${destino}\nEl enlace vence en 24 horas.`,
      }));
      return { created: nuevo, url: enlace };
    });
    res.status(201).json({ ...publicUser(created), ...(devExpose() ? { devResetUrl: url } : {}) });
  });
  route('patch', '/usuarios/:id', async (req, res) => {
    const user = await admin(req, 'usuarios'),
      id = Number(req.params.id),
      { rol, activo } = req.body;
    if (!Number.isSafeInteger(id) || id < 1) fail('Usuario no encontrado.', 404);
    const nuevoRol = typeof rol === 'string' ? await cargarRol(rol) : null;
    if (!nuevoRol || typeof activo !== 'boolean') fail('Rol o estado no válido.');
    if (id === user.id && (!nuevoRol.alcanceGlobal || !activo))
      fail('No puedes quitar tu propio acceso de administrador.');
    await db.transaction(async (client) => {
      const [target] = await db.query('SELECT * FROM "Usuario" WHERE id=$1' + ' FOR UPDATE', [id], client);
      if (!target) fail('Usuario no encontrado.', 404);
      const rolAnterior = target.rol;
      // Siempre debe quedar al menos un administrador activo que pueda gestionar permisos.
      if ((await cargarRol(rolAnterior, client))?.alcanceGlobal && (!nuevoRol.alcanceGlobal || !activo)) {
        const [otros] = await db.query(
          'SELECT COUNT(*) AS total FROM "Usuario" u JOIN "Rol" r ON r.clave=u.rol WHERE u.activo=$1 AND r."alcanceGlobal"=$2 AND u.id<>$3',
          [true, true, id], client,
        );
        if (Number(otros.total) < 1) fail('Debe quedar al menos un administrador activo.', 409);
      }
      nuevoRol.asignarA(target);
      await db.query('UPDATE "Usuario" SET rol=$2,activo=$3 WHERE id=$1', [id, target.rol, activo], client);
      await db.query('DELETE FROM "DosFactor" WHERE "usuarioId"=$1', [id], client);
      await db.query('DELETE FROM "Sesion" WHERE "usuarioId"=$1', [id], client);
      // RF-08-5: ID del autor (usuarioId), ID del usuario (objetivoId) y nuevo rol.
      await log(
        req,
        user,
        rolAnterior !== rol ? 'Rol actualizado' : 'Usuario actualizado',
        `${target.nombre}: ${rol}, ${activo ? 'activo' : 'inactivo'}`,
        client,
        { objetivoId: id, datos: { rolAnterior, rolNuevo: rol, activo } },
      );
    });
    if (!activo) await despues(() => validacion.alCambiarUsuario(id));
    res.json({ ok: true });
  });
  /* ---------- Roles y permisos (HU-001): CRUD sobre las tablas Rol y RolPermiso ---------- */
  const describirRol = (rol, modulos, usuarios = 0) => ({
    rol: rol.clave,
    nombre: rol.nombre,
    descripcion: rol.descripcion,
    sistema: rol.sistema,
    requiereSegundoFactor: rol.requiereSegundoFactor,
    alcanceGlobal: rol.alcanceGlobal,
    interfaz: rol.interfaz,
    modulos,
    disponibles: rol.disponibles,
    obligatorios: rol.obligatorios,
    usuarios,
  });
  route('get', '/modulos', async (req, res) => {
    await admin(req, 'roles');
    res.json(await listarModulos());
  });
  route('get', '/roles', async (req, res) => {
    await admin(req, 'roles');
    const catalogo = await listarModulos();
    const filas = await db.query('SELECT * FROM "Rol" ORDER BY sistema DESC, "creadoEn", clave');
    const permisos = await db.query('SELECT * FROM "RolPermiso"');
    const conteos = await db.query('SELECT rol, COUNT(*) AS total FROM "Usuario" GROUP BY rol');
    res.json(
      await Promise.all(
        filas.map(async (fila) => {
          const rol = await cargarRol(fila.clave, undefined, catalogo);
          return describirRol(
            rol,
            JSON.parse(permisos.find((x) => x.rol === rol.clave)?.modulos || '[]'),
            Number(conteos.find((x) => x.rol === rol.clave)?.total || 0),
          );
        }),
      ),
    );
  });
  // Lista corta para los formularios de Usuarios (no exige el módulo Roles).
  route('get', '/roles/opciones', async (req, res) => {
    await admin(req, 'usuarios');
    const filas = await db.query('SELECT * FROM "Rol" ORDER BY sistema DESC, "creadoEn", clave');
    res.json(
      filas.map((f) => {
        const r = new Rol(f);
        return { rol: r.clave, nombre: r.nombre, descripcion: r.descripcion, alcanceGlobal: r.alcanceGlobal, interfaz: r.interfaz };
      }),
    );
  });
  route('post', '/roles', async (req, res) => {
    const user = await admin(req, 'roles');
    const catalogo = await listarModulos();
    const clave = text(req.body.clave, 30, 'clave').toUpperCase();
    const rol = Rol.crear(
      {
        clave,
        nombre: text(req.body.nombre, 60, 'nombre'),
        descripcion: text(req.body.descripcion, 200, 'descripcion'),
        interfaz: req.body.interfaz,
        requiereSegundoFactor: req.body.requiereSegundoFactor,
      },
      catalogo,
    );
    const modulos = rol.validarPermisos(req.body.modulos ?? rol.obligatorios, catalogo);
    await db.transaction(async (client) => {
      const [existe] = await db.query('SELECT clave FROM "Rol" WHERE clave=$1', [rol.clave], client);
      if (existe) fail('Ya existe un rol con esa clave.', 409, { clave: 'Elige otra clave para el rol.' });
      await db.query(
        'INSERT INTO "Rol" (clave,nombre,descripcion,sistema,"requiereSegundoFactor","alcanceGlobal",interfaz,disponibles,obligatorios,"creadoEn") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
        [rol.clave, rol.nombre, rol.descripcion, false, rol.requiereSegundoFactor, false, rol.interfaz,
          JSON.stringify(rol.disponibles), JSON.stringify(rol.obligatorios), now()],
        client,
      );
      await db.query('INSERT INTO "RolPermiso" (rol,modulos) VALUES ($1,$2)', [rol.clave, JSON.stringify(modulos)], client);
      await log(req, user, 'Rol creado', `Rol ${rol.clave}: ${rol.nombre}`, client, {
        datos: { rol: rol.clave, interfaz: rol.interfaz, nuevo: modulos },
      });
    });
    res.status(201).json(describirRol(rol, modulos));
  });
  route('put', '/roles/:rol', async (req, res) => {
    const user = await admin(req, 'roles');
    const clave = req.params.rol;
    const catalogo = await listarModulos();
    await db.transaction(async (client) => {
      const rol = await cargarRol(clave, client, catalogo);
      if (!rol) fail('Rol no encontrado.', 404);
      const modulos = rol.validarPermisos(req.body.modulos, catalogo);
      const antes = await permisosDe(clave, client);
      await db.query(
        'INSERT INTO "RolPermiso" (rol,modulos) VALUES ($1,$2) ON CONFLICT (rol) DO UPDATE SET modulos=$2',
        [clave, JSON.stringify(modulos)],
        client,
      );
      if (req.body.nombre !== undefined || req.body.descripcion !== undefined) {
        const nombre = req.body.nombre === undefined ? rol.nombre : text(req.body.nombre, 60, 'nombre');
        if (nombre.length < 3) fail('El nombre del rol no es válido.', 400, { nombre: 'Escribe entre 3 y 60 caracteres.' });
        await db.query('UPDATE "Rol" SET nombre=$2,descripcion=$3 WHERE clave=$1', [
          clave, nombre, req.body.descripcion === undefined ? rol.descripcion : text(req.body.descripcion, 200, 'descripcion'),
        ], client);
      }
      await log(req, user, 'Permisos actualizados', `Rol ${clave}: ${modulos.join(', ')}`, client, {
        datos: { rol: clave, anterior: antes, nuevo: modulos },
      });
    });
    res.json({ ok: true });
  });
  route('delete', '/roles/:rol', async (req, res) => {
    const user = await admin(req, 'roles');
    const clave = req.params.rol;
    await db.transaction(async (client) => {
      const rol = await cargarRol(clave, client);
      if (!rol) fail('Rol no encontrado.', 404);
      if (rol.sistema) fail('Los roles del sistema no se pueden eliminar.', 409);
      const [enUso] = await db.query('SELECT COUNT(*) AS total FROM "Usuario" WHERE rol=$1', [clave], client);
      if (Number(enUso.total) > 0) fail('Reasigna a las personas de este rol antes de eliminarlo.', 409);
      await db.query('DELETE FROM "RolPermiso" WHERE rol=$1', [clave], client);
      await db.query('DELETE FROM "Rol" WHERE clave=$1', [clave], client);
      await log(req, user, 'Rol eliminado', `Rol ${clave}: ${rol.nombre}`, client, { datos: { rol: clave } });
    });
    res.json({ ok: true });
  });

  /* ---------- Campañas de referidos (HU-025 a HU-027 · RF-13) ---------- */
  const leerCampania = async (id, client, bloquear = false) => {
    const numero = Number(id);
    if (!Number.isSafeInteger(numero) || numero < 1) fail('No se encontró la campaña.', 404);
    const [fila] = await db.query('SELECT * FROM "Campania" WHERE id=$1' + (bloquear ? ' FOR UPDATE' : ''), [numero], client);
    if (!fila) fail('No se encontró la campaña.', 404);
    return new Campania(fila);
  };
  /** RF-13-7: ninguna otra campaña Activa comparte provincia en fechas superpuestas. */
  async function exigirSinSuperposicion(campania, client) {
    await db.query('SELECT pg_advisory_xact_lock(15274006)', [], client);
    const activas = (await db.query('SELECT * FROM "Campania" WHERE estado=$1 AND id<>$2', ['ACTIVA', campania.id ?? 0], client))
      .map((f) => new Campania(f));
    const choque = activas.find((otra) => campania.superponeCon(otra));
    if (choque) {
      const comunes = campania.provincias.filter((p) => choque.provincias.includes(p));
      fail(`Se superpone con la campaña activa «${choque.titulo}» en ${comunes.join(', ')}.`, 409, {
        provincias: 'Quita esas provincias o cambia las fechas para no superponerse con otra campaña activa.',
      });
    }
  }
  const vistaCampania = (c) => ({ ...c });
  route('get', '/campanias', async (req, res) => {
    await admin(req, 'campanias');
    const actual = pagina(req.query.pagina);
    const estado = req.query.estado;
    if (estado && !Campania.ESTADOS.includes(estado)) fail('Estado no válido.');
    const where = estado ? 'WHERE estado=$1' : '';
    const valores = estado ? [estado] : [];
    const [{ total }] = await db.query(`SELECT COUNT(*) AS total FROM "Campania" ${where}`, valores);
    const filas = await db.query(
      `SELECT c.*, (SELECT COUNT(*) FROM "Referido" r WHERE r."campaniaId"=c.id AND r.estado='EXITOSO') AS aprobados
       FROM "Campania" c ${where} ORDER BY c.id DESC LIMIT ${POR_PAGINA_CAMPANIAS} OFFSET ${(actual - 1) * POR_PAGINA_CAMPANIAS}`,
      valores,
    );
    res.json({
      items: filas.map((f) => ({ ...vistaCampania(new Campania(f)), aprobados: Number(f.aprobados) })),
      total: Number(total), pagina: actual, porPagina: POR_PAGINA_CAMPANIAS,
    });
  });
  route('post', '/campanias', async (req, res) => {
    const user = await admin(req, 'campanias');
    const datos = Campania.validar(req.body, text);
    const creada = await db.transaction(async (client) => {
      // Se crea en Borrador; la superposición se valida al activarla (RF-13-7).
      const [fila] = await db.query(
        `INSERT INTO "Campania" (titulo,descripcion,inicio,fin,provincias,"puntosSocio","puntosReferido",estado,"creadoPor","creadoEn","actualizadoEn")
         VALUES ($1,$2,$3,$4,$5,$6,$7,'BORRADOR',$8,$9,$9) RETURNING *`,
        [datos.titulo, datos.descripcion, datos.inicio, datos.fin, JSON.stringify(datos.provincias),
          datos.puntosSocio, datos.puntosReferido, user.id, now()],
        client,
      );
      await log(req, user, 'Campaña creada', datos.titulo, client, { objetivoId: fila.id, datos: { nuevo: datos } });
      return new Campania(fila);
    });
    res.status(201).json(vistaCampania(creada));
  });
  route('put', '/campanias/:id', async (req, res) => {
    const user = await admin(req, 'campanias');
    const datos = Campania.validar(req.body, text);
    const actualizada = await db.transaction(async (client) => {
      const campania = await leerCampania(req.params.id, client, true);
      campania.exigirEditable();
      const anterior = { ...campania };
      Object.assign(campania, datos);
      if (campania.estado === 'ACTIVA') {
        if (campania.fin < hoyEcuador()) fail('La fecha de fin de una campaña activa no puede ser anterior a hoy.', 400, { fin: 'Elige hoy o una fecha posterior.' });
        await exigirSinSuperposicion(campania, client);
      }
      await db.query(
        `UPDATE "Campania" SET titulo=$2,descripcion=$3,inicio=$4,fin=$5,provincias=$6,"puntosSocio"=$7,"puntosReferido"=$8,"actualizadoEn"=$9 WHERE id=$1`,
        [campania.id, datos.titulo, datos.descripcion, datos.inicio, datos.fin, JSON.stringify(datos.provincias),
          datos.puntosSocio, datos.puntosReferido, now()],
        client,
      );
      await log(req, user, 'Campaña actualizada', datos.titulo, client, {
        objetivoId: campania.id,
        datos: { anterior: { ...anterior, estado: undefined }, nuevo: datos },
      });
      return campania;
    });
    res.json(vistaCampania(actualizada));
  });
  /** RF-13-5 / RF-37: cambio de estado; al activarse por primera vez avisa a las provincias de la campaña. */
  route('patch', '/campanias/:id/estado', async (req, res) => {
    const user = await admin(req, 'campanias');
    const nuevo = req.body.estado;
    const resultado = await db.transaction(async (client) => {
      const campania = await leerCampania(req.params.id, client, true);
      const anterior = campania.estado;
      const fecha = now();
      const { primeraActivacion } = campania.cambiarEstado(nuevo, fecha, hoyEcuador());
      if (nuevo === 'ACTIVA') await exigirSinSuperposicion(campania, client);
      await db.query(
        'UPDATE "Campania" SET estado=$2,"activadaEn"=$3,"finalizadaEn"=$4,"actualizadoEn"=$5 WHERE id=$1',
        [campania.id, campania.estado, campania.activadaEn, campania.finalizadaEn, fecha],
        client,
      );
      let avisados = 0;
      if (primeraActivacion) {
        const avisos = await db.query(
          `INSERT INTO "Notificacion" ("usuarioId",titulo,mensaje,fecha,clave)
           SELECT u.id, $1, $2, $3, 'campania:' || $4 || ':' || u.id FROM "Usuario" u
           WHERE u.activo AND u.provincia = ANY($5::text[]) AND u.rol IN (${ROLES_PARTICIPANTES})
           ON CONFLICT (clave) DO NOTHING RETURNING id`,
          [
            'Nueva campaña: ' + campania.titulo,
            `Hasta el ${campania.fin}, por cada referido aprobado ganas ${campania.puntosSocio} puntos y tu referido ${campania.puntosReferido}.`,
            fecha, String(campania.id), campania.provincias,
          ],
          client,
        );
        avisados = avisos.length;
      }
      await log(req, user, 'Estado de campaña', `${campania.titulo}: ${Campania.ETIQUETAS[anterior]} → ${Campania.ETIQUETAS[campania.estado]}`, client, {
        objetivoId: campania.id,
        datos: { anterior, nuevo: campania.estado, avisados },
      });
      return { campania, avisados };
    });
    res.json({ ...vistaCampania(resultado.campania), avisados: resultado.avisados });
  });
  /** RF-13-8 / HU-027: campañas activas y vigentes de la provincia del socio. */
  route('get', '/campanias/vigentes', async (req, res) => {
    const user = await current(req, 'referidos');
    if (!user.provincia) return res.json({ provincia: null, items: [] });
    const filas = await db.query(
      `SELECT * FROM "Campania" WHERE estado='ACTIVA' AND inicio<=$1 AND fin>=$1 AND provincias::jsonb ? $2 ORDER BY fin`,
      [hoyEcuador(), user.provincia],
    );
    res.json({ provincia: user.provincia, items: filas.map((f) => new Campania(f).vistaSocio()) });
  });
  /** RF-13-6: al pasar su fecha de fin, la campaña se finaliza sola y deja de bonificar. */
  async function finalizarCampaniasVencidas(ahora = new Date()) {
    const filas = await db.query(
      `UPDATE "Campania" SET estado='FINALIZADA',"finalizadaEn"=$2,"actualizadoEn"=$2
       WHERE estado IN ('ACTIVA','PAUSADA') AND fin<$1 RETURNING id,titulo`,
      [hoyEcuador(ahora), ahora.toISOString()],
    );
    for (const fila of filas)
      await auditar('Estado de campaña', fila.titulo + ': finalizada por fecha de fin', undefined, {
        objetivoId: fila.id, datos: { nuevo: 'FINALIZADA', origen: 'vigencia' },
      });
    return filas.length;
  }

  /* ---------- Configuración (RF-14) ---------- */
  route('get', '/configuracion', async (req, res) => {
    await admin(req, 'configuracion');
    res.json(
      Object.fromEntries(
        (await db.query('SELECT * FROM "Configuracion" WHERE clave NOT IN ($1,$2)', ['verificadorCifrado', 'demoInicializado'])).map((x) => [x.clave, x.valor]),
      ),
    );
  });
  route('put', '/configuracion', async (req, res) => {
    const user = await admin(req, 'configuracion');
    const values = {
      contacto: email(req.body.contacto, 'contacto'),
      registroAbierto: typeof req.body.registroAbierto === 'boolean'
        ? String(req.body.registroAbierto)
        : req.body.registroAbierto,
      mensajeBienvenida: text(req.body.mensajeBienvenida, TEXTO_MAX_CONFIG, 'mensajeBienvenida'),
      puntosReferido: new ParametroGlobal('puntosReferido').actualizar(req.body.puntosReferido),
    };
    if (Object.hasOwn(req.body, 'palabrasBloqueadas'))
      values.palabrasBloqueadas = FiltroContenido.terminosDe(
        text(req.body.palabrasBloqueadas, PALABRAS_BLOQUEADAS_MAX, 'palabrasBloqueadas'),
      ).join(', ');
    // HU-064 / HU-065: duración de la campaña de premios y umbral de atención preferente.
    if (Object.hasOwn(req.body, 'temporadaMeses'))
      values.temporadaMeses = String(TemporadaPuntos.validarMeses(req.body.temporadaMeses));
    if (Object.hasOwn(req.body, 'puntosAtencionPreferente')) {
      const umbral = Number(req.body.puntosAtencionPreferente);
      if (!Number.isInteger(umbral) || umbral < 0 || umbral > 100000)
        fail('El umbral de atención preferente va de 0 a 100 000 puntos.', 400, { puntosAtencionPreferente: 'Usa un entero de 0 a 100 000.' });
      values.puntosAtencionPreferente = String(umbral);
    }
    for (const clave of [...Object.keys(PUNTOS_POR_ACCION), 'valorPunto']) {
      if (Object.hasOwn(req.body, clave))
        values[clave] = new ParametroGlobal(clave).actualizar(req.body[clave]);
    }
    if (!['true', 'false'].includes(values.registroAbierto)) fail('Elige si el registro está abierto.');
    if (!values.mensajeBienvenida || values.mensajeBienvenida.length > TEXTO_MAX_CONFIG)
      fail(`El mensaje de bienvenida debe tener entre 1 y ${TEXTO_MAX_CONFIG} caracteres.`, 400, {
        mensajeBienvenida: `Escribe un saludo de máximo ${TEXTO_MAX_CONFIG} caracteres.`,
      });
    await db.transaction(async (client) => {
      const anteriores = Object.fromEntries(
        (await db.query('SELECT * FROM "Configuracion" ORDER BY clave' + ' FOR UPDATE', [], client)).map((x) => [x.clave, x.valor]),
      );
      for (const [parametro, nuevo] of Object.entries(values)) {
        if (anteriores[parametro] === nuevo) continue;
        await db.query('UPDATE "Configuracion" SET valor=$2 WHERE clave=$1', [parametro, nuevo], client);
        // RF-14-2: parámetro, valor anterior y valor nuevo.
        await log(req, user, 'Parámetro actualizado', parametro, client, {
          datos: { parametro, anterior: anteriores[parametro], nuevo },
        });
      }
    });
    res.json({ ok: true });
  });

  // RF-47-4: el administrador publica una nueva versión numerada; exactamente 1 queda vigente.
  route('get', '/configuracion/aviso', async (req, res) => {
    await admin(req, 'configuracion');
    let vigente = null;
    try {
      vigente = await avisoVigente();
    } catch {
      vigente = null; // Producción sin textos configurados: el administrador publica la primera versión.
    }
    const historial = await db.query(
      'SELECT version,vigente,"publicadoEn" FROM "AvisoPrivacidad" ORDER BY "publicadoEn" DESC NULLS LAST, version DESC',
    );
    const [aceptaciones] = await db.query('SELECT COUNT(*) AS total FROM "AceptacionTerminos"');
    res.json({ vigente, historial, aceptaciones: Number(aceptaciones.total) });
  });
  route('post', '/configuracion/aviso', async (req, res) => {
    const user = await admin(req, 'configuracion');
    const version = text(req.body.version, 20, 'version');
    if (!/^\d+(?:\.\d+)*$/.test(version))
      fail('La versión debe ser numérica, por ejemplo 1.0 o 1.1.', 400, { version: 'Escribe números separados por puntos, por ejemplo 1.1.' });
    const terminos = text(req.body.terminos, 20_000, 'terminos'),
      privacidad = text(req.body.privacidad, 20_000, 'privacidad');
    if (terminos.length < 20) fail('Escribe el texto completo de los términos.', 400, { terminos: 'Usa al menos 20 caracteres.' });
    if (privacidad.length < 20) fail('Escribe el texto completo del aviso de privacidad.', 400, { privacidad: 'Usa al menos 20 caracteres.' });
    await db.transaction(async (client) => {
      await db.query('LOCK TABLE "AvisoPrivacidad" IN SHARE ROW EXCLUSIVE MODE', [], client);
      const [actual] = await db.query('SELECT version FROM "AvisoPrivacidad" WHERE vigente', [], client);
      const [usada] = await db.query('SELECT version FROM "AvisoPrivacidad" WHERE version=$1', [version], client);
      if (usada || (actual && compararVersion(version, actual.version) <= 0))
        fail('La nueva versión debe ser mayor que la vigente' + (actual ? ' (' + actual.version + ').' : '.'), 409, {
          version: 'Usa un número mayor que la versión vigente.',
        });
      await db.query('UPDATE "AvisoPrivacidad" SET vigente=FALSE WHERE vigente', [], client);
      await db.query(
        'INSERT INTO "AvisoPrivacidad" (version,terminos,privacidad,vigente,"publicadoEn","publicadoPor") VALUES ($1,$2,$3,TRUE,$4,$5)',
        [version, terminos, privacidad, now(), user.id], client,
      );
      await log(req, user, 'Aviso de privacidad publicado', 'Versión ' + version, client, {
        datos: { anterior: actual?.version ?? null, nuevo: version },
      });
    });
    res.status(201).json({ version });
  });

  /* ---------- Bitácora (RF-42-2) ---------- */
  route('get', '/actividad', async (req, res) => {
    await admin(req, 'actividad');
    const where = [],
      values = [];
    const add = (sql, value) => {
      values.push(value);
      where.push(sql.replace('?', `$${values.length}`));
    };
    const desde = fecha(req.query.desde, 'desde'),
      hasta = fecha(req.query.hasta, 'hasta');
    if (desde && hasta && desde > hasta) fail('La fecha inicial debe ser anterior o igual a la final.', 400, { hasta: 'Selecciona una fecha igual o posterior al inicio.' });
    if (desde) add('fecha>=?', inicioDelDia(desde));
    if (hasta) add('fecha<=?', finDelDia(hasta));
    if (req.query.usuarioId === 'sistema') {
      where.push('"usuarioId" IS NULL AND actor=\'Sistema\'');
    } else if (req.query.usuarioId) {
      const id = Number(req.query.usuarioId);
      if (!Number.isSafeInteger(id) || id < 1) fail('Elige un usuario válido.', 400, { usuarioId: 'Selecciona un usuario de la lista.' });
      add('"usuarioId"=?', id);
    }
    if (req.query.accion) add('accion=?', text(req.query.accion, 100));
    const sql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const actual = pagina(req.query.pagina);
    const [{ total }] = await db.query(`SELECT COUNT(*) AS total FROM "Actividad" ${sql}`, values);
    const rows = await db.query(
      `SELECT * FROM "Actividad" ${sql} ORDER BY id DESC LIMIT ${POR_PAGINA_BITACORA} OFFSET ${(actual - 1) * POR_PAGINA_BITACORA}`,
      values,
    );
    res.json({
      items: rows.map((x) => ({ ...x, datos: x.datos ? JSON.parse(x.datos) : {} })),
      total: Number(total),
      pagina: actual,
      porPagina: POR_PAGINA_BITACORA,
    });
  });
  route('get', '/actividad/opciones', async (req, res) => {
    await admin(req, 'actividad');
    res.json({
      usuarios: await db.query('SELECT id,nombre FROM "Usuario" ORDER BY nombre'),
      // RF-42-1: las validaciones automáticas se filtran por origen Sistema.
      sistema: true,
      acciones: (await db.query('SELECT DISTINCT accion FROM "Actividad" ORDER BY accion')).map(
        (x) => x.accion,
      ),
    });
  });

  /* ---------- Saldo e historial de puntos (HU-028 · RF-12-3, RF-12-4) ---------- */
  route('get', '/puntos', async (req, res) => {
    const user = await current(req, 'puntos');
    const actual = pagina(req.query.pagina);
    // HU-064: el saldo canjeable es el de la campaña vigente; el acumulado es histórico.
    const temporada = await temporadas.vigente();
    const [saldo] = await db.query(
      'SELECT COALESCE(SUM(cantidad) FILTER (WHERE "temporadaId"=$2),0) AS disponible, COALESCE(SUM(cantidad) FILTER (WHERE cantidad>0),0) AS acumulado, COUNT(*) AS total FROM "MovimientoPuntos" WHERE "usuarioId"=$1',
      [user.id, temporada.id],
    );
    const items = await db.query(
      `SELECT clave,actividad,cantidad,fecha,detalle FROM "MovimientoPuntos" WHERE "usuarioId"=$1
       ORDER BY fecha DESC, clave DESC LIMIT ${POR_PAGINA_PUNTOS} OFFSET ${(actual - 1) * POR_PAGINA_PUNTOS}`,
      [user.id],
    );
    const [valor] = await db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['valorPunto']);
    res.json({
      ...new SaldoPuntos(saldo),
      valorPunto: valor?.valor ?? '0.00',
      items: items.map((m) => ({ ...m, detalle: m.detalle ?? ETIQUETAS_ACTIVIDAD[m.actividad] ?? m.actividad })),
      total: Number(saldo.total),
      pagina: actual,
      porPagina: POR_PAGINA_PUNTOS,
    });
  });

  /* ---------- Comunidad: moderación previa (RF-26-1, RF-27-1, RF-30, RNF-12) ---------- */
  /**
   * El servidor revisa el texto antes de publicarlo. Si incumple las normas responde 422 con un
   * mensaje general (sin revelar la regla ni la palabra) y deja constancia en la bitácora sin guardar el texto.
   * Las rutas que persistan publicaciones y comentarios (HU-047, HU-048) deben usar `moderar()`.
   */
  const moderar = async (req, user, tipo, texto) => {
    if (!Object.hasOwn(LIMITE_TEXTO, tipo)) fail('Indica si es una publicación o un comentario.');
    const limpio = text(texto, LIMITE_TEXTO[tipo], 'texto');
    if (!limpio) fail('Escribe algo antes de publicar.', 400, { texto: 'Escribe algo antes de publicar.' });
    const [parametro] = await db.query('SELECT valor FROM "Configuracion" WHERE clave=$1', ['palabrasBloqueadas']);
    const resultado = new FiltroContenido(FiltroContenido.terminosDe(parametro?.valor)).revisar(limpio);
    if (!resultado.permitido) {
      await log(req, user, 'Contenido bloqueado', tipo === 'comentario' ? 'Comentario' : 'Publicación', null, {
        datos: { tipo, motivo: resultado.motivo, caracteres: limpio.length },
      });
      fail(MENSAJE_BLOQUEO[tipo], 422, { texto: MENSAJE_BLOQUEO[tipo] });
    }
    return limpio;
  };
  route('post', '/comunidad/validar', async (req, res) => {
    const user = await current(req);
    const tipo = req.body.tipo === 'publicacion' ? 'publicacion' : req.body.tipo === 'comentario' ? 'comentario' : null;
    res.json({ permitido: true, texto: await moderar(req, user, tipo, req.body.texto) });
  });

  /* ---------- Notificaciones y ayuda ---------- */
  route('get', '/notificaciones', async (req, res) => {
    const user = await current(req, 'notificaciones', false);
    res.json(
      await db.query(
        'SELECT * FROM "Notificacion" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT 100',
        [user.id],
      ),
    );
  });
  route('get', '/notificaciones/bandeja', async (req, res) => {
    const user = await current(req, 'notificaciones', false);
    const actual = pagina(req.query.pagina);
    const [conteos] = await db.query(
      'SELECT COUNT(*) AS total, SUM(CASE WHEN leida=$2 THEN 1 ELSE 0 END) AS "sinLeer" FROM "Notificacion" WHERE "usuarioId"=$1', [user.id, false],
    );
    const items = await db.query(
      'SELECT id,titulo,mensaje,leida,fecha FROM "Notificacion" WHERE "usuarioId"=$1 ORDER BY id DESC LIMIT 20 OFFSET ' + (actual - 1) * 20, [user.id],
    );
    const { cuentaEstado, cuentaVerificada } = publicUser(user);
    res.json({ items, pagina: actual, porPagina: 20, total: Number(conteos.total), sinLeer: Number(conteos.sinLeer), cuentaEstado, cuentaVerificada });
  });
  /** RF-39: conexión abierta (SSE) que avisa cuando cambia la bandeja; tampoco renueva la sesión. */
  route('get', '/notificaciones/eventos', async (req, res) => {
    const user = await current(req, 'notificaciones', false);
    if (!(await avisosEnVivo.abrir(user.id, digest(readToken(req)), res)))
      fail('Tienes SUMA abierta en demasiadas pestañas.', 429);
  });
  route('patch', '/notificaciones/:id/leer', async (req, res) => {
    const user = await current(req, 'notificaciones');
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) fail('No se encontró la notificación.', 404);
    const n = new Notificacion(user.id);
    n.marcarLeida();
    const [actualizada] = await db.query('UPDATE "Notificacion" SET leida=$3 WHERE id=$1 AND "usuarioId"=$2 RETURNING id', [id, n.usuarioId, n.leida]);
    if (!actualizada) fail('No se encontró la notificación.', 404);
    res.json({ ok: true });
  });
  route('patch', '/notificaciones/leer', async (req, res) => {
    const user = await current(req, 'notificaciones');
    await db.query('UPDATE "Notificacion" SET leida=$2 WHERE "usuarioId"=$1', [user.id, true]);
    res.json({ ok: true });
  });
  route('get', '/ayuda', async (req, res) => {
    await current(req, 'ayuda');
    res.json({ contacto: await setting('contacto') });
  });
  /* ---------- Sprint 4: niveles, retos, aprendizaje, asesor comercial y marcas aliadas ---------- */
  const sprint4 = crearSprint4({ db, route, current, admin, log, auditar, notify, acreditacion, text, fail, pagina, now, publicUser, temporadas });
  await sprint4.sembrar();
  /* ---------- Sprint 5: juegos interactivos y borradores con IA ---------- */
  await crearSprint5({ db, route, log, fail, now, sprint4 }).sembrar();
  /* ---------- Sprint 5: recompensas y comunidad ---------- */
  const demo = process.env.SEED_DEMO === 'true' && process.env.NODE_ENV !== 'production';
  const recompensas = crearRecompensas({ db, route, current, admin, log, notify, text, fail, pagina, fecha, inicioDelDia, finDelDia, now, publicUser, sprint4, demo });
  await recompensas.sembrar();
  await crearComunidad({ db, route, current, admin, log, auditar, notify, text, fail, pagina, now, moderar, rate, demo }).sembrar();

  router.use((_req, res) => res.status(404).json({ message: 'Ruta no encontrada.' }));
  router.use((error, _req, res, _next) => {
    const duplicate =
      error.code === '23505';
    const status = duplicate ? 409 : error.status || 500;
    if (error.type === 'entity.too.large') error.message = 'El archivo supera 50 MB.';
    if (status >= 500) console.error('Error API:', error.message);
    res.status(status).json({
      message: duplicate
        ? 'Ese correo ya está registrado. Usa otro correo.'
        : status >= 500
          ? 'No se pudo completar la operación. Inténtalo de nuevo.'
          : error.message,
      ...(duplicate ? { campos: { correo: 'Ese correo ya existe. Escribe uno diferente.' } } : {}),
      ...(error.campos ? { campos: error.campos } : {}),
    });
  });
  // RNF-09: al iniciar se reanudan los reintentos persistidos y luego se revisan cada minuto.
  if (programar) {
    void despues(() => procesar());
    temporizador = setInterval(() => void despues(async () => {
      await procesar();
      const atrasados = correoTransaccional.disponible ? await bandeja.atrasados() : 0;
      if (atrasados) console.error(`Hay ${atrasados} correos sin enviar. Comprueba que el worker esté encendido (npm run worker).`);
    }), PROCESO_MS);
    temporizador.unref?.();
  }
  const detener = () => {
    if (temporizador) clearInterval(temporizador);
    temporizador = null;
    return avisosEnVivo.detener();
  };
  return { router, db, validacion, fuente: fuenteInstitucional, procesar, detener, sprint4, avisosEnVivo };
}
