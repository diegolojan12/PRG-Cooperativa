/**
 * Sprint 4 · Trivia, capacitaciones, talleres y encuestas (HU-037 a HU-043, HU-061).
 * Reglas puras: no tocan la base de datos.
 */
import { randomBytes } from 'node:crypto';
import { errorDeDominio } from '../../../comun/dominio/errores.mjs';

/** @type {(mensaje: string, campos?: object, estado?: number) => never} */
const fallo = (mensaje, campos, estado = 400) => {
  throw errorDeDominio(mensaje, estado, campos);
};
const entero = (valor) => (typeof valor === 'string' && /^-?\d+$/.test(valor.trim()) ? Number(valor) : valor);
const textoPlano = (valor, max, campo, min = 1) => {
  const texto = typeof valor === 'string' ? valor.trim() : '';
  if (texto.length < min || texto.length > max)
    fallo('Revisa el campo ' + campo + '.', { [campo]: `Usa entre ${min} y ${max} caracteres.` });
  if (/<\s*\/?\s*[a-z!]/i.test(texto) || /\b(script|javascript):/i.test(texto))
    fallo('No se permiten etiquetas HTML ni código.', { [campo]: 'Escribe solo texto.' });
  return texto;
};

/* ---------- HU-037 / HU-038: trivia (RF-19, RF-20) ---------- */
export const TEMAS = Object.freeze(['Ahorro', 'Crédito', 'Presupuesto', 'Inversión']);
export const DIFICULTADES = Object.freeze(['Básico', 'Intermedio', 'Avanzado']);
export class PreguntaTrivia {
  /** RF-19-1 / RF-19-2: de 2 a 4 opciones, exactamente 1 correcta, tema y dificultad. */
  static validar(datos) {
    const enunciado = textoPlano(datos?.enunciado, 300, 'enunciado', 10);
    if (!Array.isArray(datos?.opciones) || datos.opciones.length < 2 || datos.opciones.length > 4)
      fallo('Cada pregunta tiene de 2 a 4 opciones.', { opciones: 'Escribe entre 2 y 4 opciones.' });
    const opciones = datos.opciones.map((o, i) => textoPlano(o, 150, 'opcion' + (i + 1)));
    const correcta = entero(datos?.correcta);
    if (!Number.isInteger(correcta) || correcta < 0 || correcta >= opciones.length)
      fallo('Marca exactamente 1 opción correcta.', { correcta: 'Elige cuál es la respuesta correcta.' });
    if (!TEMAS.includes(datos?.tema)) fallo('Elige el tema.', { tema: 'Ahorro, Crédito, Presupuesto o Inversión.' });
    if (!DIFICULTADES.includes(datos?.dificultad))
      fallo('Elige la dificultad.', { dificultad: 'Básico, Intermedio o Avanzado.' });
    const explicacion = textoPlano(datos?.explicacion ?? '', 300, 'explicacion', 0);
    return { enunciado, opciones, correcta, tema: datos.tema, dificultad: datos.dificultad, explicacion };
  }
}
export class PartidaTrivia {
  static PREGUNTAS = 10; // RF-20-2
  static SEGUNDOS = 30; // RF-20-3
  static GRACIA_MS = 2_000; // latencia de red tolerada
  static MAX_DIA = 3; // RF-20-1
  /** Puntos de la partida: proporcionales a los aciertos sobre el parámetro puntosTrivia. */
  static puntos(aciertos, total, puntosTrivia) {
    return total ? Math.round((aciertos / total) * Number(puntosTrivia || 0)) : 0;
  }
  /** RF-20-3: fuera de tiempo cuenta como incorrecta. */
  static aTiempo(entregadaEn, respondidaEn) {
    return respondidaEn - entregadaEn <= this.SEGUNDOS * 1000 + this.GRACIA_MS;
  }
}

/* ---------- HU-039 / HU-040: capacitaciones (RF-21, RF-22) ---------- */
export const TIPOS_PREGUNTA = Object.freeze({
  UNICA: 'Opción única',
  MULTIPLE: 'Selección múltiple',
  VF: 'Verdadero o falso',
  ABIERTA: 'Respuesta abierta',
});
export const TIPOS_MATERIAL = Object.freeze({ VIDEO: 'Video', PDF: 'Documento PDF', ENLACE: 'Enlace', TEXTO: 'Lectura' });
export const ARCHIVO_MAX_BYTES = 50 * 1024 * 1024; // RF-21-1
export const TIPOS_ARCHIVO = Object.freeze({
  'application/pdf': 'pdf',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'image/png': 'png',
  'image/jpeg': 'jpg',
});
export const NIVELES_CURSO = Object.freeze(['Básico', 'Intermedio', 'Avanzado']);
/** Portada: imagen propia de la plataforma (/portadas/...), archivo subido o enlace https. */
export const validarPortada = (valor) => {
  if (valor === undefined || valor === null || valor === '') return null;
  const v = String(valor).trim();
  if (v.length > 300 || !/^(\/portadas\/[\w.-]+\.(svg|png|jpg|webp)|\/api\/v1\/archivos\/\d+|https:\/\/[^\s<>"]+)$/i.test(v))
    fallo('La portada debe ser una imagen subida a la plataforma.', { portada: 'Sube una imagen PNG o JPG.' });
  return v;
};
const listaTextos = (valor, maxItems, maxLargo, campo) => {
  const lista = Array.isArray(valor) ? valor : [];
  if (lista.length > maxItems) fallo(`Máximo ${maxItems} elementos.`, { [campo]: `Usa hasta ${maxItems} elementos.` });
  return lista.map((t) => textoPlano(t, maxLargo, campo, 3));
};
/** Enlace https o ruta de un recurso propio de la plataforma (/recursos/...). */
const enlaceValido = (url) => /^(https:\/\/[^\s<>"]+|\/recursos\/[\w.-]+)$/i.test(url) && url.length <= 500;

export class Capacitacion {
  static ESTADOS = Object.freeze(['BORRADOR', 'PUBLICADA', 'INACTIVA']);
  static MIN_PREGUNTAS_FINAL = 5; // RF-21-2: prueba final con al menos 5 preguntas calificables
  static POR_PAGINA = 10; // RF-21-3

  static validar(datos) {
    const titulo = textoPlano(datos?.titulo, 100, 'titulo', 5);
    const descripcion = textoPlano(datos?.descripcion ?? '', 600, 'descripcion', 0);
    const tema = TEMAS.includes(datos?.tema) ? datos.tema : fallo('Elige el tema.', { tema: 'Elige un tema.' });
    const minimo = entero(datos?.puntajeMinimo ?? 70);
    if (!Number.isInteger(minimo) || minimo < 50 || minimo > 100)
      fallo('El puntaje mínimo va de 50 a 100 %.', { puntajeMinimo: 'Usa un valor de 50 a 100.' });
    const duracion = entero(datos?.duracionMin ?? 30);
    if (!Number.isInteger(duracion) || duracion < 5 || duracion > 600)
      fallo('La duración va de 5 a 600 minutos.', { duracionMin: 'Usa un valor de 5 a 600.' });
    const nivel = NIVELES_CURSO.includes(datos?.nivel) ? datos.nivel : 'Básico';
    return {
      titulo, descripcion, tema, puntajeMinimo: minimo, duracionMin: duracion, nivel,
      aleatorio: datos?.aleatorio === true,
      mostrarRespuestas: datos?.mostrarRespuestas !== false,
      portada: validarPortada(datos?.portada),
      aprendizajes: listaTextos(datos?.aprendizajes, 8, 120, 'aprendizajes'),
      requisitos: listaTextos(datos?.requisitos, 6, 120, 'requisitos'),
    };
  }
  static validarModulo(datos) {
    return {
      titulo: textoPlano(datos?.titulo, 100, 'titulo', 3),
      descripcion: textoPlano(datos?.descripcion ?? '', 300, 'descripcion', 0),
    };
  }
  static validarMaterial(datos) {
    if (!Object.hasOwn(TIPOS_MATERIAL, datos?.tipo)) fallo('Elige el tipo de material.', { tipo: 'Elige un tipo.' });
    const titulo = textoPlano(datos?.titulo, 120, 'titulo', 3);
    let url = null;
    let contenido = null;
    const archivoId = Number.isSafeInteger(datos?.archivoId) ? datos.archivoId : null;
    if (datos.tipo === 'TEXTO') contenido = textoPlano(datos?.contenido, 12000, 'contenido', 20);
    else if (!archivoId) {
      url = typeof datos?.url === 'string' ? datos.url.trim() : '';
      if (!enlaceValido(url))
        fallo('Escribe un enlace https válido o adjunta un archivo.', { url: 'Ejemplo: https://www.youtube.com/watch?v=...' });
    }
    const transcripcion = textoPlano(datos?.transcripcion ?? '', 8000, 'transcripcion', 0);
    if (datos.tipo === 'VIDEO' && !transcripcion)
      fallo('Los videos necesitan transcripción o subtítulos (accesibilidad).', {
        transcripcion: 'Agrega la transcripción del video.',
      });
    const minutos = entero(datos?.minutos ?? 5);
    if (!Number.isInteger(minutos) || minutos < 1 || minutos > 180)
      fallo('La duración de la lección va de 1 a 180 minutos.', { minutos: 'Usa un valor de 1 a 180.' });
    return { tipo: datos.tipo, titulo, url, archivoId, contenido, transcripcion, minutos };
  }
  static validarPregunta(datos) {
    if (!Object.hasOwn(TIPOS_PREGUNTA, datos?.tipo)) fallo('Elige el tipo de pregunta.', { tipo: 'Elige un tipo.' });
    const enunciado = textoPlano(datos?.enunciado, 300, 'enunciado', 5);
    const tema = textoPlano(datos?.tema, 60, 'tema', 3);
    const explicacion = textoPlano(datos?.explicacion ?? '', 300, 'explicacion', 0);
    let opciones = [];
    let correctas = [];
    if (datos.tipo === 'VF') {
      opciones = ['Verdadero', 'Falso'];
      correctas = [datos?.correctas?.[0] === 1 ? 1 : 0];
    } else if (datos.tipo !== 'ABIERTA') {
      if (!Array.isArray(datos?.opciones) || datos.opciones.length < 2 || datos.opciones.length > 6)
        fallo('Escribe de 2 a 6 opciones.', { opciones: 'Escribe de 2 a 6 opciones.' });
      opciones = datos.opciones.map((o, i) => textoPlano(o, 150, 'opcion' + (i + 1)));
      correctas = [...new Set(Array.isArray(datos?.correctas) ? datos.correctas : [])]
        .map(entero)
        .filter((n) => Number.isInteger(n) && n >= 0 && n < opciones.length);
      if (datos.tipo === 'UNICA' && correctas.length !== 1)
        fallo('Marca exactamente 1 respuesta correcta.', { correctas: 'Elige una sola correcta.' });
      if (datos.tipo === 'MULTIPLE' && correctas.length < 1)
        fallo('Marca al menos 1 respuesta correcta.', { correctas: 'Elige las correctas.' });
    }
    return { tipo: datos.tipo, enunciado, tema, opciones, correctas, explicacion };
  }
  /**
   * RF-21-2: para publicar, cada módulo necesita al menos 1 lección y 1 pregunta calificable,
   * y la prueba final al menos 5 preguntas calificables.
   */
  static faltantesParaPublicar(modulos, preguntasFinal) {
    const faltan = [];
    if (!modulos.length) faltan.push('al menos 1 módulo');
    for (const m of modulos) {
      if (m.lecciones < 1) faltan.push(`una lección en «${m.titulo}»`);
      if (m.preguntas < 1) faltan.push(`una pregunta de evaluación en «${m.titulo}»`);
    }
    if (preguntasFinal < this.MIN_PREGUNTAS_FINAL)
      faltan.push(this.MIN_PREGUNTAS_FINAL - preguntasFinal + ' pregunta(s) calificable(s) más en la prueba final');
    return faltan;
  }
}
export class Evaluacion {
  /**
   * RF-22-1: califica las preguntas cerradas. Las abiertas no suman ni restan; se guardan para el gestor.
   * Devuelve el puntaje en %, si aprobó y los temas de las preguntas falladas («Temas a revisar»).
   */
  static calificar(preguntas, respuestas, minimo) {
    const cerradas = preguntas.filter((p) => p.tipo !== 'ABIERTA');
    const temas = new Set();
    let aciertos = 0;
    const detalle = preguntas.map((p) => {
      const r = respuestas?.[p.id];
      if (p.tipo === 'ABIERTA') return { id: p.id, abierta: true, texto: typeof r === 'string' ? r.slice(0, 1000) : '' };
      const elegidas = [...new Set((Array.isArray(r) ? r : [r]).map(entero).filter(Number.isInteger))].sort();
      const esperadas = [...p.correctas].sort();
      const correcta = elegidas.length === esperadas.length && elegidas.every((x, i) => x === esperadas[i]);
      if (correcta) aciertos++;
      else temas.add(p.tema);
      return { id: p.id, correcta, elegidas, correctas: p.correctas };
    });
    const puntaje = cerradas.length ? Math.round((aciertos / cerradas.length) * 100) : 0;
    return { puntaje, aprobado: puntaje >= minimo, aciertos, total: cerradas.length, temasRevisar: [...temas], detalle };
  }
}

export class Certificado {
  static codigo() {
    // 10 caracteres legibles (sin 0/O ni 1/I) agrupados: SUMA-XXXXX-XXXXX.
    const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = randomBytes(10);
    const c = [...bytes].map((b) => alfabeto[b % alfabeto.length]).join('');
    return 'SUMA-' + c.slice(0, 5) + '-' + c.slice(5);
  }
}

/* ---------- HU-041 a HU-043: talleres (RF-23 a RF-25) ---------- */
export class Taller {
  static ANULAR_HORAS = 24; // RF-24-3
  static ASISTENCIA_HORAS = 48; // RF-25-3
  static validar(datos, ahora = new Date(), inscritos = 0) {
    const titulo = textoPlano(datos?.titulo, 100, 'titulo', 5);
    const descripcion = textoPlano(datos?.descripcion ?? '', 600, 'descripcion', 0);
    const fecha = typeof datos?.fecha === 'string' ? new Date(datos.fecha) : null;
    if (!fecha || Number.isNaN(+fecha)) fallo('Indica fecha y hora.', { fecha: 'Elige la fecha y la hora del taller.' });
    if (fecha <= ahora) fallo('La fecha del taller debe ser futura.', { fecha: 'Elige una fecha posterior a hoy.' });
    const duracionMin = entero(datos?.duracionMin ?? 60);
    if (!Number.isInteger(duracionMin) || duracionMin < 15 || duracionMin > 480)
      fallo('La duración va de 15 a 480 minutos.', { duracionMin: 'Usa un valor de 15 a 480.' });
    const cupos = entero(datos?.cupos);
    if (!Number.isInteger(cupos) || cupos < 1 || cupos > 1000)
      fallo('Los cupos van de 1 a 1000.', { cupos: 'Usa un número de 1 a 1000.' });
    if (cupos < inscritos)
      fallo('Ya hay ' + inscritos + ' inscritos; los cupos no pueden ser menos.', { cupos: 'Usa al menos ' + inscritos + '.' });
    const modalidad = datos?.modalidad === 'VIRTUAL' ? 'VIRTUAL' : 'PRESENCIAL';
    const lugar = modalidad === 'VIRTUAL' ? textoPlano(datos?.lugar || 'En línea', 120, 'lugar', 3) : textoPlano(datos?.lugar, 120, 'lugar', 3);
    let enlace = null;
    if (datos?.enlace) {
      enlace = String(datos.enlace).trim();
      if (!/^https:\/\/[^\s<>"]+$/i.test(enlace)) fallo('El enlace debe empezar por https://', { enlace: 'Revisa el enlace.' });
    }
    if (modalidad === 'VIRTUAL' && !enlace)
      fallo('Los talleres virtuales necesitan el enlace de la sesión.', { enlace: 'Pega el enlace de Zoom, Meet o Teams.' });
    return {
      titulo, descripcion, fecha: fecha.toISOString(), duracionMin, cupos, lugar, enlace, modalidad,
      facilitador: textoPlano(datos?.facilitador ?? '', 80, 'facilitador', 0),
      agenda: listaTextos(datos?.agenda, 10, 120, 'agenda'),
      portada: validarPortada(datos?.portada),
    };
  }
  static puedeAnular(fecha, ahora = new Date()) {
    return +new Date(fecha) - +ahora > this.ANULAR_HORAS * 3_600_000;
  }
  static puedeMarcarAsistencia(fecha, ahora = new Date()) {
    const inicio = new Date(fecha);
    return ahora >= inicio && +ahora - +inicio <= this.ASISTENCIA_HORAS * 3_600_000;
  }
}

/* ---------- HU-061: encuestas (RF-44) ---------- */
export const PREGUNTAS_ENCUESTA = Object.freeze([
  '¿Qué tan clara fue la actividad?',
  '¿Qué tan útil fue para tus finanzas?',
  '¿Qué tanto la recomendarías?',
]);
export class Valoracion {
  static validar(datos) {
    if (!['CAPACITACION', 'TALLER'].includes(datos?.actividad)) fallo('Actividad no válida.');
    const actividadId = entero(datos?.actividadId);
    if (!Number.isSafeInteger(actividadId) || actividadId < 1) fallo('Actividad no válida.');
    const r = datos?.respuestas;
    if (!Array.isArray(r) || r.length !== PREGUNTAS_ENCUESTA.length || !r.every((x) => Number.isInteger(x) && x >= 1 && x <= 5))
      fallo('Cada respuesta va de 1 a 5 estrellas.', { respuestas: 'Elige de 1 a 5 estrellas en cada pregunta.' });
    const comentario = textoPlano(datos?.comentario ?? '', 300, 'comentario', 0);
    return { actividad: datos.actividad, actividadId, respuestas: r, comentario };
  }
}
