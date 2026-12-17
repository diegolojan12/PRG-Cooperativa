/** Sprint 5 · Muro de la comunidad (RF-26 a RF-30). Reglas puras: no tocan la base. */
import { errorDeDominio } from '../../../comun/dominio/errores.mjs';

export const CATEGORIAS_OFICIALES = Object.freeze({ ANUNCIO: 'Anuncio', PROGRAMA: 'Programa', RETO: 'Reto' });
export const MOTIVOS_REPORTE = Object.freeze({ OFENSIVO: 'Ofensivo', SPAM: 'Spam', FALSO: 'Falso', OTRO: 'Otro' });
/** Secciones de SUMA a las que puede llevar una publicación oficial. */
export const ENLACES_OFICIALES = Object.freeze({
  '/panel/aprende': 'Capacitaciones y talleres',
  '/panel/juegos': 'Juegos',
  '/panel/retos': 'Retos',
  '/panel/recompensas': 'Recompensas',
  '/panel/referidos': 'Referidos',
  '/panel/productos': 'Productos para ti',
});
export const MURO = Object.freeze({ POR_PAGINA: 10, FIJADAS_MAX: 3, DIAS_MIN: 1, DIAS_MAX: 30, REPORTES_PARA_OCULTAR: 3 });
export const IMAGEN_MAX_BYTES = 2 * 1024 * 1024;

/** RF-26-2 / RF-32-2: decide por el contenido real del archivo, no por la extensión ni la cabecera. */
export function tipoDeImagen(datos) {
  if (!Buffer.isBuffer(datos) || !datos.length) throw errorDeDominio('El archivo está vacío.', 400);
  if (datos.length > IMAGEN_MAX_BYTES) throw errorDeDominio('La imagen supera 2 MB.', 413);
  if (datos.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ['image/png', 'png'];
  if (datos[0] === 0xff && datos[1] === 0xd8 && datos[2] === 0xff) return ['image/jpeg', 'jpg'];
  throw errorDeDominio('Usa una imagen JPG o PNG.', 415);
}
/** RF-29-2. */
export function diasDeFijacion(valor) {
  const dias = Number(valor);
  if (!Number.isInteger(dias) || dias < MURO.DIAS_MIN || dias > MURO.DIAS_MAX)
    throw errorDeDominio('Fija la publicación entre 1 y 30 días.', 400, { dias: 'Escribe un número de 1 a 30.' });
  return dias;
}
export const motivoDe = (valor) => {
  if (!Object.hasOwn(MOTIVOS_REPORTE, valor)) throw errorDeDominio('Elige un motivo.', 400, { motivo: 'Elige un motivo de la lista.' });
  return valor;
};
/** RF-46: en el muro solo se muestra el nombre de pila y la inicial del apellido. */
export const firma = (nombre) => {
  const [pila = 'Socio', apellido] = String(nombre ?? '').trim().split(/\s+/);
  return apellido ? pila + ' ' + apellido[0].toUpperCase() + '.' : pila || 'Socio';
};

export const PUBLICACIONES_DEMO = [
  { categoria: 'RETO', titulo: 'Reto: semana de la trivia', texto: 'Juega 3 partidas de trivia antes del cierre y gana puntos extra.', portada: '/portadas/reto-ahorro.svg', enlace: '/panel/retos' },
  { categoria: 'PROGRAMA', titulo: 'Capacitación: crédito responsable y tus derechos', texto: 'Calcula cuánto puedes pagar, compara la tasa efectiva y conoce cómo reclamar si no respetan tus derechos.', portada: '/portadas/credito-responsable.svg', enlace: '/panel/aprende' },
  { categoria: 'PROGRAMA', titulo: 'Capacitación: arma tu primer presupuesto', texto: 'Ordena tus ingresos y gastos, aplica la regla 50-30-20 y arma tu fondo de emergencia. Al aprobarla recibes tu certificado.', portada: '/portadas/presupuesto.svg', enlace: '/panel/aprende' },
  { categoria: 'ANUNCIO', titulo: 'Canjea tus puntos por premios', texto: 'Ya puedes usar tus puntos. Elige tu premio y retíralo en tu agencia con el código de tu comprobante.', portada: null, enlace: '/panel/recompensas' },
  { categoria: 'ANUNCIO', titulo: 'Recomienda y suma', texto: 'Invita a tus amigos y familiares a ser parte de la Cooperativa. Cada referido exitoso suma puntos para los dos.', portada: '/portadas/referidos.svg', enlace: '/panel/referidos' },
];
