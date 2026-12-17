import { BandejaCorreo } from '../infraestructura/bandeja-correo.mjs';
import { crearCorreo } from '../infraestructura/correo.mjs';
import { fail } from './entrada.mjs';

export function crearCorreoTransaccional({ db }) {
  /* ---------- Correo (RNF-14): se guarda con la operación; el worker lo envía y reintenta ---------- */
  const correoTransaccional = crearCorreo();
  const bandeja = new BandejaCorreo(db);
  /** Sin SMTP configurado (desarrollo) no se guarda nada: el código se muestra en la respuesta. */
  const guardarCorreo = async (mensaje, opciones, client) => {
    if (correoTransaccional.disponible) await bandeja.guardar(mensaje, opciones, client);
  };
  const devExpose = () =>
    process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEV_RESET_LINK === 'true';
  const exigirCorreoDisponible = () => {
    if (!correoTransaccional.disponible && !devExpose()) fail('El servicio de correo no está disponible en este momento.', 503);
  };

  return { correoTransaccional, bandeja, guardarCorreo, devExpose, exigirCorreoDisponible };
}
