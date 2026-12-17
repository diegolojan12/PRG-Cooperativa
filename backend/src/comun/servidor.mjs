/** Entrada HTTP común: cabeceras, origen permitido, límite por IP y respuesta de los errores. */
import { randomUUID } from 'node:crypto';
import { STATUS_CODES } from 'node:http';
import express from 'express';
import { fail } from './entrada.mjs';

const REINTENTAR_S = 30;

/** Todos los errores salen con el mismo formato: application/problem+json (RFC 9457). */
function responderError(res, { status, message, campos, datos }, id) {
  if (status === 503 && !res.get('Retry-After')) res.set('Retry-After', String(REINTENTAR_S));
  res.set('Cache-Control', 'no-store');
  res.status(status).type('application/problem+json').send(JSON.stringify({
    type: 'about:blank',
    title: STATUS_CODES[status] ?? 'Error',
    status,
    detail: message,
    ...(campos ? { campos } : {}),
    ...(id ? { instance: 'urn:uuid:' + id } : {}),
    ...datos,
  }));
}

/** @param opciones.traducirError convierte los fallos de la infraestructura en errores con estado HTTP */
export function crearServidor({ traducirError = (error) => error } = {}) {
  const router = express.Router();
  router.use(express.json({ limit: '32kb' }));
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const allowed = new URL(process.env.FRONTEND_URL || 'http://localhost:4200').origin;
      if (req.headers.origin && req.headers.origin !== allowed)
        return responderError(res, { status: 403, message: 'Origen no permitido.' });
      if (req.headers['sec-fetch-site'] === 'cross-site')
        return responderError(res, { status: 403, message: 'Solicitud no permitida.' });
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
    if (++bucket.count > limit) {
      req.res.set('Retry-After', String(Math.ceil((bucket.start + 15 * 60 * 1000 - stamp) / 1000)));
      fail('Demasiados intentos. Vuelve a intentarlo en 15 minutos.', 429);
    }
    if (buckets.size > 5000)
      for (const [id, b] of buckets) if (stamp - b.start > 15 * 60 * 1000) buckets.delete(id);
  }

  /** Va al final, cuando todos los módulos ya registraron sus rutas. */
  const cerrarRutas = () => {
    router.use((_req, res) => responderError(res, { status: 404, message: 'Ruta no encontrada.' }));
    router.use((original, req, res, _next) => {
      if (res.headersSent) return res.destroy();
      const error = traducirError(original);
      const status = error.status || 500;
      if (status < 500 || error.status === 503) {
        if (original !== error && status === 503) console.error('Base de datos:', original.code);
        const message = error.type === 'entity.too.large' ? 'El archivo supera 50 MB.'
          : error.type === 'entity.parse.failed' ? 'El contenido enviado no es un JSON válido.' : error.message;
        return responderError(res, { status, message, campos: error.campos, datos: error.datos });
      }
      // La persona recibe un identificador, no el detalle; con él se busca el fallo en el registro.
      const id = randomUUID();
      console.error(`Error API ${id} ${req.method} ${req.route?.path ?? req.path}:`, original.message);
      return responderError(res, { status, message: 'No se pudo completar la operación. Inténtalo de nuevo.' }, id);
    });
  };

  return { router, route, rate, cerrarRutas };
}
