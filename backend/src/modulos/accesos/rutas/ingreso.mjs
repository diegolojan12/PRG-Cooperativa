/** Rutas de ingreso, segundo factor, cierre de sesión y recuperación (RF-04, RF-07, RNF-06). */
export function rutasIngreso({ route, rate, current, readToken, actorDe, entregar, olvidar, ingreso, sesion, recuperacion }) {
  route('post', '/auth/login', async (req, res) => {
    rate(req, 'login', 30);
    const { sesion: abierta, ...falta } = await ingreso.entrar(req.ip, req.body);
    res.json(abierta ? entregar(res, abierta) : falta);
  });
  route('post', '/auth/2fa', async (req, res) => {
    rate(req, '2fa', 20);
    res.json(entregar(res, await ingreso.segundoFactor(req.ip, req.body)));
  });
  route('post', '/auth/logout', async (req, res) => {
    const user = await current(req);
    await sesion.cerrar(actorDe(req, user), readToken(req));
    olvidar(res).json({ ok: true });
  });
  route('get', '/auth/me', async (req, res) => {
    res.json(await sesion.perfil(await current(req)));
  });
  route('post', '/auth/forgot', async (req, res) => {
    rate(req, 'forgot', 5);
    res.json(await recuperacion.solicitar(req.ip, req.body.correo));
  });
  route('post', '/auth/reset', async (req, res) => {
    rate(req, 'reset', 10);
    res.json(await recuperacion.restablecer(req.ip, req.body));
  });
}
