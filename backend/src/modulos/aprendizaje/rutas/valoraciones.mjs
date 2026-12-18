/** Rutas de las encuestas (HU-061). Traducen HTTP a casos de uso. */
export function rutasValoraciones({ route, participante, gestor, valoraciones }) {
  route('post', '/valoraciones', async (req, res) => {
    await valoraciones.responder(await participante(req, 'aprende'), req.body);
    res.status(201).json({ ok: true });
  });
  route('get', '/valoraciones/resumen', async (req, res) => {
    await gestor(req, 'aprende');
    res.json(await valoraciones.resumen());
  });
}
