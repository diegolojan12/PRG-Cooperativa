import express from 'express';
import { fail, idDe, now, text } from '../../comun/entrada.mjs';
import { ARCHIVO_MAX_BYTES, TIPOS_ARCHIVO } from '../aprendizaje/dominio/aprendizaje.mjs';

/** Archivos subidos. Sistema es el dueño de la tabla "Archivo"; los demás módulos usan lo que devuelve esta función. */
export function crearArchivos({ route, db, log, almacenamiento, current, gestor }) {
  async function guardar({ nombre, tipo, extension, datos }, usuarioId) {
    const clave = await almacenamiento.guardar(datos, extension);
    const [fila] = await db.query(
      'INSERT INTO "Archivo" (nombre,tipo,tamano,clave,"creadoPor","creadoEn") VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,nombre,tipo,tamano',
      [nombre, tipo, datos.length, clave, usuarioId, now()],
    );
    return fila;
  }
  /** Comprueba que la imagen exista y la haya subido esa persona. Sin imagen devuelve null. */
  async function imagenPropia(imagenId, usuarioId) {
    if (imagenId === null || imagenId === undefined || imagenId === '') return null;
    const [a] = await db.query(
      `SELECT id FROM "Archivo" WHERE id=$1 AND tipo IN ('image/png','image/jpeg') AND "creadoPor"=$2`,
      [idDe(imagenId, 'No se encontró la imagen.'), usuarioId],
    );
    if (!a) fail('No se encontró la imagen.', 404);
    return a.id;
  }
  /* ---------- Archivos (RF-21-1): almacenamiento intercambiable ---------- */
  route(
    'post',
    '/archivos',
    async (req, res) => {
      const user = await gestor(req, 'aprende');
      const tipo = String(req.headers['content-type'] ?? '').split(';')[0].trim();
      if (!Object.hasOwn(TIPOS_ARCHIVO, tipo)) fail('Formato no admitido. Usa PDF, MP4, WEBM, PNG o JPG.', 415);
      const datos = req.body;
      if (!Buffer.isBuffer(datos) || !datos.length) fail('El archivo está vacío.');
      if (datos.length > ARCHIVO_MAX_BYTES) fail('El archivo supera 50 MB.', 413);
      let nombre = 'archivo.' + TIPOS_ARCHIVO[tipo];
      try {
        nombre = text(decodeURIComponent(String(req.headers['x-nombre-archivo'] ?? nombre)), 150, 'nombre') || nombre;
      } catch {
        /* nombre por defecto */
      }
      const fila = await guardar({ nombre, tipo, extension: TIPOS_ARCHIVO[tipo], datos }, user.id);
      await log(req, user, 'Archivo subido', nombre, undefined, { objetivoId: fila.id, datos: { tamano: datos.length } });
      res.status(201).json(fila);
    },
    express.raw({ type: () => true, limit: ARCHIVO_MAX_BYTES + 1 }),
  );
  route('get', '/archivos/:id', async (req, res) => {
    await current(req);
    const [a] = await db.query('SELECT * FROM "Archivo" WHERE id=$1', [idDe(req.params.id, 'No se encontró el archivo.')]);
    if (!a) fail('No se encontró el archivo.', 404);
    res.set('Content-Type', a.tipo);
    res.set('Content-Disposition', 'inline; filename="' + encodeURIComponent(a.nombre) + '"');
    res.set('Cache-Control', 'private, max-age=3600');
    res.send(await almacenamiento.leer(a.clave));
  });

  return { guardarArchivo: guardar, imagenPropia };
}
