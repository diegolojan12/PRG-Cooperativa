/** Capacitaciones por módulos, evaluaciones y certificados (HU-039, HU-040 · RF-21, RF-22). */
import { fail, json, nombreDePila, now } from '../../../comun/entrada.mjs';
import {
  Capacitacion, Certificado, Evaluacion, PREGUNTAS_ENCUESTA, TEMAS, TIPOS_MATERIAL, TIPOS_PREGUNTA,
} from '../dominio/aprendizaje.mjs';
import { barajar } from '../dominio/barajar.mjs';

const ESTADOS = { PUBLICADA: 'Capacitación publicada', INACTIVA: 'Capacitación desactivada', BORRADOR: 'Capacitación en borrador' };
const conPreguntas = (p) => ({ ...p, opciones: json(p.opciones), correctas: json(p.correctas) });
const calificables = (lista) => lista.filter((p) => p.tipo !== 'ABIERTA').length;
const sinRespuestas = ({ correctas: _c, explicacion: _e, ...p }) => p;
const faltantes = (c) =>
  Capacitacion.faltantesParaPublicar(
    c.modulos.map((m) => ({ titulo: m.titulo, lecciones: m.lecciones.length, preguntas: calificables(m.preguntas) })),
    calificables(c.final),
  );
/** Avance: lecciones + evaluaciones de módulo + prueba final. */
const progresoDe = (c, ins, certificado) => {
  if (!ins) return { completadas: [], modulosAprobados: [], finalAprobado: Boolean(certificado), porcentaje: certificado ? 100 : 0 };
  const pasos = c.modulos.reduce((n, m) => n + m.lecciones.length, 0) + c.modulos.length + 1;
  const validas = new Set(c.materiales.map((m) => m.id));
  const hechas = ins.completadas.filter((x) => validas.has(x)).length + ins.modulosAprobados.length + (certificado ? 1 : 0);
  return {
    completadas: ins.completadas,
    modulosAprobados: ins.modulosAprobados,
    finalAprobado: Boolean(certificado),
    porcentaje: certificado ? 100 : Math.min(99, Math.round((hechas / pasos) * 100)),
  };
};
const moduloDesbloqueado = (c, ins, moduloId) => {
  const i = c.modulos.findIndex((m) => m.id === moduloId);
  return i === 0 || (i > 0 && ins.modulosAprobados.includes(c.modulos[i - 1].id));
};

/**
 * @param {{ capacitaciones: import('./puertos.mjs').RepositorioCapacitaciones, transaccion: import('./puertos.mjs').Transaccion,
 *   registrar: import('./puertos.mjs').Registrar, parametros: import('./puertos.mjs').Parametros,
 *   acreditar: import('./puertos.mjs').Acreditar, personas: import('./puertos.mjs').Personas,
 *   valoracionDe: import('./puertos.mjs').ValoracionDe, certificadoPdf: import('./puertos.mjs').CertificadoPdf,
 *   codigoQr: import('./puertos.mjs').CodigoQr, sitio: string }} puertos
 */
export function crearCapacitaciones({ capacitaciones, transaccion, registrar, parametros, acreditar, personas, valoracionDe, certificadoPdf, codigoQr, sitio }) {
  async function cargar(id, tx) {
    const todo = (await capacitaciones.completa(id, tx)) ?? fail('No se encontró la capacitación.', 404);
    const { capacitacion: c, modulos, materiales } = todo;
    const preguntas = todo.preguntas.map(conPreguntas);
    return {
      ...c,
      aprendizajes: json(c.aprendizajes),
      requisitos: json(c.requisitos),
      modulos: modulos.map((m) => ({ ...m, lecciones: materiales.filter((x) => x.moduloId === m.id), preguntas: preguntas.filter((p) => p.moduloId === m.id) })),
      final: preguntas.filter((p) => !p.moduloId),
      materiales,
      preguntas,
    };
  }
  async function inscripcion(usuarioId, id, tx, opciones) {
    const i = await capacitaciones.inscripcion(usuarioId, id, tx, opciones);
    return i ? { ...i, completadas: json(i.completadas), modulosAprobados: json(i.modulosAprobados) } : null;
  }
  const puntosPorCapacitacion = async (tx) => Number((await parametros(['puntosCapacitacion'], tx)).puntosCapacitacion ?? 0);
  const verificarEn = (codigo) => new URL('/verificar-certificado?c=' + codigo, sitio).href;
  /** Quita una parte de la capacitación y lo deja en la bitácora. */
  const cambio = (accion, hacer, nombre, mensaje) => async (actor, id, ...resto) => {
    const fila = (await hacer(id, ...resto)) ?? fail(mensaje, 404);
    await registrar(actor, accion, nombre(fila, ...resto), undefined, { objetivoId: id });
    return fila;
  };

  return {
    cargar,
    async catalogo(usuario, gestion, pagina) {
      if (gestion) return { gestion: true, items: await capacitaciones.todas(), temas: TEMAS, tiposMaterial: TIPOS_MATERIAL, tiposPregunta: TIPOS_PREGUNTA };
      const por = Capacitacion.POR_PAGINA;
      const { total, filas } = await capacitaciones.catalogo(usuario.id, por, (pagina - 1) * por);
      const valoracion = await valoracionDe('CAPACITACION', filas.map((c) => c.id));
      const items = [];
      for (const c of filas) {
        let porcentaje = c.certificado ? 100 : 0;
        if (c.inscrito && !c.certificado) porcentaje = progresoDe(await cargar(c.id), await inscripcion(usuario.id, c.id), null).porcentaje;
        items.push({ ...c, valoracion: valoracion(c.id), porcentaje });
      }
      return { gestion: false, items, total, pagina, porPagina: por, puntos: await puntosPorCapacitacion() };
    },
    async ver(usuario, gestion, id) {
      const c = await cargar(id);
      if (gestion) return { ...c, faltan: faltantes(c) };
      if (c.estado !== 'PUBLICADA') fail('Esta capacitación no está disponible.', 404);
      const ins = await inscripcion(usuario.id, c.id);
      const certificado = await capacitaciones.certificado(usuario.id, c.id);
      const abierto = Boolean(ins);
      // Sin inscripción solo se ve el temario; el contenido y las preguntas, al inscribirse.
      const leccion = (m) =>
        abierto
          ? { id: m.id, tipo: m.tipo, titulo: m.titulo, minutos: m.minutos, url: m.url, archivoId: m.archivoId, archivoNombre: m.archivoNombre,
            archivoTipo: m.archivoTipo, contenido: m.contenido, transcripcion: m.transcripcion }
          : { id: m.id, tipo: m.tipo, titulo: m.titulo, minutos: m.minutos };
      const preguntas = (lista) => (abierto ? (c.aleatorio ? barajar(lista) : lista).map(sinRespuestas) : []);
      const contar = (tipo) => c.materiales.filter((m) => m.tipo === tipo).length;
      return {
        id: c.id, titulo: c.titulo, descripcion: c.descripcion, tema: c.tema, nivel: c.nivel, portada: c.portada,
        duracionMin: c.duracionMin, puntajeMinimo: c.puntajeMinimo, aprendizajes: c.aprendizajes, requisitos: c.requisitos,
        mostrarRespuestas: c.mostrarRespuestas,
        valoracion: (await valoracionDe('CAPACITACION', [c.id]))(c.id),
        estudiantes: await capacitaciones.estudiantes(c.id),
        puntos: await puntosPorCapacitacion(),
        incluye: { videos: contar('VIDEO'), lecturas: contar('TEXTO'), descargables: contar('PDF'), enlaces: contar('ENLACE'), evaluaciones: c.modulos.length },
        modulos: c.modulos.map((m) => ({
          id: m.id, titulo: m.titulo, descripcion: m.descripcion,
          minutos: m.lecciones.reduce((n, x) => n + x.minutos, 0),
          lecciones: m.lecciones.map(leccion),
          numPreguntas: m.preguntas.length,
          preguntas: preguntas(m.preguntas),
        })),
        final: { numPreguntas: c.final.length, preguntas: preguntas(c.final) },
        inscrito: abierto,
        progreso: progresoDe(c, ins, certificado),
        certificado: certificado ?? null,
        valorada: await capacitaciones.valorada(c.id, usuario.id),
        encuesta: PREGUNTAS_ENCUESTA,
      };
    },
    /** @returns true si es una inscripción nueva */
    async inscribirse(actor, id) {
      const c = (await capacitaciones.publicada(id)) ?? fail('Esta capacitación no está disponible.', 404);
      const nueva = await capacitaciones.inscribir(id, actor.usuario.id, now());
      if (nueva) await registrar(actor, 'Inscripción a capacitación', c.titulo, undefined, { objetivoId: id });
      return nueva;
    },
    completarLeccion: (usuario, id, leccionId) =>
      transaccion(async (tx) => {
        const c = await cargar(id, tx);
        const ins = (await inscripcion(usuario.id, id, tx, { bloquear: true })) ?? fail('Primero inscríbete en la capacitación.', 409);
        const leccion = c.materiales.find((m) => m.id === leccionId) ?? fail('No se encontró la lección.', 404);
        if (!moduloDesbloqueado(c, ins, leccion.moduloId)) fail('Aprueba el módulo anterior para continuar.', 409);
        if (!ins.completadas.includes(leccionId)) ins.completadas.push(leccionId);
        await capacitaciones.guardarAvance(id, usuario.id, ins, now(), tx);
        return progresoDe(c, ins, await capacitaciones.certificado(usuario.id, id, tx));
      }),

    /* ---------- Gestión del equipo ---------- */
    async crear(actor, entrada) {
      const c = Capacitacion.validar(entrada);
      const fila = await capacitaciones.crear(c, actor.usuario.id, now());
      await registrar(actor, 'Capacitación creada', c.titulo, undefined, { objetivoId: fila.id });
      return fila;
    },
    async editar(actor, id, entrada) {
      const c = Capacitacion.validar(entrada);
      const fila = (await capacitaciones.editar(id, c, now())) ?? fail('No se encontró la capacitación.', 404);
      await registrar(actor, 'Capacitación editada', c.titulo, undefined, { objetivoId: fila.id });
      return fila;
    },
    async cambiarEstado(actor, id, { estado, revisado }) {
      if (!Capacitacion.ESTADOS.includes(estado)) fail('Elige un estado válido.');
      const c = await cargar(id);
      if (estado === 'PUBLICADA') {
        const faltan = faltantes(c);
        if (faltan.length) fail('Para publicar falta ' + faltan.join(', ') + '.', 409);
        // Borrador hecho con IA: el gestor confirma que revisó cada lección y pregunta.
        if (c.generadoIA && revisado !== true)
          fail('Esta capacitación se generó con IA. Confirma que revisaste su contenido antes de publicarla.', 409, { revisado: 'Confirma la revisión.' });
      }
      const fila = await capacitaciones.cambiarEstado(id, estado, now());
      await registrar(actor, ESTADOS[estado], c.titulo, undefined, { objetivoId: id });
      return fila;
    },
    async agregarModulo(actor, id, entrada) {
      const m = Capacitacion.validarModulo(entrada);
      await cargar(id);
      const fila = await capacitaciones.agregarModulo(id, m, now());
      await registrar(actor, 'Módulo agregado', m.titulo, undefined, { objetivoId: id });
      return fila;
    },
    async editarModulo(actor, id, moduloId, entrada) {
      const m = Capacitacion.validarModulo(entrada);
      const fila = (await capacitaciones.editarModulo(id, moduloId, m)) ?? fail('No se encontró el módulo.', 404);
      await registrar(actor, 'Módulo editado', m.titulo, undefined, { objetivoId: fila.capacitacionId });
      return fila;
    },
    quitarModulo: cambio('Módulo eliminado', (id, parte) => capacitaciones.quitarModulo(id, parte), (f) => f.titulo, 'No se encontró el módulo.'),
    async agregarLeccion(actor, id, entrada) {
      const m = Capacitacion.validarMaterial(entrada);
      await cargar(id);
      const moduloId = Number(entrada.moduloId);
      const modulo = Number.isSafeInteger(moduloId) ? await capacitaciones.modulo(id, moduloId) : null;
      if (!modulo) fail('Elige el módulo de la lección.', 400, { moduloId: 'Elige un módulo.' });
      if (m.archivoId && !(await capacitaciones.archivoExiste(m.archivoId))) fail('No se encontró el archivo.', 404);
      const fila = await capacitaciones.agregarLeccion(id, modulo.id, m, now());
      await registrar(actor, 'Lección agregada', m.titulo, undefined, { objetivoId: id });
      return fila;
    },
    quitarLeccion: cambio('Lección eliminada', (id, parte) => capacitaciones.quitarLeccion(id, parte), (f) => f.titulo, 'No se encontró la lección.'),
    async agregarPregunta(actor, id, entrada) {
      const p = Capacitacion.validarPregunta(entrada);
      await cargar(id);
      // Sin módulo, la pregunta va a la prueba final.
      const enModulo = entrada.moduloId !== undefined && entrada.moduloId !== null && entrada.moduloId !== '';
      const moduloId = Number(entrada.moduloId);
      const modulo = enModulo && Number.isSafeInteger(moduloId) ? await capacitaciones.modulo(id, moduloId) : null;
      if (enModulo && !modulo) fail('No se encontró el módulo.', 404);
      const fila = await capacitaciones.agregarPregunta(id, modulo?.id ?? null, p, now());
      await registrar(actor, 'Pregunta de evaluación agregada', p.enunciado.slice(0, 80), undefined, { objetivoId: id });
      return { ...fila, opciones: p.opciones, correctas: p.correctas };
    },
    quitarPregunta: cambio('Pregunta de evaluación eliminada', (id, parte) => capacitaciones.quitarPregunta(id, parte), (f) => f.enunciado.slice(0, 80), 'No se encontró la pregunta.'),

    /**
     * RF-22: evaluación de un módulo (moduloId) o prueba final (sin moduloId). Intentos ilimitados.
     * Si no aprueba, solo ve su puntaje (y en la final, los temas a revisar); al aprobar, las respuestas.
     */
    async intentar(usuario, id, { respuestas, moduloId: pedido }) {
      if (!respuestas || typeof respuestas !== 'object' || Array.isArray(respuestas)) fail('Envía tus respuestas.');
      return transaccion(async (tx) => {
        await personas.bloquear(usuario.id, tx);
        const c = await cargar(id, tx);
        if (c.estado !== 'PUBLICADA') fail('Esta capacitación no está disponible.', 404);
        const ins = (await inscripcion(usuario.id, id, tx, { bloquear: true })) ?? fail('Primero inscríbete en la capacitación.', 409);
        const moduloId = pedido === undefined || pedido === null ? null : Number(pedido);
        const modulo = moduloId === null ? null : c.modulos.find((m) => m.id === moduloId);
        if (moduloId !== null && !modulo) fail('No se encontró el módulo.', 404);
        if (modulo) {
          if (!moduloDesbloqueado(c, ins, modulo.id)) fail('Aprueba el módulo anterior para continuar.', 409);
          if (modulo.lecciones.some((l) => !ins.completadas.includes(l.id))) fail('Completa las lecciones del módulo antes de la evaluación.', 409);
        } else if (c.modulos.some((m) => !ins.modulosAprobados.includes(m.id))) fail('Aprueba todos los módulos antes de la prueba final.', 409);
        const preguntas = modulo ? modulo.preguntas : c.final;
        const r = Evaluacion.calificar(preguntas, respuestas, c.puntajeMinimo);
        const fecha = now();
        await capacitaciones.registrarIntento({ id, moduloId: modulo?.id ?? null, usuarioId: usuario.id, respuestas, ...r, fecha }, tx);
        let certificado = null;
        let puntos = 0;
        if (r.aprobado && modulo && !ins.modulosAprobados.includes(modulo.id)) {
          ins.modulosAprobados.push(modulo.id);
          await capacitaciones.guardarAvance(id, usuario.id, ins, fecha, tx);
        }
        if (r.aprobado && !modulo) {
          const nuevo = await capacitaciones.certificar({ codigo: Certificado.codigo(), usuarioId: usuario.id, id, puntaje: r.puntaje, fecha }, tx);
          certificado = await capacitaciones.certificado(usuario.id, id, tx);
          // RF-22-3: los puntos solo en la primera aprobación.
          if (nuevo) {
            puntos = await puntosPorCapacitacion(tx);
            await acreditar('CAPACITACION', id, usuario.id, tx, { detalle: 'Capacitación aprobada: ' + c.titulo });
          }
        }
        const explicaciones = Object.fromEntries(preguntas.map((p) => [p.id, p.explicacion]));
        return {
          moduloId: modulo?.id ?? null,
          puntaje: r.puntaje, minimo: c.puntajeMinimo, aprobado: r.aprobado, aciertos: r.aciertos, total: r.total,
          temasRevisar: !modulo && !r.aprobado ? r.temasRevisar : [],
          puntos, certificado,
          detalle: r.aprobado && c.mostrarRespuestas ? r.detalle.map((d) => ({ ...d, explicacion: explicaciones[d.id] ?? '' })) : undefined,
          progreso: progresoDe(c, ins, certificado),
        };
      });
    },

    /* ---------- Certificados ---------- */
    certificados: async (usuario) => ({ items: (await capacitaciones.certificadosDe(usuario.id)).map((x) => ({ ...x, puntaje: Number(x.puntaje) })) }),
    async pdf(usuario, codigo) {
      const x = (await capacitaciones.certificadoDe(String(codigo).slice(0, 40), usuario.id)) ?? fail('No se encontró el certificado.', 404);
      const fecha = new Date(x.fecha).toLocaleDateString('es-EC', { timeZone: 'America/Guayaquil', day: 'numeric', month: 'long', year: 'numeric' });
      return {
        nombre: 'certificado-' + x.codigo + '.pdf',
        contenido: certificadoPdf({ nombre: x.nombre, capacitacion: x.titulo, fecha, codigo: x.codigo, puntaje: x.puntaje, verificarEn: verificarEn(x.codigo) }),
      };
    },
    /** QR del certificado: abre la página pública de verificación (el código ya es público en el certificado). */
    async qr(pedido) {
      const codigo = String(pedido).trim().toUpperCase();
      if (!/^SUMA-[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(codigo)) fail('Código no válido.', 404);
      return codigoQr(verificarEn(codigo));
    },
    async verificar(pedido) {
      const codigo = String(pedido).trim().toUpperCase().slice(0, 40);
      const x = await capacitaciones.porCodigo(codigo);
      return x ? { valido: true, codigo, nombre: nombreDePila(x.nombre), capacitacion: x.titulo, fecha: x.fecha } : { valido: false, codigo };
    },
  };
}
