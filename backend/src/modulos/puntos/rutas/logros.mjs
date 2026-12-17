/** Rutas de insignias y retos. */
import { idDe } from '../../../comun/entrada.mjs';

export function rutasLogros({ route, logros, admin, gestor, current, esGestion, actorDe }) {
  route('get', '/insignias', async (req, res) => {
    await admin(req, 'configuracion');
    res.json(await logros.insignias());
  });
  route('post', '/insignias', async (req, res) => {
    const user = await admin(req, 'configuracion');
    res.status(201).json(await logros.crearInsignia(actorDe(req, user), req.body));
  });
  route('patch', '/insignias/:id', async (req, res) => {
    const user = await admin(req, 'configuracion');
    res.json(await logros.activarInsignia(actorDe(req, user), idDe(req.params.id, 'No se encontró la insignia.'), req.body.activa));
  });
  route('get', '/retos', async (req, res) => {
    const user = await current(req, 'retos');
    res.json(await (esGestion(user) ? logros.retosParaGestion() : logros.retosDe(user.id)));
  });
  route('post', '/retos', async (req, res) => {
    const user = await gestor(req, 'retos');
    res.status(201).json(await logros.crearReto(actorDe(req, user), req.body));
  });
  route('put', '/retos/:id', async (req, res) => {
    const user = await gestor(req, 'retos');
    res.json(await logros.editarReto(actorDe(req, user), idDe(req.params.id), req.body));
  });
  route('patch', '/retos/:id/finalizar', async (req, res) => {
    const user = await gestor(req, 'retos');
    res.json(await logros.finalizarReto(actorDe(req, user), idDe(req.params.id)));
  });
}
