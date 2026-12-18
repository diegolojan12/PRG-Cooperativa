/** Rutas del registro y la confirmación del correo (RF-01, RF-47). */
import { PROVINCIAS } from '../../../comun/dominio/provincias.mjs';

export function rutasRegistro({ route, rate, registro }) {
  route('get', '/auth/provincias', async (_, res) => {
    res.set('Cache-Control', 'public, max-age=86400'); // no cambian
    res.json(PROVINCIAS);
  });
  route('post', '/auth/confirmar-correo', async (req, res) => {
    rate(req, 'confirmar-correo', 30);
    res.json(await registro.confirmarCorreo(req.body));
  });
  route('post', '/auth/reenviar-confirmacion', async (req, res) => {
    rate(req, 'reenviar-confirmacion', 15);
    res.json(await registro.reenviarConfirmacion(req.body));
  });
  route('post', '/auth/register', async (req, res) => {
    rate(req, 'register', 12);
    res.status(201).json(await registro.registrarse(req.ip, req.body));
  });
}
