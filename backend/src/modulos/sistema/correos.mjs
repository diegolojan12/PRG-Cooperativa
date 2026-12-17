/** RNF-14: avisa al administrador de los correos que no salieron y permite reenviarlos desde el panel. */
import { now } from '../../comun/entrada.mjs';

const CAUSAS = [
  [/^(EAUTH|535|534|530)$/, 'el servidor de correo rechazó la cuenta con la que SUMA envía'],
  [/^(ECONN|ESOCKET|ETIMEDOUT|EDNS|ENOTFOUND)/, 'no hubo conexión con el servidor de correo'],
  [/^(55\d|EENVELOPE)$/, 'la dirección del destinatario no existe o rechaza correos'],
  [/^4\d\d$/, 'el servidor de correo pidió intentar más tarde'],
];
const explicar = (codigo) => CAUSAS.find(([patron]) => patron.test(codigo))?.[1] ?? 'el servidor de correo devolvió el código ' + codigo;

export function crearEntregaCorreos({ db, route, admin, log, notify, bandeja, personas }) {
  const estado = async () => {
    const { causa, ...conteos } = await bandeja.estado();
    return { ...conteos, causa: causa ? explicar(causa) : null };
  };
  route('get', '/correos/estado', async (req, res) => {
    await admin(req, 'configuracion');
    res.json(await estado());
  });
  route('post', '/correos/reenviar', async (req, res) => {
    const user = await admin(req, 'configuracion');
    const reenviados = await db.transaction(async (client) => {
      const n = await bandeja.reprocesar(client);
      if (n) await log(req, user, 'Correos reenviados', String(n), client);
      return n;
    });
    res.json({ reenviados });
  });

  /** Como máximo un aviso al día por administrador y por problema. Llega al panel, no por correo. */
  async function avisarFallos() {
    const { fallidosHoy, atrasados, causa } = await estado();
    const avisos = [];
    if (fallidosHoy) {
      const correos = fallidosHoy === 1 ? '1 correo no se pudo entregar' : `${fallidosHoy} correos no se pudieron entregar`;
      avisos.push(['fallidos', 'Correos sin entregar', `${correos} en las últimas 24 horas: ${causa}. Revísalo en Configuración.`]);
    }
    if (atrasados)
      avisos.push(['atrasados', 'Los correos no están saliendo',
        'Hay correos esperando más de lo normal. Pide al equipo técnico que compruebe el servicio que los envía.']);
    if (!avisos.length) return 0;
    let creados = 0;
    for (const id of await personas.conModulo('configuracion', 'administradores'))
      for (const [tipo, titulo, mensaje] of avisos)
        creados += (await notify(id, titulo, mensaje, undefined, `correos-${tipo}:${now().slice(0, 10)}:${id}`)).length;
    return creados;
  }
  return { avisarFallos };
}
