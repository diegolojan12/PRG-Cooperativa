/** Validación de lo que llega en cada petición (RNF-12). No consulta la base. */
import { cedulaValida } from './dominio/cedula.mjs';
import { errorDeDominio } from './dominio/errores.mjs';

export const now = () => new Date().toISOString();
/** @type {(message: string, status?: number, campos?: object, datos?: object) => never} */
export const fail = (message, status = 400, campos, datos) => {
  throw errorDeDominio(message, status, campos, datos);
};
/** RNF-12: rechaza etiquetas o código incrustado en campos de texto. */
export const text = (value, max = 200, campo) => {
  const result = typeof value === 'string' ? value.trim() : '';
  if (result.length > max)
    fail('El texto supera el límite permitido.', 400, campo ? { [campo]: 'Usa hasta ' + max + ' caracteres.' } : undefined);
  if (/<\s*\/?\s*[a-z!]/i.test(result) || /\b(script|javascript):/i.test(result))
    fail(
      'No se permiten etiquetas HTML ni código. Escribe solo texto.',
      400,
      campo ? { [campo]: 'Quita los símbolos < > y escribe solo texto.' } : undefined,
    );
  return result;
};
export const email = (value, campo = 'correo') => {
  const result = text(value, 254, campo).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result))
    fail('Ingresa un correo electrónico válido, por ejemplo nombre@correo.com.', 400, {
      [campo]: 'Escribe el correo completo, por ejemplo nombre@correo.com.',
    });
  return result;
};
export const password = (value) => {
  if (
    typeof value !== 'string' ||
    value.length < 8 ||
    value.length > 128 ||
    !/[A-Z]/.test(value) ||
    !/\d/.test(value)
  )
    fail('La contraseña debe tener entre 8 y 128 caracteres, una mayúscula y un número.', 400, {
      clave: 'Usa al menos 8 caracteres, una mayúscula y un número.',
    });
  return value;
};
export const nombreValido = (value) => {
  const nombre = text(value, 100, 'nombre');
  if (nombre.length < 3 || nombre.split(/\s+/).length < 2)
    fail('Ingresa nombres y apellidos.', 400, {
      nombre: 'Escribe al menos un nombre y un apellido, por ejemplo Carlos Torres.',
    });
  return nombre;
};
/** Nombre con el que la persona quiere aparecer en SUMA: es libre, puede ser un apodo. */
export const nombreEnSuma = (value) => {
  const nombre = text(value, 100, 'nombre');
  if (nombre.length < 2 || !/\p{L}/u.test(nombre))
    fail('Escribe cómo quieres que te llamemos.', 400, { nombre: 'Usa al menos 2 letras. Puede ser tu nombre o un apodo.' });
  return nombre;
};
export const celularValido = (value) => {
  const celular = text(value, 10, 'celular');
  if (!/^09\d{8}$/.test(celular))
    fail('Ingresa un celular de 10 dígitos que empiece por 09.', 400, {
      celular: 'Usa 10 dígitos que empiecen por 09, por ejemplo 0991234567.',
    });
  return celular;
};
export const cedulaDe = (value) => {
  const cedula = typeof value === 'string' ? value.trim() : '';
  if (!cedulaValida(cedula))
    fail('La cédula no es válida.', 400, { cedula: 'Revisa los 10 dígitos de tu cédula, sin guion.' });
  return cedula;
};
/** Con la cédula confirma ante la Cooperativa que la persona es la titular. */
export const fechaNacimientoDe = (value) => {
  const campos = { fechaNacimiento: 'Escribe la fecha de nacimiento que consta en tu cédula.' };
  const f = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + 'T00:00:00Z') : null;
  if (!f || Number.isNaN(+f) || f.toISOString().slice(0, 10) !== value || value < '1900' || value > now().slice(0, 10))
    fail('La fecha de nacimiento no es válida.', 400, campos);
  return value;
};
export const person = (body) => ({
  nombre: nombreValido(body.nombre),
  correo: email(body.correo),
  celular: celularValido(body.celular),
});
export const pagina = (value) => Math.max(1, Math.min(10_000, Number.parseInt(value, 10) || 1));
export const fecha = (value, campo) => {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    fail('Usa fechas con el formato AAAA-MM-DD.', 400, { [campo]: 'Ejemplo: 2026-11-10.' });
  const parsed = new Date(value + 'T00:00:00Z');
  if (Number.isNaN(+parsed) || parsed.toISOString().slice(0, 10) !== value)
    fail('La fecha no existe.', 400, { [campo]: 'Elige una fecha válida.' });
  return value;
};
export const csv = (value) => '"' + String(value ?? '')
  .replace(/^(\s*[=+@-]|[\t\r\n])/, "'$&")
  .replaceAll('"', '""') + '"';
export const mask = (correo) => correo.replace(/^(.).*(@.*)$/, '$1***$2');
/** @param {any} [porDefecto] lo que se devuelve si el texto no es JSON */
export const json = (valor, porDefecto = []) => {
  try {
    return JSON.parse(valor ?? '');
  } catch {
    return porDefecto;
  }
};
export const idDe = (valor, mensaje = 'No se encontró el registro.') => {
  const id = Number.parseInt(valor, 10);
  if (!Number.isSafeInteger(id) || id < 1 || String(id) !== String(valor)) fail(mensaje, 404);
  return id;
};
export const nombreDePila = (nombre) => String(nombre ?? '').trim().split(/\s+/)[0] || 'Socio';
