/** Rutas de los correos sin entregar (RNF-14). Traducen HTTP a casos de uso. */
export function rutasCorreos({ route, admin, actorDe, correos }) {
  route('get', '/correos/estado', async (req, res) => {
    await admin(req, 'configuracion');
    res.json(await correos.estado());
  });
  route('post', '/correos/reenviar', async (req, res) => {
    const user = await admin(req, 'configuracion');
    res.json(await correos.reenviar(actorDe(req, user)));
  });
}
