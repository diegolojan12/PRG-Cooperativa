/** Aviso de privacidad y términos (RF-47, RF-47-4). */
import { fail, now, text } from '../../../comun/entrada.mjs';
import { AvisoPrivacidad } from '../dominio/acceso.mjs';

const compararVersion = (a, b) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
};

/**
 * @param {{ aviso: import('./puertos.mjs').RepositorioAviso, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar }} puertos
 */
export function crearAviso({ aviso, transaccion, registrar }) {
  /** Versión vigente: la publicada desde el panel o, antes de la primera publicación, la de la configuración. */
  async function vigente(tx) {
    const fila = await aviso.vigente(tx);
    return fila ? new AvisoPrivacidad(fila.version, fila.terminos, fila.privacidad) : AvisoPrivacidad.vigente();
  }
  return {
    vigente,
    fijarInicial: (texto, tx) => aviso.fijarInicial(texto, now(), tx),
    bloquear: (tx) => aviso.bloquear(tx),
    aceptar: (usuarioId, aceptacion, tx) => aviso.aceptar(usuarioId, aceptacion.version, aceptacion.fecha, tx),
    async panel() {
      let actual = null;
      try {
        actual = await vigente();
      } catch {
        actual = null; // Producción sin textos configurados: el administrador publica la primera versión.
      }
      return { vigente: actual, historial: await aviso.historial(), aceptaciones: await aviso.aceptaciones() };
    },
    /** RF-47-4: el administrador publica una nueva versión numerada; exactamente 1 queda vigente. */
    async publicar(actor, pedido) {
      const version = text(pedido.version, 20, 'version');
      if (!/^\d+(?:\.\d+)*$/.test(version))
        fail('La versión debe ser numérica, por ejemplo 1.0 o 1.1.', 400, { version: 'Escribe números separados por puntos, por ejemplo 1.1.' });
      const terminos = text(pedido.terminos, 20_000, 'terminos'),
        privacidad = text(pedido.privacidad, 20_000, 'privacidad');
      if (terminos.length < 20) fail('Escribe el texto completo de los términos.', 400, { terminos: 'Usa al menos 20 caracteres.' });
      if (privacidad.length < 20) fail('Escribe el texto completo del aviso de privacidad.', 400, { privacidad: 'Usa al menos 20 caracteres.' });
      await transaccion(async (tx) => {
        await aviso.bloquear(tx);
        const actual = await aviso.vigente(tx);
        if ((await aviso.existe(version, tx)) || (actual && compararVersion(version, actual.version) <= 0))
          fail('La nueva versión debe ser mayor que la vigente' + (actual ? ' (' + actual.version + ').' : '.'), 409, {
            version: 'Usa un número mayor que la versión vigente.',
          });
        await aviso.publicar({ version, terminos, privacidad }, actor.usuario.id, now(), tx);
        await registrar(actor, 'Aviso de privacidad publicado', 'Versión ' + version, tx, { datos: { anterior: actual?.version ?? null, nuevo: version } });
      });
      return { version };
    },
  };
}
