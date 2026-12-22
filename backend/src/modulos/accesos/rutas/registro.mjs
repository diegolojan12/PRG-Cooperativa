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
  // Antes de pedir la cédula: ¿el código de invitación es válido?
  route('post', '/auth/invitacion', async (req, res) => {
    rate(req, 'invitacion-codigo', 20);
    res.json(await registro.revisarInvitacion(req.body));
  });
  // Antes de llenar el formulario: ¿esta cédula puede aceptar la invitación?
  route('post', '/auth/invitacion/cedula', async (req, res) => {
    rate(req, 'invitacion-cedula', 20);
    res.json(await registro.revisarInvitado(req.body));
  });
  // Antes de pedir la contraseña: ¿el correo y el celular están libres?
  route('post', '/auth/registro/disponibles', async (req, res) => {
    rate(req, 'registro-disponibles', 20);
    res.json(await registro.revisarDisponibles(req.body));
  });
  route('post', '/auth/register', async (req, res) => {
    rate(req, 'register', 12);
    res.status(201).json(await registro.registrarse(req.ip, req.body));
  });
}
