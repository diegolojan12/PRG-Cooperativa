import { cedulaValida } from '../src/comun/dominio/cedula.mjs';

/** Catálogo de la Cooperativa que se ofrece al abrir una cuenta. */
export const AGENCIAS = Object.freeze(['MATRIZ', 'CATAMAYO', 'ZAMORA', 'SARAGURO', 'MACARÁ', 'CARIAMANGA', 'YANTZAZA']);
export const PRODUCTOS = Object.freeze({
  Ahorro: Object.freeze(['Mi Ahorro Programado', 'Ahorro a la Vista', 'Ahorro Infantil', 'Ahorro Futuro']),
});

export class ErrorCooperativa extends Error {
  constructor(message, status = 400, campos = undefined) {
    super(message);
    this.status = status;
    this.campos = campos;
  }
}

export const texto = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');

/** Campos comunes a la ventanilla (en persona) y al formulario virtual de demostración. */
function revisarCampos(datos) {
  const f = {
    nombre: texto(datos.nombre),
    apellidos: texto(datos.apellidos),
    cedula: texto(datos.cedula),
    correo: texto(datos.correo).toLowerCase(),
    telefono: texto(datos.telefono).replace(/[\s-]/g, ''),
    agencia: texto(datos.agencia),
    producto: texto(datos.producto) || 'Ahorro',
    productoAhorro: texto(datos.productoAhorro),
  };
  const nombreOk = (v) => /^[\p{L}' .-]{2,60}$/u.test(v);
  const errores = {};
  if (!nombreOk(f.nombre)) errores.nombre = 'Escribe el nombre (solo letras).';
  if (!nombreOk(f.apellidos)) errores.apellidos = 'Escribe los apellidos (solo letras).';
  if (!cedulaValida(f.cedula)) errores.cedula = 'La cédula no es válida. Revisa los 10 dígitos.';
  if (!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(f.correo) || f.correo.length > 120)
    errores.correo = 'Escribe un correo completo, por ejemplo nombre@correo.com.';
  if (!/^09\d{8}$/.test(f.telefono)) errores.telefono = 'Escribe un celular de 10 dígitos que empiece con 09.';
  if (!AGENCIAS.includes(f.agencia)) errores.agencia = 'Elige una agencia de la lista.';
  if (!Object.hasOwn(PRODUCTOS, f.producto)) errores.producto = 'Elige un producto de la lista.';
  else if (!PRODUCTOS[f.producto].includes(f.productoAhorro)) errores.productoAhorro = 'Elige un producto de ahorro.';
  return { f, errores };
}
const exigir = ({ f, errores }) => {
  if (Object.keys(errores).length) throw new ErrorCooperativa('Revisa los campos marcados.', 400, errores);
  return f;
};

/** Cuenta que registra un empleado en la agencia. */
export const validarVentanilla = (datos = {}) => exigir(revisarCampos(datos));

/** Formulario virtual: además pide comentarios, autorización de datos y el captcha simulado. */
export function validarSolicitud(datos = {}) {
  const { f, errores } = revisarCampos(datos);
  f.comentarios = texto(datos.comentarios);
  if (f.comentarios.length < 3 || f.comentarios.length > 500)
    errores.comentarios = 'Cuéntanos en pocas palabras qué necesitas (máximo 500 caracteres).';
  if (datos.tratamientoDatos !== true && !/^s[ií]$/i.test(texto(datos.tratamientoDatos)))
    errores.tratamientoDatos = 'Debes autorizar el tratamiento de datos para abrir la cuenta.';
  if (datos.noSoyRobot !== true) errores.noSoyRobot = 'Confirma que no eres un robot.';
  return exigir({ f, errores });
}
