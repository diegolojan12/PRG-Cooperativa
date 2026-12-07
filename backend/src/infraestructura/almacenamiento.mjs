/**
 * Almacenamiento de archivos de capacitaciones (RF-21-1).
 * Interfaz única { guardar(buffer, extension) → clave, leer(clave) → Buffer }.
 * Hoy: disco local on-premise (SUMA_ARCHIVOS_DIR). Se puede reemplazar por un adaptador compatible S3
 * (MinIO on-premise, Amazon S3 o Cloudflare R2) sin tocar las rutas: PostgreSQL guarda solo los metadatos.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function crearAlmacenamiento({ directorio = process.env.SUMA_ARCHIVOS_DIR } = {}) {
  const base = resolve(directorio || fileURLToPath(new URL('../../archivos', import.meta.url)));
  const ruta = (clave) => {
    if (!/^[a-f0-9]{32}\.[a-z0-9]{2,5}$/.test(clave)) throw new Error('Clave de archivo no válida.');
    return join(base, clave.slice(0, 2), clave);
  };
  return {
    async guardar(datos, extension) {
      const clave = randomBytes(16).toString('hex') + '.' + extension;
      await mkdir(join(base, clave.slice(0, 2)), { recursive: true });
      await writeFile(ruta(clave), datos, { flag: 'wx' });
      return clave;
    },
    leer: (clave) => readFile(ruta(clave)),
  };
}
