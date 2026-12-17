/** Rutas de premios, canjes, favoritos y meta. */
import { finDelDia, inicioDelDia } from '../../../comun/dominio/calendario.mjs';
import { fail, fecha, idDe, pagina } from '../../../comun/entrada.mjs';
import { publicUser } from '../../accesos/dominio/acceso.mjs';

export function rutasRecompensas({ route, premios, participante, current, admin, actorDe }) {
  const idPremio = (valor) => idDe(valor, 'No se encontró el premio.');

  route('get', '/recompensas', async (req, res) => {
    const user = await current(req, 'recompensas');
    if (user.esAdmin) return void res.json(await premios.catalogoDeGestion());
    await participante(req, 'recompensas');
    res.json(await premios.catalogoDe(user.id, publicUser(user).cuentaVerificada));
  });
  route('post', '/premios', async (req, res) => {
    const user = await admin(req, 'recompensas');
    res.status(201).json(await premios.crear(actorDe(req, user), req.body));
  });
  route('put', '/premios/:id', async (req, res) => {
    const user = await admin(req, 'recompensas');
    res.json(await premios.editar(actorDe(req, user), idPremio(req.params.id), req.body));
  });
  route('patch', '/premios/:id/estado', async (req, res) => {
    const user = await admin(req, 'recompensas');
    res.json(await premios.activar(actorDe(req, user), idPremio(req.params.id), req.body.activo));
  });
  route('post', '/premios/:id/canje', async (req, res) => {
    const user = await participante(req, 'recompensas');
    if (!publicUser(user).cuentaVerificada) fail('Para canjear necesitas tu cuenta de ahorro de la Cooperativa verificada.', 403);
    res.status(201).json(await premios.canjear(actorDe(req, user), idPremio(req.params.id)));
  });
  route('get', '/canjes/mios', async (req, res) => {
    const user = await participante(req, 'recompensas');
    res.json(await premios.canjesDe(user.id));
  });
  route('get', '/canjes', async (req, res) => {
    await admin(req, 'recompensas');
    const desde = fecha(req.query.desde, 'desde');
    const hasta = fecha(req.query.hasta, 'hasta');
    if (desde && hasta && desde > hasta)
      fail('La fecha inicial debe ser anterior o igual a la final.', 400, { hasta: 'Elige una fecha igual o posterior al inicio.' });
    res.json(await premios.canjes({
      desde: desde && inicioDelDia(desde), hasta: hasta && finDelDia(hasta), estado: req.query.estado,
    }, pagina(req.query.pagina)));
  });
  route('patch', '/canjes/:id', async (req, res) => {
    const user = await admin(req, 'recompensas');
    res.json(await premios.avanzarCanje(actorDe(req, user), idDe(req.params.id, 'No se encontró el canje.'), req.body.estado));
  });
  route('put', '/premios/:id/favorito', async (req, res) => {
    const user = await participante(req, 'recompensas');
    res.json(await premios.marcarFavorito(user.id, idPremio(req.params.id), req.body.favorito));
  });
  route('put', '/recompensas/meta', async (req, res) => {
    const user = await participante(req, 'recompensas');
    const { premioId } = req.body;
    res.json(await premios.elegirMeta(user.id, premioId === null ? null : idPremio(premioId)));
  });
}
