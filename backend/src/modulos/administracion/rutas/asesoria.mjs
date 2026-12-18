/** Rutas de productos, asesor comercial y marcas aliadas. Traducen HTTP a casos de uso. */
import { fail, idDe, pagina } from '../../../comun/entrada.mjs';

export function rutasAsesoria({ route, participante, current, esGestion, actorDe, asesoria }) {
  /** La bandeja es solo para el equipo (asesores), no para socios. */
  async function asesor(req) {
    const user = await current(req, 'oportunidades');
    if (!esGestion(user)) fail('Esta sección es para asesores.', 403);
    return user;
  }
  route('get', '/productos', async (req, res) => {
    res.json(await asesoria.catalogo(await participante(req, 'productos')));
  });
  route('post', '/productos/solicitudes', async (req, res) => {
    const user = await participante(req, 'productos');
    res.status(201).json(await asesoria.solicitar(actorDe(req, user), req.body));
  });
  route('get', '/oportunidades', async (req, res) => {
    await asesor(req);
    res.json(await asesoria.bandeja(req.query, pagina(req.query.pagina)));
  });
  route('patch', '/oportunidades/:id', async (req, res) => {
    const user = await asesor(req);
    res.json(await asesoria.actualizar(actorDe(req, user), idDe(req.params.id, 'No se encontró la solicitud.'), req.body));
  });
  /* HU-067: marcas aliadas (público). */
  route('get', '/convenios', async (_req, res) => {
    res.set('Cache-Control', 'public, max-age=300');
    res.json(await asesoria.convenios());
  });
}
