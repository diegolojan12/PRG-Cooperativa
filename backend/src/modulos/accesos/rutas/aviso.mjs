/** Rutas del aviso de privacidad y términos (RF-47, RF-47-4). */
export function rutasAviso({ route, admin, actorDe, aviso }) {
  route('get', '/auth/aviso-privacidad', async (_, res) => {
    res.set('Cache-Control', 'no-cache'); // se guarda, pero siempre se confirma que siga vigente (304)
    res.json(await aviso.vigente());
  });
  route('get', '/configuracion/aviso', async (req, res) => {
    await admin(req, 'configuracion');
    res.json(await aviso.panel());
  });
  route('post', '/configuracion/aviso', async (req, res) => {
    const user = await admin(req, 'configuracion');
    res.status(201).json(await aviso.publicar(actorDe(req, user), req.body));
  });
}
