/** Rutas de la bitácora (RF-42). Traducen HTTP a casos de uso. */
import { pagina } from '../../../comun/entrada.mjs';

export function rutasBitacora({ route, admin, bitacora }) {
  route('get', '/actividad', async (req, res) => {
    await admin(req, 'actividad');
    res.json(await bitacora.buscar(req.query, pagina(req.query.pagina)));
  });
  route('get', '/actividad/opciones', async (req, res) => {
    await admin(req, 'actividad');
    res.json(await bitacora.opciones());
  });
}
