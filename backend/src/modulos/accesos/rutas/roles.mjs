/** Rutas de roles y permisos (HU-001). */
export function rutasRoles({ route, admin, actorDe, roles }) {
  route('get', '/modulos', async (req, res) => {
    await admin(req, 'roles');
    res.json(await roles.modulos());
  });
  route('get', '/roles', async (req, res) => {
    await admin(req, 'roles');
    res.json(await roles.listar());
  });
  // Lista corta para los formularios de Usuarios (no exige el módulo Roles).
  route('get', '/roles/opciones', async (req, res) => {
    await admin(req, 'usuarios');
    res.json(await roles.opciones());
  });
  route('post', '/roles', async (req, res) => {
    const user = await admin(req, 'roles');
    res.status(201).json(await roles.crear(actorDe(req, user), req.body));
  });
  route('put', '/roles/:rol', async (req, res) => {
    const user = await admin(req, 'roles');
    await roles.editar(actorDe(req, user), req.params.rol, req.body);
    res.json({ ok: true });
  });
  route('delete', '/roles/:rol', async (req, res) => {
    const user = await admin(req, 'roles');
    await roles.eliminar(actorDe(req, user), req.params.rol);
    res.json({ ok: true });
  });
}
