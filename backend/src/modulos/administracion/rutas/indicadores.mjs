/** Rutas del tablero, su exportación y la portada del gestor (RF-45). Traducen HTTP a casos de uso. */
import { fail } from '../../../comun/entrada.mjs';

export function rutasIndicadores({ route, current, admin, actorDe, reportes }) {
  route('get', '/indicadores', async (req, res) => {
    await admin(req, 'panel');
    res.json(await reportes.indicadores());
  });
  route('get', '/indicadores/exportar', async (req, res) => {
    const user = await admin(req, 'panel');
    const { nombre, contenido } = await reportes.exportar(actorDe(req, user));
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="' + nombre + '"');
    res.send(contenido);
  });
  route('get', '/gestion/portada', async (req, res) => {
    const user = await current(req, 'publicaciones');
    if (user.rolInfo?.interfaz !== 'ADMINISTRACION') fail('Esta sección es para el equipo que administra el contenido.', 403);
    res.json(await reportes.portadaGestor());
  });
}
