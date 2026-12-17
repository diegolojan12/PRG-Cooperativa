/** Rutas del estado del servicio, el inicio y la ayuda. Traducen HTTP a casos de uso. */
export function rutasInicio({ route, current, inicio, estado }) {
  route('get', '/health', async (_, res) => {
    await estado.comprobar();
    res.json({ status: 'ok', app: 'SUMA', database: 'PostgreSQL' });
  });
  route('get', '/overview', async (req, res) => {
    res.json(await inicio.resumen(await current(req, 'panel')));
  });
  route('get', '/inicio', async (req, res) => {
    res.json(await inicio.socio(await current(req)));
  });
  route('get', '/ayuda', async (req, res) => {
    await current(req, 'ayuda');
    res.json(await inicio.ayuda());
  });
}
