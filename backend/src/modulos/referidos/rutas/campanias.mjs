/** Rutas de campañas de referidos. Traducen HTTP a casos de uso; no tienen reglas ni consultas. */
import { idDe, pagina } from '../../../comun/entrada.mjs';

export function rutasCampanias({ route, campanias, current, admin, actorDe }) {
  const id = (req) => idDe(req.params.id, 'No se encontró la campaña.');
  route('get', '/campanias', async (req, res) => {
    await admin(req, 'campanias');
    res.json(await campanias.listar(req.query.estado, pagina(req.query.pagina)));
  });
  route('post', '/campanias', async (req, res) => {
    const user = await admin(req, 'campanias');
    res.status(201).json(await campanias.crear(actorDe(req, user), req.body));
  });
  route('put', '/campanias/:id', async (req, res) => {
    const user = await admin(req, 'campanias');
    res.json(await campanias.actualizar(actorDe(req, user), id(req), req.body));
  });
  route('patch', '/campanias/:id/estado', async (req, res) => {
    const user = await admin(req, 'campanias');
    res.json(await campanias.cambiarEstado(actorDe(req, user), id(req), req.body.estado));
  });
  route('get', '/campanias/vigentes', async (req, res) => {
    const user = await current(req, 'referidos');
    res.json(await campanias.vigentes(user.provincia));
  });
}
