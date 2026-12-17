/** Rutas del muro y de la moderación. Traducen HTTP a casos de uso; no tienen reglas ni consultas. */
import express from 'express';
import { fail, idDe, pagina } from '../../../comun/entrada.mjs';
import { IMAGEN_MAX_BYTES } from '../dominio/muro.mjs';

const publicacion = (req) => idDe(req.params.id, 'No se encontró la publicación.');
const comentario = (req) => idDe(req.params.id, 'No se encontró el comentario.');

export function rutasMuro({ route, rate, current, admin, actorDe, esGestion, moderar, muro, moderacion }) {
  /** Entra quien ve el muro (socios) o quien lo gestiona (publicaciones). */
  async function miembro(req) {
    const user = await current(req);
    if (!user.modulos.includes(esGestion(user) ? 'publicaciones' : 'comunidad')) fail('No tienes permiso para acceder a este módulo.', 403);
    return user;
  }
  route('post', '/comunidad/validar', async (req, res) => {
    const user = await current(req);
    res.json({ permitido: true, texto: await moderar(actorDe(req, user), req.body.tipo, req.body.texto) });
  });

  /* ---------- Muro ---------- */
  route('get', '/muro', async (req, res) => {
    const user = await miembro(req);
    res.json(await muro.listar(user, String(req.query.categoria ?? ''), pagina(req.query.pagina)));
  });
  route('get', '/muro/tendencias', async (req, res) => {
    res.json(await muro.tendencias(await miembro(req)));
  });
  route('post', '/muro', async (req, res) => {
    const user = await miembro(req);
    rate(req, 'muro:' + user.id, 30);
    res.status(201).json(await muro.publicar(actorDe(req, user), req.body));
  });
  route(
    'post',
    '/muro/imagenes',
    async (req, res) => {
      // El administrador también la usa para las fotos del catálogo de premios.
      const user = await current(req);
      if (!['comunidad', 'publicaciones', 'recompensas'].some((m) => user.modulos.includes(m))) fail('No tienes permiso para acceder a este módulo.', 403);
      rate(req, 'imagen:' + user.id, 30);
      res.status(201).json(await muro.subirImagen(user, req.body));
    },
    express.raw({ type: ['image/*', 'application/octet-stream'], limit: IMAGEN_MAX_BYTES + 1 }),
  );
  route('put', '/muro/:id', async (req, res) => {
    const user = await miembro(req);
    res.json(await muro.editar(actorDe(req, user), publicacion(req), req.body));
  });
  route('delete', '/muro/:id', async (req, res) => {
    const user = await miembro(req);
    await muro.eliminar(actorDe(req, user), 'publicacion', publicacion(req));
    res.json({ ok: true });
  });
  route('put', '/muro/:id/fijar', async (req, res) => {
    const user = await miembro(req);
    res.json(await muro.fijar(actorDe(req, user), publicacion(req), req.body.dias));
  });

  /* ---------- Comentarios y reacciones ---------- */
  route('get', '/muro/:id/comentarios', async (req, res) => {
    const user = await miembro(req);
    res.json(await muro.comentarios(user, publicacion(req)));
  });
  route('post', '/muro/:id/comentarios', async (req, res) => {
    const user = await miembro(req);
    rate(req, 'comentario:' + user.id, 60);
    res.status(201).json(await muro.comentar(actorDe(req, user), publicacion(req), req.body.texto));
  });
  route('delete', '/muro/comentarios/:id', async (req, res) => {
    const user = await miembro(req);
    await muro.eliminar(actorDe(req, user), 'comentario', comentario(req));
    res.json({ ok: true });
  });
  route('put', '/muro/:id/reaccion', async (req, res) => {
    const user = await miembro(req);
    res.json(await muro.reaccionar(user, publicacion(req), req.body.meGusta));
  });

  /* ---------- Reportes y moderación ---------- */
  route('post', '/muro/comentarios/:id/reportes', async (req, res) => {
    const user = await miembro(req);
    await moderacion.reportar(actorDe(req, user), 'comentario', comentario(req), req.body.motivo);
    res.status(201).json({ ok: true });
  });
  route('post', '/muro/:id/reportes', async (req, res) => {
    const user = await miembro(req);
    await moderacion.reportar(actorDe(req, user), 'publicacion', publicacion(req), req.body.motivo);
    res.status(201).json({ ok: true });
  });
  route('get', '/moderacion', async (req, res) => {
    await admin(req, 'publicaciones');
    res.json(await moderacion.pendientes());
  });
  route('patch', '/moderacion/:tipo/:id', async (req, res) => {
    const user = await admin(req, 'publicaciones');
    const { tipo } = req.params;
    if (!['publicacion', 'comentario'].includes(tipo)) fail('Ruta no encontrada.', 404);
    const id = tipo === 'comentario' ? comentario(req) : publicacion(req);
    res.json({ ok: true, estado: await moderacion.decidir(actorDe(req, user), tipo, id, String(req.body.accion ?? '')) });
  });
}
