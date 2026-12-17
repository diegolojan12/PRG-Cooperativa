import { fail, now, text } from '../../comun/entrada.mjs';
import { AvisoPrivacidad } from './dominio/acceso.mjs';

export function crearAvisoPrivacidad({ db, route, admin, log }) {
  /* ---------- Aviso de privacidad y términos (RF-47, RF-47-4) ---------- */
  /** Versión vigente: la publicada desde el panel o, antes de la primera publicación, la de la configuración. */
  async function avisoVigente(client) {
    const [fila] = await db.query(
      'SELECT version,terminos,privacidad FROM "AvisoPrivacidad" WHERE vigente', [], client,
    );
    return fila ? new AvisoPrivacidad(fila.version, fila.terminos, fila.privacidad) : AvisoPrivacidad.vigente();
  }
  /** La primera aceptación deja fijada como vigente la versión de la configuración. */
  const fijarAvisoInicial = (aviso, client) => db.query(
    'INSERT INTO "AvisoPrivacidad" (version,terminos,privacidad,vigente,"publicadoEn") VALUES ($1,$2,$3,TRUE,$4) ON CONFLICT DO NOTHING',
    [aviso.version, aviso.terminos, aviso.privacidad, now()], client,
  );
  const compararVersion = (a, b) => {
    const x = a.split('.').map(Number), y = b.split('.').map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++)
      if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
    return 0;
  };
  route('get', '/auth/aviso-privacidad', async (_, res) => {
    res.set('Cache-Control', 'no-cache'); // se guarda, pero siempre se confirma que siga vigente (304)
    res.json(await avisoVigente());
  });

  // RF-47-4: el administrador publica una nueva versión numerada; exactamente 1 queda vigente.
  route('get', '/configuracion/aviso', async (req, res) => {
    await admin(req, 'configuracion');
    let vigente = null;
    try {
      vigente = await avisoVigente();
    } catch {
      vigente = null; // Producción sin textos configurados: el administrador publica la primera versión.
    }
    const historial = await db.query(
      'SELECT version,vigente,"publicadoEn" FROM "AvisoPrivacidad" ORDER BY "publicadoEn" DESC NULLS LAST, version DESC',
    );
    const [aceptaciones] = await db.query('SELECT COUNT(*) AS total FROM "AceptacionTerminos"');
    res.json({ vigente, historial, aceptaciones: Number(aceptaciones.total) });
  });
  route('post', '/configuracion/aviso', async (req, res) => {
    const user = await admin(req, 'configuracion');
    const version = text(req.body.version, 20, 'version');
    if (!/^\d+(?:\.\d+)*$/.test(version))
      fail('La versión debe ser numérica, por ejemplo 1.0 o 1.1.', 400, { version: 'Escribe números separados por puntos, por ejemplo 1.1.' });
    const terminos = text(req.body.terminos, 20_000, 'terminos'),
      privacidad = text(req.body.privacidad, 20_000, 'privacidad');
    if (terminos.length < 20) fail('Escribe el texto completo de los términos.', 400, { terminos: 'Usa al menos 20 caracteres.' });
    if (privacidad.length < 20) fail('Escribe el texto completo del aviso de privacidad.', 400, { privacidad: 'Usa al menos 20 caracteres.' });
    await db.transaction(async (client) => {
      await db.query('LOCK TABLE "AvisoPrivacidad" IN SHARE ROW EXCLUSIVE MODE', [], client);
      const [actual] = await db.query('SELECT version FROM "AvisoPrivacidad" WHERE vigente', [], client);
      const [usada] = await db.query('SELECT version FROM "AvisoPrivacidad" WHERE version=$1', [version], client);
      if (usada || (actual && compararVersion(version, actual.version) <= 0))
        fail('La nueva versión debe ser mayor que la vigente' + (actual ? ' (' + actual.version + ').' : '.'), 409, {
          version: 'Usa un número mayor que la versión vigente.',
        });
      await db.query('UPDATE "AvisoPrivacidad" SET vigente=FALSE WHERE vigente', [], client);
      await db.query(
        'INSERT INTO "AvisoPrivacidad" (version,terminos,privacidad,vigente,"publicadoEn","publicadoPor") VALUES ($1,$2,$3,TRUE,$4,$5)',
        [version, terminos, privacidad, now(), user.id], client,
      );
      await log(req, user, 'Aviso de privacidad publicado', 'Versión ' + version, client, {
        datos: { anterior: actual?.version ?? null, nuevo: version },
      });
    });
    res.status(201).json({ version });
  });

  return { avisoVigente, fijarAvisoInicial };
}
