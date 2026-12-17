/** Sprint 5 · Premios, canjes, favoritos y meta (RF-32 a RF-35). Reglas puras: no tocan la base. */
import { randomInt } from 'node:crypto';
import { errorDeDominio } from '../../../comun/dominio/errores.mjs';

export const ESTADOS_CANJE = Object.freeze({ PENDIENTE: 'Pendiente', LISTO: 'Listo para retiro', ENTREGADO: 'Entregado' });
export const FAVORITOS_MAX = 50;
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin caracteres que se confunden al leerlos en ventanilla
const entero = (v) => (typeof v === 'string' && /^\d+$/.test(v.trim()) ? Number(v) : v);

export class Premio {
  /** RF-32-1. Al editar se admite stock 0 (agotado); al crear, mínimo 1. */
  static validar(datos, texto, { nuevo = true } = {}) {
    const campos = {};
    const nombre = texto(datos.nombre, 80, 'nombre');
    const descripcion = texto(datos.descripcion, 300, 'descripcion');
    const costo = entero(datos.costo);
    const stock = entero(datos.stock);
    const minimo = nuevo ? 1 : 0;
    if (nombre.length < 3) campos.nombre = 'Usa entre 3 y 80 caracteres.';
    if (!Number.isInteger(costo) || costo < 1 || costo > 1_000_000) campos.costo = 'Escribe un número entero mayor a 0.';
    if (!Number.isInteger(stock) || stock < minimo || stock > 100_000) campos.stock = `Escribe un número entero desde ${minimo}.`;
    if (Object.keys(campos).length) throw errorDeDominio('Revisa los campos marcados.', 400, campos);
    return { nombre, descripcion, costo, stock };
  }
}

export class Canje {
  static SECUENCIA = ['PENDIENTE', 'LISTO', 'ENTREGADO'];
  static codigo() {
    return Array.from({ length: 8 }, () => LETRAS[randomInt(LETRAS.length)]).join('');
  }
  /** RF-33-1. */
  static comprobar({ saldo, premio }) {
    if (!premio?.activo) throw errorDeDominio('Este premio ya no está disponible.', 409);
    if (premio.stock < 1) throw errorDeDominio('Este premio se agotó.', 409);
    if (saldo < premio.costo)
      throw errorDeDominio('Te faltan ' + (premio.costo - saldo) + ' puntos para este premio.', 409);
  }
  /** RF-33-4: solo al estado siguiente. */
  static avanzar(actual, nuevo) {
    const i = this.SECUENCIA.indexOf(actual);
    if (nuevo !== this.SECUENCIA[i + 1])
      throw errorDeDominio('El canje avanza en orden: Pendiente, Listo para retiro y Entregado.', 409);
    return nuevo;
  }
}
/** RF-35-2. */
export const faltantes = (costo, saldo) => Math.max(0, costo - saldo);

export const PREMIOS_DEMO = [
  { nombre: 'Termo SUMA', descripcion: 'Termo metálico de 500 ml con el logo de SUMA.', costo: 80, stock: 25 },
  { nombre: 'Libreta de ahorro familiar', descripcion: 'Libreta para registrar los ingresos y gastos de tu hogar.', costo: 50, stock: 40 },
  { nombre: 'Alcancía guayacán', descripcion: 'Alcancía de cerámica con forma de guayacán florecido.', costo: 150, stock: 15 },
  { nombre: 'Camiseta SUMA', descripcion: 'Camiseta de algodón. Eliges la talla al retirarla.', costo: 250, stock: 20 },
  { nombre: 'Canasta de productos lojanos', descripcion: 'Café, panela y bocadillos de productores de Loja.', costo: 400, stock: 10 },
];
