/**
 * Servidor del frontend para el laboratorio (sin Docker, sin dependencias extra).
 *
 *  - Sirve la web compilada (dist/frontend/browser): las páginas públicas con su HTML ya generado (SSG),
 *    el panel con la base vacía que completa el navegador (CSR) y lo demás con un 404 real.
 *  - Reenvía /api/* al backend, que puede estar en OTRA computadora (BACKEND_URL).
 *    Así el navegador solo habla con este servidor: no hay problemas de CORS ni de cookies entre equipos.
 *
 * Variables (todas opcionales):
 *   PORT=4200  HOST=0.0.0.0  BACKEND_URL=http://localhost:3000  WEB_DIR=dist/frontend/browser
 */
import { createServer, request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { pipeline } from 'node:stream';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const RAIZ = resolve(fileURLToPath(new URL('.', import.meta.url)), process.env.WEB_DIR || 'dist/frontend/browser');
const PUERTO = Number(process.env.PORT || 4200);
const HOST = process.env.HOST || '0.0.0.0';
const BACKEND = new URL(process.env.BACKEND_URL || 'http://localhost:3000');
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/** El panel depende de quién inició sesión; «internas» son enlaces antiguos que Angular redirige. */
const SOLO_NAVEGADOR = /^\/(panel|internas|index\.html)(\/|$)/;
const esArchivo = (ruta) => existsSync(ruta) && statSync(ruta).isFile();

if (!existsSync(join(RAIZ, 'index.csr.html'))) {
  console.error('No encuentro la web compilada. Ejecuta primero: npm run build');
  process.exit(1);
}

function reenviar(req, res) {
  const transporte = BACKEND.protocol === 'https:' ? httpsRequest : httpRequest;
  const ip = req.socket.remoteAddress ?? '';
  const salida = transporte(
    {
      hostname: BACKEND.hostname,
      port: BACKEND.port || (BACKEND.protocol === 'https:' ? 443 : 80),
      path: req.url,
      method: req.method,
      headers: { ...req.headers, host: BACKEND.host, 'x-forwarded-for': ip, 'x-forwarded-proto': 'http' },
    },
    (respuesta) => {
      res.writeHead(respuesta.statusCode ?? 502, respuesta.headers);
      pipeline(respuesta, res, () => {}); // si el backend se corta, también se cierra el navegador
    },
  );
  // Los avisos en vivo dejan la conexión abierta: al cerrar la pestaña se libera también en el backend.
  res.on('close', () => salida.destroy());
  salida.on('error', () => {
    if (res.headersSent || res.destroyed) {
      res.destroy();
      return;
    }
    // Mismo formato que los errores de la API (problem+json): la web muestra «detail».
    res.writeHead(502, { 'Content-Type': 'application/problem+json; charset=utf-8' });
    res.end(
      JSON.stringify({
        type: 'about:blank',
        title: 'Backend no disponible',
        status: 502,
        detail: 'No se pudo conectar con el servidor de SUMA. Verifica que el backend esté encendido.',
      }),
    );
  });
  req.pipe(salida);
}

/** Los textos viajan comprimidos. Se comprime una vez por archivo y se guarda en memoria. */
const COMPRIMIBLE = /\.(html|js|mjs|css|json|webmanifest|svg|txt)$/;
const comprimidos = new Map();
function comprimir(archivo, modo) {
  const clave = `${modo}:${archivo}:${statSync(archivo).mtimeMs}`;
  if (!comprimidos.has(clave)) {
    const datos = readFileSync(archivo);
    comprimidos.set(clave, modo === 'br'
      ? brotliCompressSync(datos, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } })
      : gzipSync(datos));
  }
  return comprimidos.get(clave);
}

function servirArchivo(req, res) {
  let ruta;
  try {
    ruta = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  } catch {
    res.writeHead(400).end();
    return;
  }
  let archivo = join(RAIZ, ruta);
  if (archivo !== RAIZ && !archivo.startsWith(RAIZ + sep) && archivo !== RAIZ + sep) {
    res.writeHead(403).end();
    return;
  }
  let estado = 200;
  if (!esArchivo(archivo)) {
    if (esArchivo(join(archivo, 'index.html'))) archivo = join(archivo, 'index.html'); // página generada
    else if (SOLO_NAVEGADOR.test(ruta.replaceAll('\\', '/'))) archivo = join(RAIZ, 'index.csr.html');
    else {
      estado = 404;
      archivo = join(RAIZ, 'pagina-no-encontrada/index.html');
    }
  }
  const tipo = TIPOS[extname(archivo)] ?? 'application/octet-stream';
  // Los archivos con hash en el nombre no cambian nunca; index.html y el service worker sí.
  const inmutable = /-[A-Za-z0-9_]{8}\.(js|css)$/.test(archivo);
  const cabeceras = {
    'Content-Type': tipo,
    'Cache-Control': inmutable ? 'public, max-age=31536000, immutable' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  };
  if (COMPRIMIBLE.test(archivo)) {
    cabeceras.Vary = 'Accept-Encoding';
    const modo = /\b(br|gzip)\b/.exec(req.headers['accept-encoding']?.replace(/.*\bbr\b.*/, 'br') ?? '')?.[1];
    if (modo) {
      const datos = comprimir(archivo, modo);
      res.writeHead(estado, { ...cabeceras, 'Content-Encoding': modo, 'Content-Length': datos.length });
      res.end(req.method === 'HEAD' ? undefined : datos);
      return;
    }
  }
  res.writeHead(estado, cabeceras);
  if (req.method === 'HEAD') res.end();
  else createReadStream(archivo).pipe(res);
}

createServer((req, res) => {
  if (req.url?.startsWith('/api/') || req.url === '/api') reenviar(req, res);
  else servirArchivo(req, res);
}).listen(PUERTO, HOST, () => {
  console.log(`SUMA (web) en http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PUERTO}  →  backend ${BACKEND.origin}`);
  console.log('Para otras computadoras usa la IP de este equipo, por ejemplo http://192.168.1.10:' + PUERTO);
});
