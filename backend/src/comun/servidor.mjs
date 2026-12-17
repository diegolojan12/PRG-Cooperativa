/** Entrada HTTP común: cabeceras, origen permitido, límite por IP y respuesta de los errores. */
import express from 'express';
import { fail } from './entrada.mjs';

export function crearServidor() {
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

  /** Va al final, cuando todos los módulos ya registraron sus rutas. */
  const cerrarRutas = () => {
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
  };

  return { router, route, rate, cerrarRutas };
}
