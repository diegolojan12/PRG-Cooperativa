/**
 * Moderación previa de la comunidad (RF-26-1, RF-27-1, RF-30, RNF-12).
 *
 * Antes de publicar una publicación o un comentario, el servidor revisa el texto y lo bloquea
 * si contiene insultos u obscenidades, enlaces, datos de contacto o relleno repetitivo.
 * La revisión resiste los trucos habituales: mayúsculas, tildes, letras repetidas ("mierdaaa"),
 * números en lugar de letras ("m1erd4"), letras separadas ("m.r.d", "p u t a") y abreviaturas ("mrd", "hdp").
 *
 * Al usuario no se le muestra la lista de reglas ni la palabra detectada: solo que su texto
 * no cumple las normas de la comunidad. El administrador puede añadir términos propios
 * (parámetro `palabrasBloqueadas`).
 */

export const MOTIVO_BLOQUEO = Object.freeze({
  OFENSIVO: 'OFENSIVO',
  SPAM: 'SPAM',
  DATOS_PERSONALES: 'DATOS_PERSONALES',
});

/** RF-26-1 y RF-27-1. */
export const LIMITE_TEXTO = Object.freeze({ publicacion: 500, comentario: 250 });

export const MENSAJE_BLOQUEO = {
  publicacion: 'No pudimos publicar tu mensaje porque no cumple las normas de la comunidad. Revísalo e inténtalo de nuevo.',
  comentario: 'No pudimos publicar tu comentario porque no cumple las normas de la comunidad. Revísalo e inténtalo de nuevo.',
};

const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '€': 'e' };

/** Minúsculas, sin tildes, con números y símbolos sustitutos traducidos a letras. */
const plano = (texto) =>
  String(texto)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[0134578@$€]/g, (c) => LEET[c]);

/** Reduce las letras repetidas: "mierdaaa" → "mierda", "carro" → "caro" (igual en términos y texto). */
const sinRepetidas = (palabra) => palabra.replace(/(.)\1+/g, '$1');

/**
 * Palabras del texto, ya normalizadas. Las letras sueltas seguidas se unen
 * ("m r d", "p.u.t.a") para que separar las letras no esquive el filtro.
 */
export function palabrasDe(texto) {
  const crudas = plano(texto).split(/[^a-z]+/).filter(Boolean);
  const palabras = [];
  let sueltas = '';
  for (const p of crudas) {
    if (p.length === 1) {
      sueltas += p;
      continue;
    }
    if (sueltas) palabras.push(sueltas);
    sueltas = '';
    palabras.push(p);
  }
  if (sueltas) palabras.push(sueltas);
  return palabras.map(sinRepetidas);
}

/** Palabras completas que se bloquean (se comparan ya normalizadas). */
const EXACTAS = [
  'mrd', 'mrda', 'hdp', 'hpta', 'ctm', 'ptm', 'csm', 'vrg', 'mmv', 'cdtm',
  'puta', 'putas', 'puto', 'putos', 'putita', 'putazo', 'jueputa', 'hijueputa', 'hijodeputa', 'putamadre',
  'verga', 'vergas', 'vergazo', 'chucha', 'chuchas', 'chuchamadre', 'chuchatumadre',
  'conchatumadre', 'conchetumadre', 'conchesumadre', 'conchetumare',
  'carajo', 'carajos', 'joder', 'jodete', 'jodan', 'jodido', 'jodida', 'jodidos',
  'culo', 'culos', 'culero', 'culera', 'ojete', 'pinche', 'pinches',
  'cojudo', 'cojuda', 'cojudos', 'cojudas', 'huevon', 'huevona', 'huevones', 'guevon', 'webon', 'webones', 'weon',
  'marica', 'maricas', 'maricon', 'maricones', 'mamahuevo', 'mamaguevo', 'malnacido', 'malnacida',
  'porqueria', 'porquerias', 'fuck', 'fucking', 'shit', 'bitch', 'asshole',
];

/**
 * Palabras que solo insultan según el contexto: «Cooperativa basura» o «eres una basura» se bloquean,
 * pero «sacar la basura» o «la funda de basura» no. Se permiten tras un artículo o una palabra neutra.
 */
const CONTEXTUALES = ['basura', 'mugre'];
const ANTES_NEUTRO = new Set([
  'la', 'las', 'el', 'los', 'de', 'del', 'en', 'sin', 'con', 'mas', 'menos', 'poca', 'mucha', 'tanta',
  'sacar', 'saca', 'saque', 'saco', 'sacamos', 'reciclar', 'reciclo', 'reciclamos', 'recoger', 'recogen', 'recoleccion',
  'separar', 'separo', 'separamos', 'tirar', 'tiro', 'tiramos', 'botar', 'boto', 'bote', 'tacho', 'funda', 'bolsa',
  'camion', 'recolector', 'carro', 'quitar', 'limpiar',
].map(sinRepetidas));

/** Raíces: bloquean cualquier palabra que empiece así (mierda, mierdero, pendejada…). */
const RAICES = [
  'mierd', 'pendej', 'cabron', 'malparid', 'hijueput', 'hijodeput', 'estupid', 'imbecil', 'idiot',
  'subnormal', 'tarad', 'mamahuev', 'mamaguev', 'hijuepu',
];

const URL = /(https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(com|net|org|ec|info|xyz|ly|me|io|co|site|online|link)\b/i;
const CORREO = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
/** Celular o fijo de Ecuador: 09XXXXXXXX, +593 9XXXXXXXX, 07 XXX XXXX… con espacios, puntos o guiones. */
const TELEFONO = /(?:\+\s?593|\b0)[\s.-]?\d(?:[\s.-]?\d){7,8}\b/;

export class FiltroContenido {
  #exactas;
  #raices;

  /** @param {string[]} [adicionales] términos que añade el administrador (palabrasBloqueadas). */
  constructor(adicionales = []) {
    const propias = adicionales.flatMap((t) => palabrasDe(t));
    this.#exactas = new Set([...EXACTAS, ...propias].map(sinRepetidas));
    this.#raices = RAICES.map(sinRepetidas);
  }

  /** Convierte el parámetro guardado (separado por comas o saltos de línea) en una lista de términos. */
  static terminosDe(parametro) {
    return String(parametro ?? '')
      .split(/[,;\n]+/)
      .map((t) => t.trim())
      .filter(Boolean);
  }

  /**
   * @param {string} texto
   * @returns {{ permitido: true } | { permitido: false, motivo: string }}
   */
  revisar(texto) {
    const crudo = String(texto ?? '');
    const palabras = palabrasDe(crudo);
    const ofensiva = palabras.some(
      (p, i) =>
        this.#exactas.has(p) ||
        this.#raices.some((r) => p.startsWith(r)) ||
        (CONTEXTUALES.includes(p) && !ANTES_NEUTRO.has(palabras[i - 1])),
    );
    // Frases que solo son ofensivas juntas ("hijo de puta" ya cae por "puta").
    const unido = palabras.join(' ');
    if (ofensiva || /\bhijo de (perra|tu madre)\b/.test(unido))
      return { permitido: false, motivo: MOTIVO_BLOQUEO.OFENSIVO };
    if (CORREO.test(crudo) || TELEFONO.test(crudo)) return { permitido: false, motivo: MOTIVO_BLOQUEO.DATOS_PERSONALES };
    if (URL.test(crudo)) return { permitido: false, motivo: MOTIVO_BLOQUEO.SPAM };
    // Relleno: un mismo carácter 10 veces seguidas o la misma palabra 5 veces seguidas.
    if (/(.)\1{9,}/u.test(crudo) || /\b(\p{L}+)(?:\s+\1\b){4,}/iu.test(crudo))
      return { permitido: false, motivo: MOTIVO_BLOQUEO.SPAM };
    return { permitido: true };
  }
}
