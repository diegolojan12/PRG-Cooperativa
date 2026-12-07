/**
 * Sprint 4 · Trivia, capacitaciones, talleres y encuestas (HU-037 a HU-043, HU-061).
 * Reglas puras: no tocan la base de datos.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import QRCode from 'qrcode';
import { errorDeDominio } from './acceso.mjs';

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
  if (v.length > 300 || !/^(\/portadas\/[\w.-]+\.(svg|png|jpg|webp)|\/api\/archivos\/\d+|https:\/\/[^\s<>"]+)$/i.test(v))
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

/* ---------- Certificado (RF-22-2): PDF con código único y QR de verificación ---------- */
/** Solo caracteres de Latin-1 (WinAnsi): conserva tildes y eñes de español. */
const latin1 = (texto) => String(texto).normalize('NFC').replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
const pdfTexto = (texto) => latin1(texto).replace(/[\\()]/g, (c) => '\\' + c);
// Anchos AFM (1/1000 em) de Helvetica y Helvetica-Bold para los caracteres 32 a 126.
const ANCHOS = {
  F1: [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
  F2: [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584],
};
ANCHOS.F3 = ANCHOS.F2; // Helvetica-BoldOblique comparte anchos con Helvetica-Bold.
const anchoTexto = (texto, tam, fuente = 'F1', espaciado = 0) =>
  [...latin1(texto)].reduce((total, c) => {
    const base = c.normalize('NFD')[0].charCodeAt(0);
    const w = ANCHOS[fuente][base - 32] ?? 556;
    return total + (w * tam) / 1000 + espaciado;
  }, 0);
/** Rectángulo de esquinas redondeadas como trayecto PDF. */
const redondeado = (x, y, w, h, r) => {
  const k = r * 0.5523;
  return [
    `${x + r} ${y} m`, `${x + w - r} ${y} l`, `${x + w - r + k} ${y} ${x + w} ${y + r - k} ${x + w} ${y + r} c`,
    `${x + w} ${y + h - r} l`, `${x + w} ${y + h - r + k} ${x + w - r + k} ${y + h} ${x + w - r} ${y + h} c`,
    `${x + r} ${y + h} l`, `${x + r - k} ${y + h} ${x} ${y + h - r + k} ${x} ${y + h - r} c`,
    `${x} ${y + r} l`, `${x} ${y + r - k} ${x + r - k} ${y} ${x + r} ${y} c`,
  ].join(' ');
};
const circulo = (cx, cy, r) => redondeado(cx - r, cy - r, 2 * r, 2 * r, r);
const COLOR = {
  marino: '0.071 0.192 0.373',
  azul: '0.169 0.424 0.71',
  amarillo: '1 0.769 0',
  gris: '0.29 0.361 0.451', // #4a5c73: 6.9:1 sobre blanco, 6.4:1 sobre crema
  oro: '0.541 0.396 0', // #8a6500: 5.2:1 sobre blanco, 4.8:1 sobre crema
  linea: '0.85 0.87 0.9',
  pastilla: '0.965 0.957 0.925',
  crema: '1 0.969 0.875',
  trazo: '0.949 0.835 0.49',
  blanco: '1 1 1',
};
/** Parte un texto en líneas que caben en el ancho dado. */
const partir = (texto, tam, fuente, ancho) => {
  const lineas = [];
  let actual = '';
  for (const palabra of String(texto).split(/\s+/)) {
    const prueba = actual ? actual + ' ' + palabra : palabra;
    if (actual && anchoTexto(prueba, tam, fuente) > ancho) {
      lineas.push(actual);
      actual = palabra;
    } else actual = prueba;
  }
  if (actual) lineas.push(actual);
  return lineas;
};
/** Logo de la Cooperativa (PNG RGBA de 8 bits) separado en color y transparencia para el PDF. */
let logoEnMemoria = null;
const logoCooperativa = () => {
  if (logoEnMemoria) return logoEnMemoria;
  const png = readFileSync(new URL('../../recursos/logo-padre-julian-lorente.png', import.meta.url));
  let i = 8;
  let ancho = 0;
  let alto = 0;
  const idat = [];
  while (i < png.length) {
    const largo = png.readUInt32BE(i);
    const tipo = png.toString('latin1', i + 4, i + 8);
    const datos = png.subarray(i + 8, i + 8 + largo);
    if (tipo === 'IHDR') {
      ancho = datos.readUInt32BE(0);
      alto = datos.readUInt32BE(4);
      if (datos[8] !== 8 || datos[9] !== 6 || datos[12] !== 0) throw new Error('El logo debe ser PNG RGBA de 8 bits sin entrelazado.');
    } else if (tipo === 'IDAT') idat.push(datos);
    else if (tipo === 'IEND') break;
    i += 12 + largo;
  }
  const crudo = inflateSync(Buffer.concat(idat));
  const fila = ancho * 4;
  const px = Buffer.alloc(fila * alto);
  for (let y = 0; y < alto; y++) {
    const filtro = crudo[y * (fila + 1)];
    const desde = y * (fila + 1) + 1;
    const o = y * fila;
    for (let x = 0; x < fila; x++) {
      const a = x >= 4 ? px[o + x - 4] : 0;
      const b = y ? px[o - fila + x] : 0;
      const c = x >= 4 && y ? px[o - fila + x - 4] : 0;
      let v = crudo[desde + x];
      if (filtro === 1) v += a;
      else if (filtro === 2) v += b;
      else if (filtro === 3) v += (a + b) >> 1;
      else if (filtro === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[o + x] = v & 255;
    }
  }
  const rgb = Buffer.alloc(ancho * alto * 3);
  const alfa = Buffer.alloc(ancho * alto);
  for (let p = 0; p < ancho * alto; p++) {
    px.copy(rgb, p * 3, p * 4, p * 4 + 3);
    alfa[p] = px[p * 4 + 3];
  }
  logoEnMemoria = { ancho, alto, rgb: deflateSync(rgb), alfa: deflateSync(alfa) };
  return logoEnMemoria;
};
export class Certificado {
  static codigo() {
    // 10 caracteres legibles (sin 0/O ni 1/I) agrupados: SUMA-XXXXX-XXXXX.
    const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = randomBytes(10);
    const c = [...bytes].map((b) => alfabeto[b % alfabeto.length]).join('');
    return 'SUMA-' + c.slice(0, 5) + '-' + c.slice(5);
  }
  /**
   * PDF de una página (A4 horizontal) sin dependencias de maquetación: panel lateral con los logos
   * de la Cooperativa y de SUMA, y un QR que abre la página de verificación (verificarEn).
   */
  static pdf({ nombre, capacitacion, fecha, codigo, puntaje, verificarEn }) {
    const texto = (t, tam, x, y, fuente = 'F1', color = COLOR.marino, espaciado = 0) =>
      `${color} rg BT /${fuente} ${tam} Tf ${espaciado} Tc ${x.toFixed(1)} ${y.toFixed(1)} Td (${pdfTexto(t)}) Tj ET`;
    const centro = (t, tam, y, fuente, color, cx, espaciado = 0) =>
      texto(t, tam, cx - (anchoTexto(t, tam, fuente, espaciado) - espaciado) / 2, y, fuente, color, espaciado);
    const X = 330; // inicio del bloque de texto
    const ANCHO = 450;
    // Nombre en una línea: se reduce la letra si no cabe.
    let nombreTam = 34;
    while (nombreTam > 18 && anchoTexto(nombre, nombreTam, 'F2') > ANCHO) nombreTam -= 2;
    // Título de la capacitación: hasta 3 líneas.
    let tituloTam = 22;
    let lineas = partir('«' + capacitacion + '»', tituloTam, 'F3', ANCHO);
    if (lineas.length > 2) lineas = partir('«' + capacitacion + '»', (tituloTam = 17), 'F3', ANCHO).slice(0, 3);
    const pastilla = (x, etiqueta, valor) => [
      `${COLOR.pastilla} rg ${redondeado(x, 196, 200, 54, 12)} f`,
      texto(etiqueta, 7.5, x + 16, 230, 'F2', COLOR.gris, 1.5),
      texto(valor, 14, x + 16, 208, 'F2', COLOR.marino),
    ].join('\n');
    // Trazos finos del panel lateral (arte lineal), recortados al panel.
    const arcos = [];
    for (let r = 70; r <= 520; r += 18) arcos.push(circulo(-60, 150, r));
    for (let r = 40; r <= 260; r += 18) arcos.push(circulo(300, 650, r));
    // Logo de SUMA: tres barras inclinadas (amarillo, azul, amarillo) como en la plataforma.
    const barra = (x, y, w, h, color) => {
      const s = Math.tan((12 * Math.PI) / 180) * h;
      return `${color} rg ${x.toFixed(1)} ${y} m ${(x + w).toFixed(1)} ${y} l ${(x + w + s).toFixed(1)} ${y + h} l ${(x + s).toFixed(1)} ${y + h} l h f`;
    };
    const suma = (x, y, k) => [
      barra(x, y, 8 * k, 36 * k, COLOR.amarillo),
      barra(x + 12 * k, y, 8 * k, 28 * k, COLOR.azul),
      barra(x + 24 * k, y + 4 * k, 8 * k, 32 * k, COLOR.amarillo),
      texto('SUMA', 30 * k, x + 44 * k, y + 5 * k, 'F2', COLOR.marino),
      `${COLOR.amarillo} rg ${circulo(x + 44 * k + anchoTexto('SUMA', 30 * k, 'F2') + 5 * k, y + 8 * k, 3.6 * k)} f`,
    ].join('\n');
    // QR de verificación.
    const qr = QRCode.create(verificarEn, { errorCorrectionLevel: 'M' }).modules;
    const lado = 112;
    const m = lado / qr.size;
    const qx = 78;
    const qy = 92;
    const celdas = [];
    for (let fila = 0; fila < qr.size; fila++) {
      for (let col = 0; col < qr.size; col++) {
        if (!qr.get(fila, col)) continue;
        let fin = col;
        while (fin + 1 < qr.size && qr.get(fila, fin + 1)) fin++;
        celdas.push(`${(qx + col * m).toFixed(2)} ${(qy + lado - (fila + 1) * m).toFixed(2)} ${((fin - col + 1) * m + 0.05).toFixed(2)} ${(m + 0.05).toFixed(2)} re`);
        col = fin;
      }
    }
    const estrella = Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 ? 7 : 16;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      return `${(768 + r * Math.cos(a)).toFixed(1)} ${(518 - r * Math.sin(a)).toFixed(1)} ${i ? 'l' : 'm'}`;
    }).join(' ');
    const yTitulo = 318;
    const contenido = [
      // Panel lateral crema con arte lineal y franja amarilla.
      `${COLOR.crema} rg 0 0 270 595 re f`,
      `q 0 0 270 595 re W n ${COLOR.trazo} RG 0.7 w ${arcos.map((a) => a + ' S').join(' ')} Q`,
      `${COLOR.amarillo} rg 270 0 5 595 re f`,
      // Logo de la Cooperativa y nombre.
      `${COLOR.blanco} rg ${circulo(80, 500, 40)} f`,
      'q 66 0 0 66 47 467 cm /Im1 Do Q',
      texto('COOPERATIVA DE AHORRO', 7.5, 132, 512, 'F2', COLOR.oro, 1),
      texto('Y CRÉDITO', 7.5, 132, 501, 'F2', COLOR.oro, 1),
      texto('Padre Julián', 14, 132, 484, 'F2', COLOR.marino),
      texto('Lorente', 14, 132, 468, 'F2', COLOR.marino),
      // Logo de SUMA.
      suma(48, 330, 1.05),
      texto('Conectamos para crecer', 9.5, 50, 312, 'F1', COLOR.gris),
      // Tarjeta del QR con el código.
      `${COLOR.blanco} rg ${redondeado(56, 44, 156, 180, 14)} f`,
      `${COLOR.linea} RG 0.8 w ${redondeado(56, 44, 156, 180, 14)} S`,
      `${COLOR.marino} rg ${celdas.join(' ')} f`,
      centro('CÓDIGO', 7, 70, 'F2', COLOR.gris, 134, 1.5),
      centro(codigo, 9.5, 56, 'F2', COLOR.marino, 134),
      // Insignia.
      `${COLOR.marino} rg ${circulo(768, 518, 28)} f`,
      `${COLOR.amarillo} rg ${estrella} h f`,
      // Texto principal.
      texto('CERTIFICADO DE APROBACIÓN', 10, X, 508, 'F2', COLOR.oro, 3),
      `${COLOR.amarillo} rg ${X} 492 56 3 re f`,
      texto('Se otorga a', 13, X, 446, 'F1', COLOR.gris),
      texto(nombre, nombreTam, X, 402, 'F2', COLOR.marino),
      `${COLOR.linea} RG 0.8 w ${X} 386 m ${X + ANCHO} 386 l S`,
      texto('por aprobar la capacitación de educación financiera', 13, X, 356, 'F1', COLOR.gris),
      ...lineas.map((l, i) => texto(l, tituloTam, X, yTitulo - i * (tituloTam + 6), 'F3', COLOR.marino)),
      pastilla(X, 'PUNTAJE', puntaje + ' / 100'),
      pastilla(X + 216, 'FECHA', fecha),
      `${COLOR.linea} RG 0.8 w ${X} 112 m ${X + ANCHO} 112 l S`,
      texto('Emitido por la Cooperativa de Ahorro y Crédito Padre Julián Lorente a través de SUMA.', 9, X, 92, 'F1', COLOR.gris),
    ].join('\n');
    const logo = logoCooperativa();
    const objetos = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 8 0 R >> /XObject << /Im1 9 0 R >> >> /Contents 6 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      `<< /Length ${Buffer.byteLength(contenido, 'latin1')} >>\nstream\n${contenido}\nendstream`,
      `<< /Title (${pdfTexto('Certificado ' + codigo)}) /Producer (SUMA) >>`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-BoldOblique /Encoding /WinAnsiEncoding >>',
      `<< /Type /XObject /Subtype /Image /Width ${logo.ancho} /Height ${logo.alto} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /SMask 10 0 R /Length ${logo.rgb.length} >>\nstream\n${logo.rgb.toString('latin1')}\nendstream`,
      `<< /Type /XObject /Subtype /Image /Width ${logo.ancho} /Height ${logo.alto} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${logo.alfa.length} >>\nstream\n${logo.alfa.toString('latin1')}\nendstream`,
    ];
    let pdf = '%PDF-1.4\n';
    const posiciones = [];
    objetos.forEach((o, i) => {
      posiciones.push(Buffer.byteLength(pdf, 'latin1'));
      pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
    });
    const xref = Buffer.byteLength(pdf, 'latin1');
    pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
    pdf += posiciones.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('');
    pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(pdf, 'latin1');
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
    return new Date(fecha) - ahora > this.ANULAR_HORAS * 3_600_000;
  }
  static puedeMarcarAsistencia(fecha, ahora = new Date()) {
    const inicio = new Date(fecha);
    return ahora >= inicio && ahora - inicio <= this.ASISTENCIA_HORAS * 3_600_000;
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
