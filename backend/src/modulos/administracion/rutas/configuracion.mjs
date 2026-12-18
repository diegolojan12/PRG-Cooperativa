/** Rutas de los parámetros globales (RF-14). Traducen HTTP a casos de uso. */
export function rutasConfiguracion({ route, admin, actorDe, configuracion }) {
  route('get', '/configuracion', async (req, res) => {
    await admin(req, 'configuracion');
    res.json(await configuracion.leer());
  });
  route('put', '/configuracion', async (req, res) => {
    const user = await admin(req, 'configuracion');
    await configuracion.guardar(actorDe(req, user), req.body);
    res.json({ ok: true });
  });
}
