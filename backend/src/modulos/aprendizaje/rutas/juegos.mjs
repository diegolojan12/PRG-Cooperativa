/** Rutas de los juegos interactivos. Traducen HTTP a casos de uso. */
import { idDe } from '../../../comun/entrada.mjs';

const juego = (req) => idDe(req.params.id, 'No se encontró el juego.');

export function rutasJuegos({ route, participante, gestor, actorDe, juegos }) {
  /** Quién llama: el equipo (interfaz de administración) o un socio. */
  async function quienJuega(req) {
    try {
      return { usuario: await gestor(req, 'juegos'), gestion: true };
    } catch (error) {
      if (error.status !== 403) throw error;
      return { usuario: await participante(req, 'juegos'), gestion: false };
    }
  }
  route('get', '/juegos', async (req, res) => {
    const { usuario, gestion } = await quienJuega(req);
    res.json(await juegos.listar(usuario, gestion));
  });
  route('get', '/juegos/:id', async (req, res) => {
    const { usuario, gestion } = await quienJuega(req);
    res.json(await juegos.ver(usuario, gestion, juego(req)));
  });
  route('post', '/juegos', async (req, res) => {
    const user = await gestor(req, 'juegos');
    res.status(201).json(await juegos.crear(actorDe(req, user), req.body));
  });
  route('put', '/juegos/:id', async (req, res) => {
    const user = await gestor(req, 'juegos');
    res.json(await juegos.editar(actorDe(req, user), juego(req), req.body));
  });
  route('patch', '/juegos/:id/estado', async (req, res) => {
    const user = await gestor(req, 'juegos');
    res.json(await juegos.cambiarEstado(actorDe(req, user), juego(req), req.body));
  });
  route('post', '/juegos/:id/partidas', async (req, res) => {
    const user = await participante(req, 'juegos');
    res.status(201).json(await juegos.jugar(user, juego(req), req.body));
  });
}
