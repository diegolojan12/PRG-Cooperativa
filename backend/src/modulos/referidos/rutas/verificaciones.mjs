/** Rutas de la verificación con la Cooperativa (solo administración). */
export function rutasVerificaciones({ route, rate, verificaciones, admin, actorDe }) {
  route('get', '/cooperativa/verificaciones', async (req, res) => {
    await admin(req, 'usuarios');
    res.json(await verificaciones.estado());
  });
  route('post', '/cooperativa/verificaciones', async (req, res) => {
    rate(req, 'verificar-cooperativa', 30);
    const user = await admin(req, 'usuarios');
    res.json(await verificaciones.verificarAhora(actorDe(req, user)));
  });
}
