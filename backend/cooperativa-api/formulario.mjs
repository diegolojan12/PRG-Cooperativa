import { cedulaValida } from '../src/comun/dominio/cedula.mjs';

/** Catálogo de la Cooperativa que se ofrece al abrir una cuenta. */
/**
 * Las 21 agencias publicadas en https://www.lorente.fin.ec/agencias/ (consultada el 2026-12-20). Como
 * FitBank, el core guarda el código de la sucursal (CSUCURSAL) y no su nombre. Los códigos se dedujeron
 * del reporte de captaciones del 2026-10-31 por la provincia de los socios de cada sucursal: los de
 * `deducido: true` son la única sucursal de su provincia; los demás falta confirmarlos con la Cooperativa.
 * `otroNombre` es el que usa el formulario «Solicitar producto» del mismo sitio (consultado el 2026-12-20).
 */
export const AGENCIAS = Object.freeze([
  { codigo: 1, nombre: 'Matriz', provincia: 'Loja', deducido: true },
  { codigo: 3, nombre: 'Centro', provincia: 'Loja' },
  { codigo: 5, nombre: 'Loja', provincia: 'Loja' },
  { codigo: 6, nombre: 'Catamayo', provincia: 'Loja' },
  { codigo: 8, nombre: 'Amaluza', provincia: 'Loja' },
  { codigo: 9, nombre: 'Cariamanga', provincia: 'Loja' },
  { codigo: 11, nombre: 'Gonzanamá', provincia: 'Loja' },
  { codigo: 12, nombre: 'Celica', provincia: 'Loja' },
  { codigo: 2, nombre: 'Yantzaza', provincia: 'Zamora Chinchipe' },
  { codigo: 4, nombre: 'El Pangui', provincia: 'Zamora Chinchipe' },
  { codigo: 10, nombre: 'Piñas', provincia: 'El Oro', deducido: true },
  { codigo: 15, nombre: 'El Carmen', provincia: 'Manabí', deducido: true },
  { codigo: 16, nombre: 'Santo Domingo', provincia: 'Santo Domingo de los Tsáchilas', deducido: true },
  { codigo: 13, nombre: 'Quito El Ejido', provincia: 'Pichincha', otroNombre: 'Quito' },
  { codigo: 17, nombre: 'Quito Sur', provincia: 'Pichincha' },
  { codigo: 18, nombre: 'Machachi', provincia: 'Pichincha' },
  { codigo: 19, nombre: 'Riobamba', provincia: 'Chimborazo' },
  { codigo: 20, nombre: 'Licto', provincia: 'Chimborazo' },
  { codigo: 21, nombre: 'Cebadas', provincia: 'Chimborazo' },
  { codigo: 25, nombre: 'Guayaquil Centro', provincia: 'Guayas', otroNombre: '9 de Octubre' },
  { codigo: 26, nombre: 'Guayaquil California', provincia: 'Guayas', otroNombre: 'Parque California' },
].map(Object.freeze));
const sinTildes = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
/** Nombre de la agencia de un código (o null). */
export const nombreAgencia = (codigo) => AGENCIAS.find((a) => a.codigo === Number(codigo))?.nombre ?? null;
/** Código de una agencia por su código o su nombre (los cortes en CSV traen el nombre). */
export function codigoAgencia(valor) {
  if (valor === null || valor === undefined || valor === '') return null;
  const n = Number(valor);
  if (Number.isInteger(n)) return AGENCIAS.some((a) => a.codigo === n) ? n : null;
  const nombre = sinTildes(valor).replace(/^AGENCIA /, '');
  return AGENCIAS.find((a) => [a.nombre, a.otroNombre].some((n) => n && sinTildes(n) === nombre))?.codigo ?? null;
}
/**
 * Productos de ahorro que se abren, con los nombres del reporte de cuentas de la Cooperativa (2026-10-31).
 * `para` sale de ese reporte: SOCIO si casi todas sus cuentas tienen número de socio, CLIENTE si casi
 * ninguna, TODOS si hay de ambos. No se ofrecen Ahorro Obligatorio ni Ahorro Encaje (van con los
 * certificados de aportación o con un crédito), Ahorro Convenio (para empresas con convenio), los
 * que casi no se usan (Ahorro Plus, Ahorro Coop Virtual) ni Ahorro Programado En Línea: lo contrata
 * desde Coop Virtual quien ya tiene una cuenta, con débito de ella; nunca es la primera cuenta.
 */
export const PRODUCTOS_AHORRO = Object.freeze([
  { nombre: 'Ahorro Socio', para: 'SOCIO' },
  { nombre: 'Ahorro Clientes', para: 'CLIENTE' },
  { nombre: 'Ahorro Programado', para: 'SOCIO' },
  { nombre: 'Ahorro Programado Clientes', para: 'CLIENTE' },
  { nombre: 'Ahorro Programado Navideño', para: 'TODOS' },
  { nombre: 'Ahorro Programado Gold', para: 'TODOS' },
  { nombre: 'Ahorro Programado Escolar', para: 'TODOS' },
  { nombre: 'Ahorro Programado Ejecutivo', para: 'TODOS' },
  { nombre: 'Ahorro Programado Futuro', para: 'TODOS' },
  { nombre: 'Ahorro Programado Infantil', para: 'TODOS' },
  { nombre: 'Cuenta Básica', para: 'TODOS' },
].map((p) => Object.freeze(p)));

/** Nombres de los productos que puede abrir un socio (con certificados) o un cliente. */
export const productosPara = (socio) =>
  PRODUCTOS_AHORRO.filter((p) => p.para === 'TODOS' || p.para === (socio ? 'SOCIO' : 'CLIENTE')).map((p) => p.nombre);

/** Nombres de la primera versión de la simulación, inventados, y su equivalente real. */
export const PRODUCTOS_ANTERIORES = Object.freeze({
  'Ahorro a la Vista': ['Ahorro Socio', 'Ahorro Clientes'],
  'Mi Ahorro Programado': ['Ahorro Programado', 'Ahorro Programado Clientes'],
  'Ahorro Infantil': ['Ahorro Programado Infantil', 'Ahorro Programado Infantil'],
  'Ahorro Futuro': ['Ahorro Programado Futuro', 'Ahorro Programado Futuro'],
});

export class ErrorCooperativa extends Error {
  constructor(message, status = 400, campos = undefined) {
    super(message);
    this.status = status;
    this.campos = campos;
  }
}

/** Fecha del calendario con el formato AAAA-MM-DD. */
export const fechaReal = (v) => {
  const f = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T00:00:00Z') : null;
  return Boolean(f) && !Number.isNaN(+f) && f.toISOString().slice(0, 10) === v;
};
export const texto = (v) => String(v ?? '').trim().replace(/\s+/g, ' ');

/** Campos de la cuenta que registra el empleado en la agencia. */
function revisarCampos(datos) {
  const f = {
    nombre: texto(datos.nombre),
    apellidos: texto(datos.apellidos),
    cedula: texto(datos.cedula),
    fechaNacimiento: texto(datos.fechaNacimiento),
    correo: texto(datos.correo).toLowerCase(),
    telefono: texto(datos.telefono).replace(/[\s-]/g, ''),
    agencia: codigoAgencia(texto(datos.agencia)),
    producto: texto(datos.producto) || 'Ahorro',
    productoAhorro: texto(datos.productoAhorro),
    // Compra sus certificados de aportación al abrir la cuenta: queda como socio. Si no, es cliente.
    haceSocio: datos.haceSocio === true || /^(on|s[ií]|true)$/i.test(texto(datos.haceSocio)),
  };
  const nombreOk = (v) => /^[\p{L}' .-]{2,60}$/u.test(v);
  const errores = {};
  if (!nombreOk(f.nombre)) errores.nombre = 'Escribe el nombre (solo letras).';
  if (!nombreOk(f.apellidos)) errores.apellidos = 'Escribe los apellidos (solo letras).';
  if (!cedulaValida(f.cedula)) errores.cedula = 'La cédula no es válida. Revisa los 10 dígitos.';
  if (!fechaReal(f.fechaNacimiento) || f.fechaNacimiento < '1900' || f.fechaNacimiento > new Date().toISOString().slice(0, 10))
    errores.fechaNacimiento = 'Escribe la fecha de nacimiento que consta en la cédula.';
  if (!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(f.correo) || f.correo.length > 120)
    errores.correo = 'Escribe un correo completo, por ejemplo nombre@correo.com.';
  if (!/^09\d{8}$/.test(f.telefono)) errores.telefono = 'Escribe un celular de 10 dígitos que empiece con 09.';
  if (f.agencia === null) errores.agencia = 'Elige una agencia de la lista.';
  const producto = PRODUCTOS_AHORRO.find((p) => p.nombre === f.productoAhorro);
  if (f.producto !== 'Ahorro') errores.producto = 'Elige un producto de la lista.';
  else if (!producto) errores.productoAhorro = 'Elige un producto de ahorro.';
  else if (producto.para === 'SOCIO' && !f.haceSocio)
    errores.productoAhorro = 'Este producto es para socios: primero se compran los certificados de aportación.';
  else if (producto.para === 'CLIENTE' && f.haceSocio)
    errores.productoAhorro = 'Este producto es para clientes. Como socio, elige Ahorro Socio u otro de la lista.';
  return { f, errores };
}
const exigir = ({ f, errores }) => {
  if (Object.keys(errores).length) throw new ErrorCooperativa('Revisa los campos marcados.', 400, errores);
  return f;
};

/** Cuenta que registra un empleado en la agencia. */
export const validarVentanilla = (datos = {}) => exigir(revisarCampos(datos));

