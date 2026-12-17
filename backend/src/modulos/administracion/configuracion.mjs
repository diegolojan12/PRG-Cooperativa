import { email, fail, text } from '../../comun/entrada.mjs';
import { FiltroContenido } from '../comunidad/dominio/moderacion.mjs';
import { TemporadaPuntos } from '../puntos/dominio/gamificacion.mjs';
import { PUNTOS_POR_ACCION } from '../puntos/dominio/movimientos.mjs';
import { ParametroGlobal } from './dominio/parametros.mjs';

const TEXTO_MAX_CONFIG = 500; // RF-14-1
const PALABRAS_BLOQUEADAS_MAX = 2000; // parámetro de moderación (lista separada por comas)

export function rutasConfiguracion({ db, route, log, admin }) {
  /* ---------- Configuración (RF-14) ---------- */
  route('get', '/configuracion', async (req, res) => {
    await admin(req, 'configuracion');
    res.json(
      Object.fromEntries(
        (await db.query('SELECT * FROM "Configuracion" WHERE clave NOT IN ($1,$2)', ['verificadorCifrado', 'demoInicializado'])).map((x) => [x.clave, x.valor]),
      ),
    );
  });
  route('put', '/configuracion', async (req, res) => {
    const user = await admin(req, 'configuracion');
    const values = {
      contacto: email(req.body.contacto, 'contacto'),
      registroAbierto: typeof req.body.registroAbierto === 'boolean'
        ? String(req.body.registroAbierto)
        : req.body.registroAbierto,
      mensajeBienvenida: text(req.body.mensajeBienvenida, TEXTO_MAX_CONFIG, 'mensajeBienvenida'),
      puntosReferido: new ParametroGlobal('puntosReferido').actualizar(req.body.puntosReferido),
    };
    if (Object.hasOwn(req.body, 'palabrasBloqueadas'))
      values.palabrasBloqueadas = FiltroContenido.terminosDe(
        text(req.body.palabrasBloqueadas, PALABRAS_BLOQUEADAS_MAX, 'palabrasBloqueadas'),
      ).join(', ');
    // HU-064 / HU-065: duración de la campaña de premios y umbral de atención preferente.
    if (Object.hasOwn(req.body, 'temporadaMeses'))
      values.temporadaMeses = String(TemporadaPuntos.validarMeses(req.body.temporadaMeses));
    if (Object.hasOwn(req.body, 'puntosAtencionPreferente')) {
      const umbral = Number(req.body.puntosAtencionPreferente);
      if (!Number.isInteger(umbral) || umbral < 0 || umbral > 100000)
        fail('El umbral de atención preferente va de 0 a 100 000 puntos.', 400, { puntosAtencionPreferente: 'Usa un entero de 0 a 100 000.' });
      values.puntosAtencionPreferente = String(umbral);
    }
    for (const clave of [...Object.keys(PUNTOS_POR_ACCION), 'valorPunto']) {
      if (Object.hasOwn(req.body, clave))
        values[clave] = new ParametroGlobal(clave).actualizar(req.body[clave]);
    }
    if (!['true', 'false'].includes(values.registroAbierto)) fail('Elige si el registro está abierto.');
    if (!values.mensajeBienvenida || values.mensajeBienvenida.length > TEXTO_MAX_CONFIG)
      fail(`El mensaje de bienvenida debe tener entre 1 y ${TEXTO_MAX_CONFIG} caracteres.`, 400, {
        mensajeBienvenida: `Escribe un saludo de máximo ${TEXTO_MAX_CONFIG} caracteres.`,
      });
    await db.transaction(async (client) => {
      const anteriores = Object.fromEntries(
        (await db.query('SELECT * FROM "Configuracion" ORDER BY clave' + ' FOR UPDATE', [], client)).map((x) => [x.clave, x.valor]),
      );
      for (const [parametro, nuevo] of Object.entries(values)) {
        if (anteriores[parametro] === nuevo) continue;
        await db.query('UPDATE "Configuracion" SET valor=$2 WHERE clave=$1', [parametro, nuevo], client);
        // RF-14-2: parámetro, valor anterior y valor nuevo.
        await log(req, user, 'Parámetro actualizado', parametro, client, {
          datos: { parametro, anterior: anteriores[parametro], nuevo },
        });
      }
    });
    res.json({ ok: true });
  });
}
