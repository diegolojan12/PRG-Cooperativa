/** Rutas para subir y abrir archivos. Traducen HTTP a casos de uso. */
import express from 'express';
import { idDe } from '../../../comun/entrada.mjs';
import { ARCHIVO_MAX_BYTES } from '../../aprendizaje/dominio/aprendizaje.mjs';

export function rutasArchivos({ route, current, gestor, actorDe, archivos }) {
  route(
    'post',
    '/archivos',
    async (req, res) => {
      const user = await gestor(req, 'aprende');
      res.status(201).json(await archivos.subir(actorDe(req, user), {
        tipo: String(req.headers['content-type'] ?? '').split(';')[0].trim(),
        nombre: req.headers['x-nombre-archivo'],
        datos: req.body,
      }));
    },
    express.raw({ type: () => true, limit: ARCHIVO_MAX_BYTES + 1 }),
  );
  route('get', '/archivos/:id', async (req, res) => {
    await current(req);
    const { nombre, tipo, contenido } = await archivos.abrir(idDe(req.params.id, 'No se encontró el archivo.'));
    res.set('Content-Type', tipo);
    res.set('Content-Disposition', 'inline; filename="' + encodeURIComponent(nombre) + '"');
    res.set('Cache-Control', 'private, max-age=3600');
    res.send(contenido);
  });
}
