/** Rutas de capacitaciones y certificados (HU-039, HU-040). Traducen HTTP a casos de uso. */
import { idDe, pagina } from '../../../comun/entrada.mjs';

const capacitacion = (req) => idDe(req.params.id, 'No se encontró la capacitación.');

export function rutasCapacitaciones({ route, current, participante, gestor, esGestion, actorDe, capacitaciones }) {
  route('get', '/capacitaciones', async (req, res) => {
    const user = await current(req, 'aprende');
    res.json(await capacitaciones.catalogo(user, esGestion(user), pagina(req.query.pagina)));
  });
  route('get', '/capacitaciones/:id', async (req, res) => {
    const user = await current(req, 'aprende');
    res.json(await capacitaciones.ver(user, esGestion(user), capacitacion(req)));
  });
  route('post', '/capacitaciones/:id/inscripcion', async (req, res) => {
    const user = await participante(req, 'aprende');
    const nueva = await capacitaciones.inscribirse(actorDe(req, user), capacitacion(req));
    res.status(nueva ? 201 : 200).json({ ok: true });
  });
  route('post', '/capacitaciones/:id/lecciones/:lid/completar', async (req, res) => {
    const user = await participante(req, 'aprende');
    res.json(await capacitaciones.completarLeccion(user, capacitacion(req), idDe(req.params.lid, 'No se encontró la lección.')));
  });

  /* ---------- Gestión del equipo ---------- */
  const delEquipo = (hacer, estado = 200) => async (req, res) => {
    const user = await gestor(req, 'aprende');
    res.status(estado).json(await hacer(actorDe(req, user), req));
  };
  route('post', '/capacitaciones', delEquipo((actor, req) => capacitaciones.crear(actor, req.body), 201));
  route('put', '/capacitaciones/:id', delEquipo((actor, req) => capacitaciones.editar(actor, idDe(req.params.id), req.body)));
  route('patch', '/capacitaciones/:id/estado', delEquipo((actor, req) => capacitaciones.cambiarEstado(actor, idDe(req.params.id), req.body)));
  route('post', '/capacitaciones/:id/modulos', delEquipo((actor, req) => capacitaciones.agregarModulo(actor, idDe(req.params.id), req.body), 201));
  route('put', '/capacitaciones/:id/modulos/:mid', delEquipo((actor, req) =>
    capacitaciones.editarModulo(actor, idDe(req.params.id), idDe(req.params.mid), req.body)));
  route('delete', '/capacitaciones/:id/modulos/:mid', delEquipo(async (actor, req) => {
    await capacitaciones.quitarModulo(actor, idDe(req.params.id), idDe(req.params.mid));
    return { ok: true };
  }));
  route('post', '/capacitaciones/:id/materiales', delEquipo((actor, req) => capacitaciones.agregarLeccion(actor, idDe(req.params.id), req.body), 201));
  route('delete', '/capacitaciones/:id/materiales/:mid', delEquipo(async (actor, req) => {
    await capacitaciones.quitarLeccion(actor, idDe(req.params.id), idDe(req.params.mid));
    return { ok: true };
  }));
  route('post', '/capacitaciones/:id/preguntas', delEquipo((actor, req) => capacitaciones.agregarPregunta(actor, idDe(req.params.id), req.body), 201));
  route('delete', '/capacitaciones/:id/preguntas/:pid', delEquipo(async (actor, req) => {
    await capacitaciones.quitarPregunta(actor, idDe(req.params.id), idDe(req.params.pid));
    return { ok: true };
  }));

  route('post', '/capacitaciones/:id/intentos', async (req, res) => {
    const user = await participante(req, 'aprende');
    res.json(await capacitaciones.intentar(user, idDe(req.params.id), req.body));
  });

  /* ---------- Certificados ---------- */
  route('get', '/certificados', async (req, res) => {
    res.json(await capacitaciones.certificados(await current(req, 'aprende')));
  });
  route('get', '/certificados/:codigo/pdf', async (req, res) => {
    const { nombre, contenido } = await capacitaciones.pdf(await current(req, 'aprende'), req.params.codigo);
    res.set('Content-Type', 'application/pdf');
    res.set('Content-Disposition', 'attachment; filename="' + nombre + '"');
    res.send(contenido);
  });
  route('get', '/certificados/:codigo/qr', async (req, res) => {
    const svg = await capacitaciones.qr(req.params.codigo);
    res.set('Content-Type', 'image/svg+xml');
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(svg);
  });
  route('get', '/certificados/verificar/:codigo', async (req, res) => {
    res.json(await capacitaciones.verificar(req.params.codigo));
  });
}
