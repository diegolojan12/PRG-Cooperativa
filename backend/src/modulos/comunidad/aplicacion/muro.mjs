/** Muro, comentarios, reacciones y contenido oficial (HU-047 a HU-049). Todo texto pasa antes por `moderar`. */
import { fail, now, text } from '../../../comun/entrada.mjs';
import {
  CATEGORIAS_OFICIALES, ENLACES_OFICIALES, MOTIVOS_REPORTE, MURO, PUBLICACIONES_DEMO, diasDeFijacion, firma, tipoDeImagen,
} from '../dominio/muro.mjs';

const DIA = 86_400_000;
const NO_EXISTE = { publicacion: 'No se encontró la publicación.', comentario: 'No se encontró el comentario.' };

const vista = (p) => ({
  id: p.id,
  autor: p.oficial ? 'Cooperativa Padre Julián Lorente' : firma(p.autorNombre),
  oficial: p.oficial,
  categoria: p.categoria,
  titulo: p.titulo,
  texto: p.texto,
  imagenId: p.imagenId,
  portada: p.portada,
  enlace: p.enlace,
  enlaceTexto: ENLACES_OFICIALES[p.enlace] ?? null,
  fijada: Boolean(p.fijada),
  fijadaHasta: p.fijada ? p.fijadaHasta : null,
  creadoEn: p.creadoEn,
  editada: Boolean(p.actualizadoEn),
  meGusta: p.meGusta,
  reportada: p.reportada,
  mia: p.mia,
  reacciones: p.reacciones,
  comentarios: p.comentarios,
});

/** Busca contenido no eliminado; `activo` exige además que no esté en revisión. Lo comparte la moderación. */
export function crearLectura(muro) {
  const leer = async (tipo, id, tx, opciones = {}) => (await muro.porId(tipo, id, tx, opciones)) ?? fail(NO_EXISTE[tipo], 404);
  async function activo(tipo, id, tx, opciones = {}) {
    const fila = await leer(tipo, id, tx, opciones);
    if (fila.estado !== 'ACTIVA') fail('Este contenido está en revisión.', 409);
    if (tipo === 'comentario') await activo('publicacion', fila.publicacionId, tx);
    return fila;
  }
  return { leer, activo };
}

/**
 * @param {{ muro: import('./puertos.mjs').RepositorioMuro, moderar: import('./puertos.mjs').Moderar,
 *   transaccion: import('./puertos.mjs').Transaccion, registrar: import('./puertos.mjs').Registrar,
 *   imagenPropia: import('./puertos.mjs').ImagenPropia, guardarArchivo: import('./puertos.mjs').GuardarArchivo,
 *   esGestion: (usuario: object) => boolean }} puertos
 */
export function crearMuro({ muro, moderar, transaccion, registrar, imagenPropia, guardarArchivo, esGestion }) {
  const { leer, activo } = crearLectura(muro);
  const mirada = (usuario) => ({ usuarioId: usuario.id, ahora: now() });
  const devolver = async (id, usuario) => vista(await muro.vista(mirada(usuario), id));
  const nombreDe = (p) => p.titulo || 'Publicación de la comunidad';
  /** RF-26-5 y RF-27-3: solo su autor. */
  const exigirAutor = (fila, usuario) => {
    if (fila.autorId !== usuario.id) fail('Solo su autor puede hacer este cambio.', 403);
  };
  /** @param {import('./puertos.mjs').Publicacion|null} [previa] la publicación que se edita */
  async function contenido(actor, entrada, previa = null) {
    const texto = await moderar(actor, 'publicacion', entrada.texto);
    const imagenId = entrada.imagenId ?? null;
    if (imagenId !== previa?.imagenId) await imagenPropia(imagenId, actor.usuario.id);
    if (!esGestion(actor.usuario)) return { oficial: false, categoria: 'COMUNIDAD', titulo: '', texto, imagenId, enlace: null };
    // RF-26-4: lo que publica el equipo de gestión siempre es oficial.
    const titulo = text(entrada.titulo, 80, 'titulo');
    if (titulo.length < 3) fail('Escribe un título.', 400, { titulo: 'Usa entre 3 y 80 caracteres.' });
    await moderar(actor, 'publicacion', titulo);
    const categoria = String(entrada.categoria ?? '');
    if (!Object.hasOwn(CATEGORIAS_OFICIALES, categoria)) fail('Elige una categoría.', 400, { categoria: 'Elige una categoría de la lista.' });
    const enlace = entrada.enlace ? String(entrada.enlace) : null;
    if (enlace && !Object.hasOwn(ENLACES_OFICIALES, enlace)) fail('Elige una sección.', 400, { enlace: 'Elige una sección de la lista.' });
    return { oficial: true, categoria, titulo, texto, imagenId, enlace };
  }

  return {
    async listar(usuario, pedida, pagina) {
      const categoria = pedida === 'COMUNIDAD' || Object.hasOwn(CATEGORIAS_OFICIALES, pedida) ? pedida : null;
      const { total, filas } = await muro.listar(mirada(usuario), categoria, MURO.POR_PAGINA, (pagina - 1) * MURO.POR_PAGINA);
      return {
        items: filas.map(vista),
        total,
        pagina,
        porPagina: MURO.POR_PAGINA,
        motivos: MOTIVOS_REPORTE,
        gestion: esGestion(usuario),
        modera: usuario.esAdmin,
        ...(esGestion(usuario) ? { categorias: CATEGORIAS_OFICIALES, enlaces: ENLACES_OFICIALES } : {}),
      };
    },
    /** Publicaciones oficiales con más interacción en los últimos 30 días. */
    async tendencias(usuario) {
      const filas = await muro.oficialesDesde(mirada(usuario), new Date(Date.now() - 30 * DIA).toISOString(), 100);
      const interaccion = (p) => p.reacciones + p.comentarios;
      return filas.map(vista).toSorted((a, b) => interaccion(b) - interaccion(a)).slice(0, 3);
    },
    async publicar(actor, entrada) {
      const p = await contenido(actor, entrada);
      const id = await muro.crear(actor.usuario.id, p, now());
      await registrar(actor, 'Publicación creada', nombreDe(p), undefined, { objetivoId: id });
      return devolver(id, actor.usuario);
    },
    async subirImagen(usuario, datos) {
      const [tipo, extension] = tipoDeImagen(datos);
      const { id } = await guardarArchivo({ nombre: 'imagen.' + extension, tipo, extension, datos }, usuario.id);
      return { id };
    },
    async editar(actor, id, entrada) {
      const actual = await activo('publicacion', id);
      exigirAutor(actual, actor.usuario);
      const p = await contenido(actor, entrada, actual);
      await muro.editar(id, p, now());
      await registrar(actor, 'Publicación editada', nombreDe(p), undefined, { objetivoId: id });
      return devolver(id, actor.usuario);
    },
    async eliminar(actor, tipo, id) {
      const fila = await leer(tipo, id);
      exigirAutor(fila, actor.usuario);
      await muro.cambiarEstado(tipo, id, 'ELIMINADA');
      if (tipo === 'comentario') await registrar(actor, 'Comentario eliminado', 'En la publicación ' + fila.publicacionId, undefined, { objetivoId: id });
      else await registrar(actor, 'Publicación eliminada', nombreDe(fila), undefined, { objetivoId: id });
    },
    /** RF-29: fija contenido oficial; `dias: 0` lo suelta. */
    async fijar(actor, id, pedidos) {
      if (!esGestion(actor.usuario)) fail('Esta acción es para el equipo que administra el contenido.', 403);
      const dias = pedidos === 0 ? 0 : diasDeFijacion(pedidos);
      await transaccion(async (tx) => {
        const otras = await muro.otrasFijadas(id, now(), tx);
        const p = await activo('publicacion', id, tx, { bloquear: true });
        if (!p.oficial) fail('Solo se fijan las publicaciones oficiales.', 409);
        if (dias && otras >= MURO.FIJADAS_MAX)
          fail('Ya hay ' + MURO.FIJADAS_MAX + ' publicaciones fijadas. Suelta una para fijar otra.', 409);
        await muro.fijar(id, dias ? new Date(Date.now() + dias * DIA).toISOString() : null, tx);
        await registrar(actor, dias ? 'Publicación fijada' : 'Publicación soltada', p.titulo + (dias ? ' · ' + dias + ' día(s)' : ''), tx, { objetivoId: id });
      });
      return devolver(id, actor.usuario);
    },

    /* ---------- Comentarios y reacciones ---------- */
    async comentarios(usuario, id) {
      await activo('publicacion', id);
      return (await muro.comentarios(id, usuario.id, 200)).map(({ nombre, ...c }) => ({ ...c, autor: firma(nombre) }));
    },
    async comentar(actor, id, entrada) {
      await activo('publicacion', id);
      const texto = await moderar(actor, 'comentario', entrada);
      const fila = await muro.comentar(id, actor.usuario.id, texto, now());
      await registrar(actor, 'Comentario creado', 'En la publicación ' + id, undefined, { objetivoId: fila.id });
      return { ...fila, autor: firma(actor.usuario.nombre), mio: true, reportado: false };
    },
    async reaccionar(usuario, id, meGusta) {
      if (typeof meGusta !== 'boolean') fail('Indica si te gusta la publicación.');
      await activo('publicacion', id);
      return { meGusta, reacciones: await muro.reaccionar(id, usuario.id, meGusta, now()) };
    },

    async sembrar() {
      if (await muro.hayPublicaciones()) return;
      const gestor = await muro.primerGestor();
      if (!gestor) return;
      for (const [i, p] of PUBLICACIONES_DEMO.entries())
        await muro.crear(gestor, { ...p, oficial: true }, new Date(Date.now() - (PUBLICACIONES_DEMO.length - i) * 3_600_000).toISOString());
    },
  };
}
