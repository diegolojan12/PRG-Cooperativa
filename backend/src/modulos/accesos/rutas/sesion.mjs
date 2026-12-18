/** La sesión en HTTP: cookie y guardias que usan las rutas de todos los módulos. */
const COOKIE = 'suma_session';

export function crearGuardias(sesion) {
  const readToken = (req) =>
    (req.headers.cookie || '').split(';').map((x) => x.trim()).find((x) => x.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  const current = (req, modulo, renovar = true) => sesion.autenticar(readToken(req), modulo, renovar);
  return {
    readToken, current,
    esGestion: sesion.esGestion,
    esParticipante: sesion.esParticipante,
    participa: sesion.participa,
    admin: async (req, modulo) => sesion.exigirAdmin(await current(req, modulo)),
    gestor: async (req, modulo) => sesion.exigirGestor(await current(req, modulo)),
    participante: async (req, modulo) => sesion.exigirParticipante(await current(req, modulo)),
    /** Entrega la cookie de la sesión recién abierta y devuelve el perfil. */
    entregar(res, { token, perfil }) {
      res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' });
      return perfil;
    },
    olvidar: (res) => res.clearCookie(COOKIE, { path: '/' }),
  };
}
