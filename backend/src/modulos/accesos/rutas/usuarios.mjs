/** Rutas de usuarios (RF-08) y de cuentas por validar (RF-05-3, HU-016). */
import { fail, pagina } from '../../../comun/entrada.mjs';

export function rutasUsuarios({ route, current, admin, actorDe, usuarios }) {
  route('get', '/usuarios', async (req, res) => {
    await admin(req, 'usuarios');
    res.json(await usuarios.listar(req.query.buscar, pagina(req.query.pagina)));
  });
  route('get', '/usuarios/cuentas-pendientes', async (req, res) => {
    await admin(req, 'usuarios');
    res.json(await usuarios.pendientes(pagina(req.query.pagina)));
  });
  // RF-05-4 / RNF-12: el resultado lo guarda solo el servicio automático; la administración no decide.
  route('patch', '/usuarios/:id/cuenta', async (req) => {
    await current(req, 'usuarios');
    fail('El resultado de la cuenta vinculada lo decide la validación automática. Administración solo consulta.', 403);
  });
  route('post', '/usuarios', async (req, res) => {
    const user = await admin(req, 'usuarios');
    res.status(201).json(await usuarios.crear(actorDe(req, user), req.body));
  });
  route('patch', '/usuarios/:id', async (req, res) => {
    const user = await admin(req, 'usuarios');
    await usuarios.cambiar(actorDe(req, user), req.params.id, req.body);
    res.json({ ok: true });
  });
}
