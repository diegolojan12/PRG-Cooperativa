/** Rutas de los borradores con IA. Traducen HTTP a casos de uso. */
import express from 'express';
import { fail } from '../../../comun/entrada.mjs';

const FUENTE_MAX_BYTES = 10 * 1024 * 1024;

export function rutasBorradoresIA({ route, gestor, actorDe, borradores, tiposFuente }) {
  /** Juegos y trivia los gestiona el módulo «juegos»; capacitaciones y talleres, «aprende». */
  async function gestorDeAlgo(req) {
    try {
      return await gestor(req, 'juegos');
    } catch (error) {
      if (error.status !== 403) throw error;
      return gestor(req, 'aprende');
    }
  }
  route('get', '/ia/estado', async (req, res) => {
    await gestorDeAlgo(req);
    res.json(borradores.estado());
  });
  route(
    'post',
    '/ia/fuentes',
    async (req, res) => {
      const user = await gestorDeAlgo(req);
      const tipo = String(req.headers['content-type'] ?? '').split(';')[0].trim();
      if (!tiposFuente.includes(tipo)) fail('Formato no admitido. Usa PDF, Word (.docx) o texto (.txt).', 415);
      const datos = req.body;
      if (!Buffer.isBuffer(datos) || !datos.length) fail('El archivo está vacío.');
      if (datos.length > FUENTE_MAX_BYTES) fail('El archivo supera 10 MB.', 413);
      let nombre = 'archivo';
      try {
        nombre = decodeURIComponent(String(req.headers['x-nombre-archivo'] ?? 'archivo')).replace(/[<>]/g, '').slice(0, 150) || 'archivo';
      } catch {
        /* nombre por defecto */
      }
      res.status(201).json(await borradores.subirFuente(actorDe(req, user), { datos, tipo, nombre }));
    },
    express.raw({ type: () => true, limit: FUENTE_MAX_BYTES + 1 }),
  );
  const borrador = (modulo, hacer, estado = 200) => async (req, res) => {
    const user = await gestor(req, modulo);
    res.status(estado).json(await hacer(actorDe(req, user), req.body));
  };
  route('post', '/ia/borradores/juego', borrador('juegos', borradores.juego));
  route('post', '/ia/borradores/trivia', borrador('juegos', borradores.trivia));
  route('post', '/ia/borradores/taller', borrador('aprende', borradores.taller));
  route('post', '/ia/capacitaciones', borrador('aprende', borradores.capacitacion, 201));
}
