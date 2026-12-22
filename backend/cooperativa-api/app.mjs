import { createHash, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { AGENCIAS, ErrorCooperativa, fechaReal, PRODUCTOS_AHORRO } from './formulario.mjs';

export const CLAVE_DEMO = 'clave-demo-lorente';
export const LOTE_MAXIMO = 200;
/** Catálogo público de agencias: código de la sucursal y nombre. */
const agencias = () => AGENCIAS.map(({ codigo, nombre, provincia }) => ({ codigo, nombre, provincia }));
const huella = (v) => createHash('sha256').update(String(v ?? '')).digest();

function persona(p) {
  const limpio = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 254) : undefined);
  const r = { cedula: limpio(p?.cedula), correo: limpio(p?.correo), fechaNacimiento: limpio(p?.fechaNacimiento) };
  if (!r.cedula && !r.correo) throw new ErrorCooperativa('Envía la cédula o el correo de la persona.');
  if (r.cedula && !/^\d{10}$/.test(r.cedula)) throw new ErrorCooperativa('La cédula debe tener 10 dígitos.');
  if (r.fechaNacimiento && !fechaReal(r.fechaNacimiento)) throw new ErrorCooperativa('La fecha de nacimiento debe ser real, con el formato AAAA-MM-DD.');
  return r;
}

/**
 * API REST simulada sobre el core financiero (FitCoop) de la Cooperativa Padre Julián Lorente.
 *   /v1/*          para sistemas autorizados (SUMA), con la cabecera X-Api-Key
 *   /ventanilla/*  pantalla del personal de la agencia, solo desde este mismo equipo
 * @param {import('./base.mjs').BaseCooperativa} base
 * @param {{ clave?: string }} [opciones]
 */
export function crearAppCooperativa(base, { clave = CLAVE_DEMO } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '128kb' }));
  app.use((_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    next();
  });

  const v1 = express.Router();
  v1.get('/salud', async (_req, res) => {
    await base.filas('SELECT 1');
    res.json({ estado: 'ok', servicio: 'Core FitCoop de la Cooperativa Padre Julián Lorente (simulado)', version: '1' });
  });
  v1.use((req, _res, next) => {
    if (!timingSafeEqual(huella(req.get('x-api-key')), huella(clave)))
      throw new ErrorCooperativa('Cabecera X-Api-Key ausente o incorrecta.', 401);
    next();
  });
  // Siempre POST: la cédula viaja en el cuerpo, nunca en la dirección ni en los registros del servidor.
  v1.post('/socios/verificacion', async (req, res) => {
    res.json((await base.verificar([persona(req.body)], 'INDIVIDUAL'))[0]);
  });
  v1.post('/socios/verificacion-lote', async (req, res) => {
    const lista = req.body?.personas;
    if (!Array.isArray(lista) || !lista.length || lista.length > LOTE_MAXIMO)
      throw new ErrorCooperativa(`Envía entre 1 y ${LOTE_MAXIMO} personas.`);
    res.json({ resultados: await base.verificar(lista.map(persona), 'LOTE') });
  });
  v1.get('/catalogo', (_req, res) => {
    res.json({ agencias: agencias() });
  });
  app.use('/v1', v1);

  const ventanilla = express.Router();
  ventanilla.use((req, _res, next) => {
    // Muestra datos personales: solo se atiende en el propio equipo y desde su propia página.
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
    const anfitrion = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.get('host') ?? '');
    const origen = req.get('origin');
    if (!local || !anfitrion || (origen && origen !== 'http://' + req.get('host')))
      throw new ErrorCooperativa('La ventanilla solo se abre en el equipo de la Cooperativa.', 403);
    next();
  });
  ventanilla.get('/', (_req, res) => {
    res.set('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
    res.sendFile(fileURLToPath(new URL('./ventanilla.html', import.meta.url)));
  });
  ventanilla.get('/ventanilla.js', (_req, res) => res.sendFile(fileURLToPath(new URL('./ventanilla.js', import.meta.url))));
  ventanilla.get('/datos', async (_req, res) => {
    res.json({ agencias: agencias(), productos: PRODUCTOS_AHORRO, ...(await base.resumenVentanilla()) });
  });
  ventanilla.post('/cuentas', async (req, res) => {
    res.status(201).json(await base.abrirEnVentanilla(req.body));
  });
  ventanilla.post('/socios/:cedula', async (req, res) => {
    res.json(await base.hacerSocio(req.params.cedula));
  });
  app.use('/ventanilla', ventanilla);
  app.get('/', (_req, res) => res.redirect('/ventanilla/'));

  app.use((_req, res) => res.status(404).json({ mensaje: 'Ruta no encontrada.' }));
  app.use((error, _req, res, _next) => {
    const status = error.status ?? 500;
    if (status >= 500) console.error('API de la Cooperativa:', error.message);
    res.status(status).json({
      mensaje: status >= 500 ? 'La Cooperativa no pudo atender la consulta.' : error.message,
      ...(error.campos ? { campos: error.campos } : {}),
    });
  });
  return app;
}
