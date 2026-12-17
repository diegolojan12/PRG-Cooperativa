/** Rutas de puntos, niveles, ranking y ajuste manual. Traducen HTTP a casos de uso; no tienen reglas ni consultas. */
import { idDe, pagina } from '../../../comun/entrada.mjs';

export function rutasPuntos({ route, puntos, current, admin, actorDe }) {
  route('get', '/puntos', async (req, res) => {
    const user = await current(req, 'puntos');
    res.json(await puntos.historial(user.id, pagina(req.query.pagina)));
  });
  route('get', '/puntos/resumen', async (req, res) => {
    const user = await current(req, 'puntos');
    res.json(await puntos.resumen(user.id));
  });
  route('get', '/niveles', async (req, res) => {
    await current(req);
    res.json(await puntos.niveles());
  });
  route('put', '/niveles', async (req, res) => {
    const user = await admin(req, 'configuracion');
    res.json(await puntos.cambiarNiveles(actorDe(req, user), req.body.niveles));
  });
  route('get', '/ranking', async (req, res) => {
    const user = await current(req, 'puntos');
    res.json({ ...(await puntos.ranking(user.id)), perfilPublico: Boolean(user.perfilPublico) });
  });
  route('get', '/temporadas', async (req, res) => {
    await admin(req, 'campanias');
    res.json(await puntos.temporadas());
  });
  route('post', '/usuarios/:id/ajuste-puntos', async (req, res) => {
    const user = await admin(req, 'usuarios');
    res.json(await puntos.ajustar(actorDe(req, user), idDe(req.params.id, 'No se encontró el usuario.'), req.body));
  });
}
