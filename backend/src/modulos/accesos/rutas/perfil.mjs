/** Rutas del perfil: HU-055 (RF-03) y HU-056 (RF-46). */
export function rutasPerfil({ route, rate, current, readToken, actorDe, olvidar, perfil }) {
  const propio = async (req) => actorDe(req, await current(req));
  route('patch', '/auth/perfil', async (req, res) => {
    res.json(await perfil.actualizar(await propio(req), req.body));
  });
  route('post', '/auth/perfil/correo', async (req, res) => {
    rate(req, 'cambio-correo', 10);
    res.json(await perfil.pedirCambioCorreo(await propio(req), req.body));
  });
  route('post', '/auth/perfil/correo/confirmar', async (req, res) => {
    rate(req, 'confirmar-cambio-correo', 30);
    res.json(await perfil.confirmarCambioCorreo(await propio(req), req.body.codigo));
  });
  route('post', '/auth/perfil/clave', async (req, res) => {
    rate(req, 'cambio-clave', 10);
    res.json(await perfil.cambiarClave(await propio(req), readToken(req), req.body));
  });
  route('patch', '/auth/perfil/privacidad', async (req, res) => {
    res.json(await perfil.privacidad(await propio(req), req.body.perfilPublico));
  });
  route('get', '/perfiles/:id', async (req, res) => {
    await current(req);
    res.json(await perfil.verPublico(req.params.id));
  });
  route('post', '/auth/perfil/baja', async (req, res) => {
    rate(req, 'baja-cuenta', 5);
    await perfil.darDeBaja(await propio(req), req.body);
    olvidar(res).json({ ok: true });
  });
}
