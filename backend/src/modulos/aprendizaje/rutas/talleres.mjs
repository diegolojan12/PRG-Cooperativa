/** Rutas de los talleres (HU-041 a HU-043). Traducen HTTP a casos de uso. */
import { idDe } from '../../../comun/entrada.mjs';

const taller = (req) => idDe(req.params.id, 'No se encontró el taller.');

export function rutasTalleres({ route, current, participante, gestor, esGestion, actorDe, talleres }) {
  route('get', '/talleres', async (req, res) => {
    const user = await current(req, 'aprende');
    res.json(await talleres.listar(user, esGestion(user)));
  });
  route('get', '/talleres/:id', async (req, res) => {
    const user = await current(req, 'aprende');
    res.json(await talleres.ver(user, esGestion(user), taller(req)));
  });
  route('post', '/talleres', async (req, res) => {
    const user = await gestor(req, 'aprende');
    res.status(201).json(await talleres.crear(actorDe(req, user), req.body));
  });
  route('put', '/talleres/:id', async (req, res) => {
    const user = await gestor(req, 'aprende');
    res.json(await talleres.editar(actorDe(req, user), taller(req), req.body));
  });
  route('patch', '/talleres/:id/cancelar', async (req, res) => {
    const user = await gestor(req, 'aprende');
    await talleres.cancelar(actorDe(req, user), taller(req));
    res.json({ ok: true });
  });
  route('post', '/talleres/:id/inscripcion', async (req, res) => {
    await talleres.inscribirse(await participante(req, 'aprende'), taller(req));
    res.status(201).json({ ok: true });
  });
  route('delete', '/talleres/:id/inscripcion', async (req, res) => {
    await talleres.anular(await participante(req, 'aprende'), taller(req));
    res.json({ ok: true });
  });
  route('get', '/talleres/:id/inscritos', async (req, res) => {
    await gestor(req, 'aprende');
    res.json(await talleres.inscritos(taller(req)));
  });
  route('put', '/talleres/:id/asistencia', async (req, res) => {
    const user = await gestor(req, 'aprende');
    res.json(await talleres.asistencia(actorDe(req, user), taller(req), req.body.asistencia));
  });
}
