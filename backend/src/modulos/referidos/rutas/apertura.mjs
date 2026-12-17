/** Rutas del formulario virtual de apertura (demostración) y de la verificación con la Cooperativa. */
export function rutasApertura({ route, rate, apertura, current, admin, actorDe }) {
  route('get', '/apertura/opciones', async (_, res) => {
    const catalogo = await apertura.opciones();
    res.set('Cache-Control', 'public, max-age=300');
    res.json(catalogo);
  });
  route('post', '/apertura/solicitudes', async (req, res) => {
    rate(req, 'apertura', 10);
    const { desdeSuma, ...datos } = req.body;
    res.status(201).json(await apertura.solicitar(datos, desdeSuma === true ? await current(req) : null));
  });
  route('get', '/apertura/solicitudes/:id', async (req, res) => {
    res.json(await apertura.consultar(req.params.id));
  });

  route('get', '/cooperativa/verificaciones', async (req, res) => {
    await admin(req, 'usuarios');
    res.json(await apertura.verificaciones());
  });
  route('post', '/cooperativa/verificaciones', async (req, res) => {
    rate(req, 'verificar-cooperativa', 30);
    const user = await admin(req, 'usuarios');
    res.json(await apertura.verificarAhora(actorDe(req, user)));
  });
}
