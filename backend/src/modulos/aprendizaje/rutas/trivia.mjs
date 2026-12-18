/** Rutas de la trivia (HU-037, HU-038). Traducen HTTP a casos de uso. */
import { idDe } from '../../../comun/entrada.mjs';

const partida = (req) => idDe(req.params.id, 'No se encontró la partida.');

export function rutasTrivia({ route, participante, gestor, actorDe, trivia }) {
  route('get', '/trivia/preguntas', async (req, res) => {
    await gestor(req, 'juegos');
    res.json(await trivia.preguntas(req.query));
  });
  route('post', '/trivia/preguntas', async (req, res) => {
    const user = await gestor(req, 'juegos');
    res.status(201).json(await trivia.guardarPregunta(actorDe(req, user), req.body));
  });
  route('put', '/trivia/preguntas/:id', async (req, res) => {
    const user = await gestor(req, 'juegos');
    res.json(await trivia.guardarPregunta(actorDe(req, user), req.body, idDe(req.params.id)));
  });
  route('patch', '/trivia/preguntas/:id/estado', async (req, res) => {
    const user = await gestor(req, 'juegos');
    res.json(await trivia.activarPregunta(actorDe(req, user), idDe(req.params.id), req.body.activa));
  });
  route('get', '/trivia/estado', async (req, res) => {
    res.json(await trivia.estado(await participante(req, 'juegos')));
  });
  route('post', '/trivia/partidas', async (req, res) => {
    res.status(201).json(await trivia.empezar(await participante(req, 'juegos')));
  });
  route('post', '/trivia/partidas/:id/respuestas', async (req, res) => {
    const user = await participante(req, 'juegos');
    res.json(await trivia.responder(user, partida(req), req.body));
  });
  route('post', '/trivia/partidas/:id/fin', async (req, res) => {
    const user = await participante(req, 'juegos');
    res.json(await trivia.terminar(user, partida(req)));
  });
}
