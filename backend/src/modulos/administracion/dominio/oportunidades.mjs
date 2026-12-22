/**
 * Sprint 4 · Productos de la Cooperativa y asesor comercial (HU-065, HU-066).
 * SUMA no aprueba ni precalifica: registra el interés y un asesor atiende al socio.
 */
import { errorDeDominio } from '../../../comun/dominio/errores.mjs';

const fallo = (mensaje, campos, estado = 400) => {
  throw errorDeDominio(mensaje, estado, campos);
};

export const CANALES = Object.freeze({ CORREO: 'Correo', LLAMADA: 'Llamada', CELULAR: 'Mensaje al celular', WHATSAPP: 'WhatsApp' });
export const HORARIOS = Object.freeze({ MANANA: 'Mañana (8:00 a 12:00)', TARDE: 'Tarde (14:00 a 18:00)', CUALQUIERA: 'Cualquier hora' });
export const ESTADOS_SOLICITUD = Object.freeze({
  NUEVA: 'Nueva',
  CONTACTADA: 'Contactada',
  EN_TRAMITE: 'En trámite',
  CERRADA: 'Cerrada',
  NO_INTERESADO: 'No interesado',
});
const ABIERTAS = ['NUEVA', 'CONTACTADA', 'EN_TRAMITE'];

/** Productos públicos de la Cooperativa (lorente.fin.ec). Semilla: luego se administran en la tabla. */
export const PRODUCTOS_INICIALES = [
  { clave: 'ahorro-programado', nombre: 'Ahorro Programado', tipo: 'AHORRO', icono: 'lucide-objetivo',
    resumen: 'Ahorra una cuota fija para una meta: Mi Ahorro, Infantil, Escolar, Futuro, Ejecutivo, Gold o Navideño.',
    condiciones: 'Plazo y cuota a tu medida. Tasa según el plan elegido.' },
  { clave: 'ahorro-socio', nombre: 'Ahorro Socio', tipo: 'AHORRO', icono: 'lucide-monedas',
    resumen: 'La cuenta de ahorro de quien es socio: con tus certificados de aportación eres dueño de una parte de la Cooperativa.',
    condiciones: 'Apertura en agencia con tu cédula, tus certificados de aportación y un depósito inicial.' },
  { clave: 'inversion-dpf', nombre: 'Inversión a plazo fijo', tipo: 'INVERSION', icono: 'lucide-tarjeta',
    resumen: 'Haz crecer tu dinero con un depósito a plazo fijo y recibe intereses mensuales o al vencimiento.',
    condiciones: 'Desde $100. Tasa según monto y plazo.' },
  { clave: 'credito-consumo', nombre: 'Crédito de consumo', tipo: 'CREDITO', icono: 'lucide-regalo',
    resumen: 'Financia estudios, salud, vivienda o lo que necesites con cuotas fijas.',
    condiciones: 'Sujeto a evaluación de la Cooperativa.' },
  { clave: 'microcredito', nombre: 'Microcrédito', tipo: 'CREDITO', icono: 'lucide-agencia',
    resumen: 'Capital de trabajo o activos para tu negocio, con respuesta ágil.',
    condiciones: 'Para emprendedores. Sujeto a evaluación de la Cooperativa.' },
  { clave: 'credito-dpf', nombre: 'Crédito con tu inversión como garantía', tipo: 'CREDITO', icono: 'lucide-medalla',
    resumen: 'Obtén un crédito usando tu depósito a plazo fijo como respaldo, sin desinvertir.',
    condiciones: 'Hasta el 90 % de tu inversión. Sujeto a evaluación.' },
];

export class SolicitudContacto {
  static ABIERTAS = ABIERTAS;
  static validar(datos) {
    if (!Object.hasOwn(CANALES, datos?.canal)) fallo('Elige cómo quieres que te contactemos.', { canal: 'Elige un canal.' });
    if (!Object.hasOwn(HORARIOS, datos?.horario)) fallo('Elige un horario.', { horario: 'Elige cuándo te podemos contactar.' });
    if (datos?.consentimiento !== true)
      fallo('Para que un asesor te contacte debes aceptar el contacto comercial.', {
        consentimiento: 'Marca la casilla para autorizar el contacto.',
      });
    const mensaje = typeof datos?.mensaje === 'string' ? datos.mensaje.trim() : '';
    if (mensaje.length > 300) fallo('El mensaje admite hasta 300 caracteres.', { mensaje: 'Usa hasta 300 caracteres.' });
    if (/<\s*\/?\s*[a-z!]/i.test(mensaje)) fallo('No se permiten etiquetas HTML.', { mensaje: 'Escribe solo texto.' });
    return { canal: datos.canal, horario: datos.horario, mensaje };
  }
  static cambiarEstado(actual, nuevo, nota) {
    if (!Object.hasOwn(ESTADOS_SOLICITUD, nuevo) || nuevo === 'NUEVA') fallo('Elige un estado válido.', { estado: 'Elige un estado.' });
    if (!ABIERTAS.includes(actual)) fallo('La solicitud ya está cerrada.', undefined, 409);
    const texto = typeof nota === 'string' ? nota.trim() : '';
    if (texto.length > 500) fallo('La nota admite hasta 500 caracteres.', { nota: 'Usa hasta 500 caracteres.' });
    if (/<\s*\/?\s*[a-z!]/i.test(texto)) fallo('No se permiten etiquetas HTML.', { nota: 'Escribe solo texto.' });
    if (['CERRADA', 'NO_INTERESADO'].includes(nuevo) && texto.length < 5)
      fallo('Para cerrar agrega una nota con el resultado.', { nota: 'Explica en pocas palabras cómo terminó.' });
    return { estado: nuevo, nota: texto };
  }
}
